import type { NextFunction, Request, Response } from 'express';
import { SERVER_CONFIG } from '../config/constants.ts';
import {
  analyzeIssueWithAI,
  isGeminiConfigured,
  queryAssistantWithAI,
} from '../services/geminiService.ts';
import { evaluateWorkflowTransition } from '../services/workflowService.ts';
import {
  AnalyzeIssueRequestSchema,
  AssistantQueryRequestSchema,
  ValidateTransitionRequestSchema,
} from '../validators/issueSchemas.ts';

export function getHealthController(_req: Request, res: Response): void {
  const configured = isGeminiConfigured();
  res.json({
    status: 'ok',
    service: 'campusmind-api',
    aiProvider: configured ? SERVER_CONFIG.primaryGeminiModel : 'deterministic-fallback',
    geminiConfigured: configured,
    timestamp: new Date().toISOString(),
  });
}

export async function analyzeIssueController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedInput = AnalyzeIssueRequestSchema.parse(req.body);
    const analysis = await analyzeIssueWithAI(validatedInput);
    res.json(analysis);
  } catch (err) {
    next(err);
  }
}

export function validateTransitionController(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  try {
    const validated = ValidateTransitionRequestSchema.parse(req.body);
    const evaluation = evaluateWorkflowTransition(validated);

    if (!evaluation.valid) {
      res.status(400).json({ error: evaluation.error });
      return;
    }

    res.json(evaluation);
  } catch (err) {
    next(err);
  }
}

export async function assistantQueryController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validated = AssistantQueryRequestSchema.parse(req.body);
    const result = await queryAssistantWithAI(validated);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
