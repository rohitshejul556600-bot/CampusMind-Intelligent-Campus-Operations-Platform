export {
  AFFECTED_SCOPES,
  ALLOWED_IMAGE_MIME_TYPES,
  CATEGORIES,
  DEPARTMENTS,
  DUPLICATE_REVIEW_STATUSES,
  FIELD_LIMITS,
  ISSUE_STATUSES,
  URGENCY_LEVELS,
} from '../../shared/campus.ts';

/**
 * Centralized backend runtime configuration for Express middleware, rate limiting, and Gemini models.
 */
export const SERVER_CONFIG = {
  jsonBodyLimit: '4mb',
  rateLimitWindowMs: 60 * 1000,
  apiRateLimitMax: 90,
  aiRateLimitMax: 25,
  primaryGeminiModel: 'gemini-4-hydrogen',
  secondaryGeminiModel: 'gemini-3.1-flash-lite',
  geminiCallTimeoutMs: 10_000,
} as const;
