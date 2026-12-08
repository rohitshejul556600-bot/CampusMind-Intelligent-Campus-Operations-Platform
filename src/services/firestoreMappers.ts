import { Timestamp, type DocumentData } from 'firebase/firestore';
import {
  AFFECTED_SCOPES,
  CATEGORIES,
  DEPARTMENTS,
  DUPLICATE_REVIEW_STATUSES,
  FIELD_LIMITS,
  ISSUE_STATUSES,
  URGENCY_LEVELS,
  type AffectedScope,
  type CampusIssue,
  type DepartmentConfig,
  type DepartmentName,
  type DuplicateCandidate,
  type DuplicateReviewStatus,
  type IssueCategory,
  type IssueHistoryEntry,
  type IssueStatus,
  type OperationalNotification,
  type UrgencyLevel,
} from '../types/campus';

function coerceEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function coerceFiniteNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, numeric));
}

function mapDuplicateCandidates(raw: unknown): DuplicateCandidate[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const results: DuplicateCandidate[] = [];
  for (const entry of raw.slice(0, FIELD_LIMITS.maxDuplicateCandidates)) {
    if (typeof entry !== 'object' || entry === null) {
      continue;
    }
    const candidate = entry as Record<string, unknown>;
    const issueId = typeof candidate.issueId === 'string' ? candidate.issueId.trim() : '';
    const title = typeof candidate.title === 'string' ? candidate.title.trim() : '';
    if (!issueId || !title) {
      continue;
    }
    const mapped: DuplicateCandidate = {
      issueId,
      title,
      similarity: Number(coerceFiniteNumber(candidate.similarity, 0, 0, 1).toFixed(2)),
    };
    if (typeof candidate.location === 'string' && candidate.location.trim()) {
      mapped.location = candidate.location.trim();
    }
    if (
      typeof candidate.status === 'string' &&
      (ISSUE_STATUSES as readonly string[]).includes(candidate.status)
    ) {
      mapped.status = candidate.status as IssueStatus;
    }
    results.push(mapped);
  }
  return results;
}

/**
 * Normalizes Firestore Timestamp, Date, or ISO string fields into ISO-8601 strings.
 */
export function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val instanceof Date) {
    return Number.isFinite(val.getTime()) ? val.toISOString() : new Date().toISOString();
  }
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate?: unknown }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  return new Date().toISOString();
}

export function mapIssueDoc(data: DocumentData): CampusIssue {
  const category = coerceEnum<IssueCategory>(data.category, CATEGORIES, 'Other');
  const reportedCategory = coerceEnum<IssueCategory>(
    data.reportedCategory,
    CATEGORIES,
    category
  );
  const urgency = coerceEnum<UrgencyLevel>(data.urgency, URGENCY_LEVELS, 'Medium');
  const affectedScope = coerceEnum<AffectedScope>(
    data.affectedScope,
    AFFECTED_SCOPES,
    'Classroom / Lab'
  );
  const priority = coerceEnum<UrgencyLevel>(data.priority, URGENCY_LEVELS, urgency);
  const status = coerceEnum<IssueStatus>(data.status, ISSUE_STATUSES, 'Submitted');
  const assignedDepartment = coerceEnum<DepartmentName>(
    data.assignedDepartment,
    DEPARTMENTS,
    'Administration'
  );
  const recommendedDepartment = coerceEnum<DepartmentName>(
    data.recommendedDepartment,
    DEPARTMENTS,
    assignedDepartment
  );
  const duplicateReviewStatus = coerceEnum<DuplicateReviewStatus>(
    data.duplicateReviewStatus,
    DUPLICATE_REVIEW_STATUSES,
    'none'
  );

  return {
    id: String(data.id ?? ''),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    location: String(data.location ?? ''),
    category,
    reportedCategory,
    urgency,
    affectedScope,
    priority,
    priorityScore: Math.round(coerceFiniteNumber(data.priorityScore, 0, 0, 100)),
    priorityRationale: String(data.priorityRationale ?? ''),
    status,
    assignedDepartment,
    recommendedDepartment,
    aiSummary: String(data.aiSummary ?? ''),
    aiRecommendation: String(data.aiRecommendation ?? ''),
    analysisSource: data.analysisSource === 'gemini' ? 'gemini' : 'fallback',
    duplicateCandidates: mapDuplicateCandidates(data.duplicateCandidates),
    duplicateReviewStatus,
    linkedDuplicateId: data.linkedDuplicateId ? String(data.linkedDuplicateId) : undefined,
    resolutionNotes: String(data.resolutionNotes ?? ''),
    attachmentName: data.attachmentName ? String(data.attachmentName) : undefined,
    attachmentMimeType: data.attachmentMimeType ? String(data.attachmentMimeType) : undefined,
    dataOrigin: data.dataOrigin === 'sample' ? 'sample' : 'user',
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
    resolvedAt: data.resolvedAt ? timestampToIso(data.resolvedAt) : undefined,
  };
}

export function mapDepartmentDoc(data: DocumentData): DepartmentConfig {
  return {
    id: String(data.id ?? ''),
    name: coerceEnum<DepartmentName>(data.name, DEPARTMENTS, 'Administration'),
    leadTitle: String(data.leadTitle ?? 'Department Duty Lead'),
    slaHours: Math.round(
      coerceFiniteNumber(data.slaHours, 12, FIELD_LIMITS.slaHoursMin, FIELD_LIMITS.slaHoursMax)
    ),
    coverageAreas: Array.isArray(data.coverageAreas)
      ? data.coverageAreas.filter((item): item is string => typeof item === 'string')
      : [],
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export function mapHistoryDoc(data: DocumentData): IssueHistoryEntry {
  return {
    id: String(data.id ?? ''),
    issueId: String(data.issueId ?? ''),
    action: String(data.action ?? ''),
    fromStatus: data.fromStatus ? String(data.fromStatus) : undefined,
    toStatus: data.toStatus ? String(data.toStatus) : undefined,
    department: data.department ? String(data.department) : undefined,
    note: String(data.note ?? ''),
    actorLabel: String(data.actorLabel ?? 'Campus Operations Admin'),
    createdAt: timestampToIso(data.createdAt),
  };
}

export function mapNotificationDoc(data: DocumentData): OperationalNotification {
  const severity: OperationalNotification['severity'] =
    data.severity === 'critical' || data.severity === 'warning' ? data.severity : 'info';

  return {
    id: String(data.id ?? ''),
    issueId: String(data.issueId ?? ''),
    title: String(data.title ?? ''),
    message: String(data.message ?? ''),
    severity,
    department: String(data.department ?? ''),
    read: Boolean(data.read),
    createdAt: timestampToIso(data.createdAt),
  };
}
