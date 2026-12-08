export const CATEGORIES = [
  'Infrastructure',
  'Electricity',
  'Internet and Wi-Fi',
  'Classroom equipment',
  'Laboratory',
  'Cleaning',
  'Safety',
  'Other',
] as const;

export type IssueCategory = (typeof CATEGORIES)[number];

export const URGENCY_LEVELS = ['Low', 'Medium', 'High', 'Critical'] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];
export type PriorityLevel = UrgencyLevel;

export const AFFECTED_SCOPES = [
  'Individual',
  'Classroom / Lab',
  'Entire Floor',
  'Whole Building / Campus',
] as const;
export type AffectedScope = (typeof AFFECTED_SCOPES)[number];

export const ISSUE_STATUSES = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Closed',
] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export const DEPARTMENTS = [
  'IT Support',
  'Electrical Maintenance',
  'Infrastructure',
  'Housekeeping',
  'Laboratory Management',
  'Administration',
] as const;
export type DepartmentName = (typeof DEPARTMENTS)[number];

export const CAMPUS_BUILDINGS = [
  'Central Library',
  'Engineering Block A',
  'Engineering Block B',
  'Science & Research Lab',
  'Main Lecture Complex',
  'Student Innovation Hub',
  'North Residence Hall',
  'Campus Commons & Dining',
  'Sports & Recreation Center',
  'Administration Tower',
] as const;

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;
export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const DUPLICATE_REVIEW_STATUSES = [
  'none',
  'pending_review',
  'confirmed_unique',
  'linked_duplicate',
] as const;
export type DuplicateReviewStatus = (typeof DUPLICATE_REVIEW_STATUSES)[number];

export const FIELD_LIMITS = {
  idMin: 3,
  idMax: 64,
  titleMin: 5,
  titleMax: 140,
  descriptionMin: 15,
  descriptionMax: 2500,
  locationMin: 2,
  locationMax: 120,
  aiSummaryMax: 500,
  aiRecommendationMax: 1000,
  priorityRationaleMax: 500,
  resolutionNotesMax: 1500,
  resolutionNotesMinForClose: 5,
  historyNoteMax: 600,
  leadTitleMax: 100,
  questionMin: 3,
  questionMax: 500,
  slaHoursMin: 1,
  slaHoursMax: 720,
  attachmentNameMax: 160,
  attachmentMimeTypeMax: 64,
  maxDuplicateCandidates: 5,
  maxAttachmentBytes: 2 * 1024 * 1024,
} as const;

export function isIssueClosedOrResolved(status: IssueStatus): boolean {
  return status === 'Resolved' || status === 'Closed';
}

export function isIssueOpen(status: IssueStatus): boolean {
  return !isIssueClosedOrResolved(status);
}

export interface DuplicateCandidate {
  issueId: string;
  title: string;
  location?: string;
  status?: IssueStatus;
  similarity: number;
}

export interface PriorityFactor {
  label: string;
  points: number;
  maxPoints: number;
  detail: string;
}

/**
 * Persisted campus operations issue record enriched with deterministic triage metadata.
 */
export interface CampusIssue {
  id: string;
  title: string;
  description: string;
  location: string;
  category: IssueCategory;
  reportedCategory: IssueCategory;
  urgency: UrgencyLevel;
  affectedScope: AffectedScope;
  priority: PriorityLevel;
  priorityScore: number;
  priorityRationale: string;
  status: IssueStatus;
  assignedDepartment: DepartmentName;
  recommendedDepartment: DepartmentName;
  aiSummary: string;
  aiRecommendation: string;
  analysisSource: 'gemini' | 'fallback';
  duplicateCandidates: DuplicateCandidate[];
  duplicateReviewStatus: DuplicateReviewStatus;
  linkedDuplicateId?: string;
  resolutionNotes: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  dataOrigin: 'user' | 'sample';
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

export interface IssueAnalysisResponse {
  detectedCategory: IssueCategory;
  categoryChanged: boolean;
  conciseSummary: string;
  recommendedDepartment: DepartmentName;
  departmentReason: string;
  priority: PriorityLevel;
  priorityScore: number;
  priorityRationale: string;
  priorityBreakdown: PriorityFactor[];
  actionRecommendation: string;
  safetyNotice: string | null;
  duplicateCandidates: DuplicateCandidate[];
  analysisSource: 'gemini' | 'fallback';
  fallbackReason?: string;
}

export interface DepartmentConfig {
  id: string;
  name: DepartmentName;
  leadTitle: string;
  slaHours: number;
  coverageAreas: string[];
  updatedAt: string;
}

export interface IssueHistoryEntry {
  id: string;
  issueId: string;
  action: string;
  fromStatus?: string;
  toStatus?: string;
  department?: string;
  note: string;
  actorLabel: string;
  createdAt: string;
}

export interface OperationalNotification {
  id: string;
  issueId: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  department: string;
  read: boolean;
  createdAt: string;
}

export interface AssistantResponse {
  answer: string;
  highlights: string[];
  referencedIssueIds: string[];
  source: 'gemini' | 'fallback';
  fallbackReason?: string;
}
