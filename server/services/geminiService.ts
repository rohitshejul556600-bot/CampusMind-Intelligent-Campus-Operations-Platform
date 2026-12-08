import {
  GoogleGenAI,
  ThinkingLevel,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from '@google/genai';
import type { z } from 'zod';
import type {
  AssistantResponse,
  IssueAnalysisResponse,
} from '../../shared/campus.ts';
import { FIELD_LIMITS, SERVER_CONFIG } from '../config/constants.ts';
import type { AnalyzeIssueInput, AssistantQueryInput } from '../validators/issueSchemas.ts';
import {
  calculatePriorityDeterministic,
  runDeterministicAnalysis,
} from './decisionEngine.ts';
import {
  ASSISTANT_RESPONSE_SCHEMA,
  buildAssistantPrompt,
  buildDeterministicAssistantAnswer,
  buildIssueAnalysisContents,
  GeminiAnalysisOutputSchema,
  GeminiAssistantOutputSchema,
  ISSUE_ANALYSIS_RESPONSE_SCHEMA,
} from './geminiPrompts.ts';

export { buildDeterministicAssistantAnswer };

const PRIMARY_GEMINI_MODEL = SERVER_CONFIG.primaryGeminiModel;
const SECONDARY_GEMINI_MODEL = SERVER_CONFIG.secondaryGeminiModel;
const GEMINI_CALL_TIMEOUT_MS = SERVER_CONFIG.geminiCallTimeoutMs;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

function isTransientGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|ECONNRESET|ETIMEDOUT|timeout|timed out|fetch failed/i.test(
    msg
  );
}

/**
 * Normalizes Gemini SDK or transport errors into safe, actionable diagnostic summaries.
 */
export function formatGeminiErrorReason(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED|\b403\b|\b400\b/i.test(raw)) {
    return 'Gemini API key rejected (400/403) — check GEMINI_API_KEY in Settings > Secrets; deterministic rule engine applied.';
  }
  if (/RESOURCE_EXHAUSTED|\b429\b/i.test(raw)) {
    return 'Gemini API quota temporarily exceeded (429); deterministic rule engine applied.';
  }
  if (/UNAVAILABLE|\b503\b|high demand/i.test(raw)) {
    return 'Gemini service is temporarily experiencing high demand (503); deterministic rule engine applied.';
  }
  if (/timeout|timed out|ETIMEDOUT/i.test(raw)) {
    return 'Gemini request timed out under load; deterministic rule engine applied.';
  }
  if (/NOT_FOUND|\b404\b/i.test(raw)) {
    return 'Configured Gemini model is unavailable (404); deterministic rule engine applied.';
  }
  return `Gemini unavailable (${raw.slice(0, 100)}); deterministic rule engine applied.`;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Gemini request timed out (ETIMEDOUT)')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

async function generateWithRetryAndFallback(
  ai: GoogleGenAI,
  buildParams: (model: string) => GenerateContentParameters
): Promise<GenerateContentResponse> {
  const attempts: Array<{ model: string; delayMs: number }> = [
    { model: PRIMARY_GEMINI_MODEL, delayMs: 0 },
    { model: PRIMARY_GEMINI_MODEL, delayMs: 350 },
    { model: SECONDARY_GEMINI_MODEL, delayMs: 250 },
  ];

  let lastError: unknown;
  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    if (attempt.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt.delayMs));
    }
    try {
      return await withTimeout(
        ai.models.generateContent(buildParams(attempt.model)),
        GEMINI_CALL_TIMEOUT_MS
      );
    } catch (err) {
      lastError = err;
      if (!isTransientGeminiError(err)) {
        throw err;
      }
      // If primary timed out once, skip duplicate primary wait and failover directly to secondary model
      if (
        i === 0 &&
        attempt.model === PRIMARY_GEMINI_MODEL &&
        err instanceof Error &&
        err.message.includes('ETIMEDOUT')
      ) {
        i = 1;
      }
    }
  }
  throw lastError;
}

async function executeStructuredGeminiTask<T>(params: {
  ai: GoogleGenAI;
  contents: GenerateContentParameters['contents'];
  systemInstruction: string;
  responseSchema: unknown;
  outputSchema: z.ZodType<T>;
  emptyErrorMessage: string;
}): Promise<T> {
  const response = await generateWithRetryAndFallback(params.ai, (model) => ({
    model,
    contents: params.contents,
    config: {
      systemInstruction: params.systemInstruction,
      ...(model === PRIMARY_GEMINI_MODEL
        ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
        : {}),
      responseMimeType: 'application/json',
      responseSchema: params.responseSchema,
    },
  }));

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error(params.emptyErrorMessage);
  }

  return params.outputSchema.parse(JSON.parse(rawText));
}

/**
 * Analyzes an incoming campus issue using Gemini structured outputs with transparent
 * deterministic rule-based priority scoring and automatic rule-engine fallback.
 */
export async function analyzeIssueWithAI(
  input: AnalyzeIssueInput
): Promise<IssueAnalysisResponse> {
  const deterministic = runDeterministicAnalysis({
    title: input.title,
    description: input.description,
    location: input.location,
    category: input.category,
    urgency: input.urgency,
    affectedScope: input.affectedScope,
    existingIssues: input.existingIssues,
  });

  const ai = getGeminiClient();
  if (!ai) {
    return {
      ...deterministic,
      analysisSource: 'fallback',
      fallbackReason: 'GEMINI_API_KEY is not configured; deterministic rule engine applied.',
    };
  }

  try {
    const validated = await executeStructuredGeminiTask({
      ai,
      contents: buildIssueAnalysisContents(input),
      systemInstruction:
        'You are a campus facility operations triage engine. Produce factual, concise operational triage output strictly conforming to the JSON schema. Never invent data.',
      responseSchema: ISSUE_ANALYSIS_RESPONSE_SCHEMA,
      outputSchema: GeminiAnalysisOutputSchema,
      emptyErrorMessage: 'Empty JSON response from Gemini',
    });

    const priorityEval = calculatePriorityDeterministic({
      urgency: input.urgency,
      affectedScope: input.affectedScope,
      category: validated.detectedCategory,
      title: input.title,
      description: input.description,
    });

    const combinedSafetyNotice =
      priorityEval.safetyNotice ??
      (validated.safetyEscalationRequired
        ? validated.safetyNote ||
          'AI flagged a potential safety condition. Human supervisor verification is required before action or closure.'
        : null);

    return {
      detectedCategory: validated.detectedCategory,
      categoryChanged: validated.detectedCategory !== input.category,
      conciseSummary: validated.conciseSummary.slice(0, FIELD_LIMITS.aiSummaryMax),
      recommendedDepartment: validated.recommendedDepartment,
      departmentReason: validated.departmentReason,
      priority: priorityEval.priority,
      priorityScore: priorityEval.priorityScore,
      priorityRationale: priorityEval.priorityRationale,
      priorityBreakdown: priorityEval.priorityBreakdown,
      actionRecommendation: validated.actionRecommendation.slice(
        0,
        FIELD_LIMITS.aiRecommendationMax
      ),
      safetyNotice: combinedSafetyNotice,
      duplicateCandidates: deterministic.duplicateCandidates,
      analysisSource: 'gemini',
    };
  } catch (err) {
    return {
      ...deterministic,
      analysisSource: 'fallback',
      fallbackReason: formatGeminiErrorReason(err),
    };
  }
}

/**
 * Answers administrator analytics queries grounded strictly against live dataset records.
 */
export async function queryAssistantWithAI(
  input: AssistantQueryInput
): Promise<AssistantResponse> {
  const ai = getGeminiClient();
  if (!ai) {
    return buildDeterministicAssistantAnswer(
      input,
      'GEMINI_API_KEY is not configured; analytics computed deterministically from live records.'
    );
  }

  try {
    const parsed = await executeStructuredGeminiTask({
      ai,
      contents: buildAssistantPrompt(input),
      systemInstruction:
        'You are the CampusMind Operations Analyst. Answer administrator questions strictly from the provided campus records JSON. Be direct, quantitative, and practical. Never fabricate metrics.',
      responseSchema: ASSISTANT_RESPONSE_SCHEMA,
      outputSchema: GeminiAssistantOutputSchema,
      emptyErrorMessage: 'Empty assistant JSON response',
    });

    const validIds = new Set(input.issues.map((i) => i.id));
    return {
      answer: parsed.answer,
      highlights: parsed.highlights,
      referencedIssueIds: parsed.referencedIssueIds.filter((id) => validIds.has(id)),
      source: 'gemini',
    };
  } catch (err) {
    return buildDeterministicAssistantAnswer(input, formatGeminiErrorReason(err));
  }
}
