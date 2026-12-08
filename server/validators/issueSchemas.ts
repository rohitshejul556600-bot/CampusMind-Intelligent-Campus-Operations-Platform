import { z } from 'zod';
import {
  AFFECTED_SCOPES,
  ALLOWED_IMAGE_MIME_TYPES,
  CATEGORIES,
  DEPARTMENTS,
  DUPLICATE_REVIEW_STATUSES,
  FIELD_LIMITS,
  ISSUE_STATUSES,
  URGENCY_LEVELS,
} from '../config/constants.ts';

export function hasMatchingImageMagicBytes(
  mimeType: (typeof ALLOWED_IMAGE_MIME_TYPES)[number],
  base64Data: string
): { valid: boolean; reason?: string } {
  const buf = Buffer.from(base64Data, 'base64');
  if (buf.length === 0 || buf.length > FIELD_LIMITS.maxAttachmentBytes) {
    return { valid: false, reason: 'Attached image exceeds 2 MB decoded size limit.' };
  }

  if (mimeType === 'image/jpeg') {
    const isJpeg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    return isJpeg ? { valid: true } : { valid: false, reason: 'Image bytes do not match JPEG header.' };
  }

  if (mimeType === 'image/png') {
    const isPng =
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a;
    return isPng ? { valid: true } : { valid: false, reason: 'Image bytes do not match PNG header.' };
  }

  const isWebp =
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP';
  return isWebp ? { valid: true } : { valid: false, reason: 'Image bytes do not match WebP header.' };
}

export const ExistingIssueSummarySchema = z.object({
  id: z.string().min(3).max(FIELD_LIMITS.idMax).regex(/^[a-zA-Z0-9_-]+$/),
  title: z.string().min(1).max(FIELD_LIMITS.titleMax),
  description: z.string().max(FIELD_LIMITS.descriptionMax).optional().default(''),
  location: z.string().min(1).max(FIELD_LIMITS.locationMax),
  category: z.enum(CATEGORIES),
  status: z.enum(ISSUE_STATUSES),
});

export const AnalyzeIssueRequestSchema = z.object({
  title: z
    .string()
    .trim()
    .min(FIELD_LIMITS.titleMin, `Title must be at least ${FIELD_LIMITS.titleMin} characters.`)
    .max(FIELD_LIMITS.titleMax, `Title cannot exceed ${FIELD_LIMITS.titleMax} characters.`),
  description: z
    .string()
    .trim()
    .min(
      FIELD_LIMITS.descriptionMin,
      `Description must be at least ${FIELD_LIMITS.descriptionMin} characters.`
    )
    .max(
      FIELD_LIMITS.descriptionMax,
      `Description cannot exceed ${FIELD_LIMITS.descriptionMax} characters.`
    ),
  location: z
    .string()
    .trim()
    .min(FIELD_LIMITS.locationMin, 'Please specify a campus building or location.')
    .max(FIELD_LIMITS.locationMax),
  category: z.enum(CATEGORIES),
  urgency: z.enum(URGENCY_LEVELS),
  affectedScope: z.enum(AFFECTED_SCOPES).default('Classroom / Lab'),
  existingIssues: z.array(ExistingIssueSummarySchema).max(100).optional().default([]),
  imageAttachment: z
    .object({
      fileName: z.string().trim().min(1).max(FIELD_LIMITS.attachmentNameMax),
      mimeType: z.enum(ALLOWED_IMAGE_MIME_TYPES),
      base64Data: z
        .string()
        .min(16)
        .max(2_900_000, 'Attached image exceeds 2 MB decoded size limit.')
        .regex(/^[A-Za-z0-9+/=]+$/, 'Invalid base64 image payload.'),
    })
    .superRefine((attachment, ctx) => {
      const check = hasMatchingImageMagicBytes(attachment.mimeType, attachment.base64Data);
      if (!check.valid) {
        ctx.addIssue({
          code: 'custom',
          path: ['base64Data'],
          message: check.reason ?? 'Invalid image file signature.',
        });
      }
    })
    .optional(),
});

export const ValidateTransitionRequestSchema = z
  .object({
    issueId: z
      .string()
      .regex(/^[a-zA-Z0-9_-]+$/)
      .min(FIELD_LIMITS.idMin)
      .max(FIELD_LIMITS.idMax)
      .optional(),
    currentStatus: z.enum(ISSUE_STATUSES),
    nextStatus: z.enum(ISSUE_STATUSES),
    assignedDepartment: z.enum(DEPARTMENTS),
    resolutionNotes: z.string().trim().max(FIELD_LIMITS.resolutionNotesMax).optional().default(''),
    duplicateReviewStatus: z
      .enum(DUPLICATE_REVIEW_STATUSES)
      .optional(),
    linkedDuplicateId: z
      .string()
      .regex(/^[a-zA-Z0-9_-]+$/)
      .min(FIELD_LIMITS.idMin)
      .max(FIELD_LIMITS.idMax)
      .optional(),
  })
  .superRefine((val, ctx) => {
    if (val.duplicateReviewStatus === 'linked_duplicate' && !val.linkedDuplicateId) {
      ctx.addIssue({
        code: 'custom',
        path: ['linkedDuplicateId'],
        message: 'A target issue ID is required when linking a duplicate issue.',
      });
    }
    if (val.issueId && val.linkedDuplicateId && val.issueId === val.linkedDuplicateId) {
      ctx.addIssue({
        code: 'custom',
        path: ['linkedDuplicateId'],
        message: 'An issue cannot be linked as a duplicate of itself.',
      });
    }
  });

export const AssistantIssueSnapshotSchema = z.object({
  id: z.string().max(FIELD_LIMITS.idMax),
  title: z.string().max(FIELD_LIMITS.titleMax),
  location: z.string().max(FIELD_LIMITS.locationMax),
  category: z.enum(CATEGORIES),
  priority: z.enum(URGENCY_LEVELS),
  priorityScore: z.number().min(0).max(100),
  status: z.enum(ISSUE_STATUSES),
  assignedDepartment: z.enum(DEPARTMENTS),
  dataOrigin: z.enum(['user', 'sample']),
  createdAt: z.string().max(64),
  resolvedAt: z.string().max(64).optional(),
});

export const AssistantQueryRequestSchema = z.object({
  question: z
    .string()
    .trim()
    .min(
      FIELD_LIMITS.questionMin,
      `Please enter a question of at least ${FIELD_LIMITS.questionMin} characters.`
    )
    .max(
      FIELD_LIMITS.questionMax,
      `Question cannot exceed ${FIELD_LIMITS.questionMax} characters.`
    ),
  issues: z.array(AssistantIssueSnapshotSchema).max(150),
});

export type AnalyzeIssueInput = z.infer<typeof AnalyzeIssueRequestSchema>;
export type ValidateTransitionInput = z.infer<typeof ValidateTransitionRequestSchema>;
export type AssistantQueryInput = z.infer<typeof AssistantQueryRequestSchema>;
