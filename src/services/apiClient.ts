import type {
  AffectedScope,
  AllowedImageMimeType,
  AssistantResponse,
  CampusIssue,
  DepartmentName,
  IssueAnalysisResponse,
  IssueCategory,
  IssueStatus,
  UrgencyLevel,
} from '../types/campus';

export interface HealthStatus {
  status: string;
  service: string;
  aiProvider: string;
  geminiConfigured: boolean;
  timestamp: string;
}

const DEFAULT_API_TIMEOUT_MS = 10_000;
const AI_API_TIMEOUT_MS = 22_000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_API_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request timed out while waiting for the server.');
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

async function extractApiErrorMessage(res: Response, fallback: string): Promise<string> {
  const body = (await res.json().catch(() => ({}))) as { error?: unknown };
  return typeof body.error === 'string' && body.error.trim().length > 0 ? body.error : fallback;
}

export async function fetchApiHealth(): Promise<HealthStatus> {
  const res = await fetchWithTimeout('/api/health');
  if (!res.ok) {
    throw new Error(`Health check failed with status ${res.status}`);
  }
  return res.json();
}

export async function analyzeIssueViaApi(payload: {
  title: string;
  description: string;
  location: string;
  category: IssueCategory;
  urgency: UrgencyLevel;
  affectedScope: AffectedScope;
  existingIssues: CampusIssue[];
  imageAttachment?: {
    fileName: string;
    mimeType: AllowedImageMimeType;
    base64Data: string;
  };
}): Promise<IssueAnalysisResponse> {
  const compactExisting = payload.existingIssues.slice(0, 80).map((issue) => ({
    id: issue.id,
    title: issue.title,
    description: issue.description,
    location: issue.location,
    category: issue.category,
    status: issue.status,
  }));

  const res = await fetchWithTimeout(
    '/api/ai/analyze-issue',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: payload.title,
        description: payload.description,
        location: payload.location,
        category: payload.category,
        urgency: payload.urgency,
        affectedScope: payload.affectedScope,
        existingIssues: compactExisting,
        imageAttachment: payload.imageAttachment,
      }),
    },
    AI_API_TIMEOUT_MS
  );

  if (!res.ok) {
    throw new Error(await extractApiErrorMessage(res, `Issue analysis failed (${res.status})`));
  }

  return res.json();
}

export async function validateTransitionViaApi(payload: {
  issueId?: string;
  currentStatus: IssueStatus;
  nextStatus: IssueStatus;
  assignedDepartment: DepartmentName;
  resolutionNotes: string;
  duplicateReviewStatus?: CampusIssue['duplicateReviewStatus'];
  linkedDuplicateId?: string;
}): Promise<{ valid: boolean; error?: string }> {
  const res = await fetchWithTimeout('/api/issues/validate-transition', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    return {
      valid: false,
      error: await extractApiErrorMessage(res, 'Invalid status transition'),
    };
  }
  return { valid: true };
}

export async function queryAssistantViaApi(
  question: string,
  issues: CampusIssue[]
): Promise<AssistantResponse> {
  const snapshot = issues.slice(0, 120).map((i) => ({
    id: i.id,
    title: i.title,
    location: i.location,
    category: i.category,
    priority: i.priority,
    priorityScore: i.priorityScore,
    status: i.status,
    assignedDepartment: i.assignedDepartment,
    dataOrigin: i.dataOrigin,
    createdAt: i.createdAt,
    resolvedAt: i.resolvedAt,
  }));

  const res = await fetchWithTimeout(
    '/api/assistant/query',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, issues: snapshot }),
    },
    AI_API_TIMEOUT_MS
  );

  if (!res.ok) {
    throw new Error(await extractApiErrorMessage(res, `Assistant query failed (${res.status})`));
  }

  return res.json();
}
