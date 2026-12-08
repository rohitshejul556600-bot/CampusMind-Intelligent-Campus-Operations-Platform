import { FIELD_LIMITS } from '../config/constants.ts';
import type { ValidateTransitionInput } from '../validators/issueSchemas.ts';

export type WorkflowTransitionEvaluation =
  | {
      valid: true;
      normalizedStatus: ValidateTransitionInput['nextStatus'];
      assignedDepartment: ValidateTransitionInput['assignedDepartment'];
      resolutionNotes: string;
    }
  | {
      valid: false;
      error: string;
    };

/**
 * Enforces deterministic workflow state-machine constraints on issue transitions:
 * closed tickets must reopen to Under Review first, and closing/resolving requires notes.
 */
export function evaluateWorkflowTransition(
  validated: ValidateTransitionInput
): WorkflowTransitionEvaluation {
  if (
    validated.currentStatus === 'Closed' &&
    validated.nextStatus !== 'Under Review'
  ) {
    return {
      valid: false,
      error:
        'Closed issues are locked and must first be reopened to Under Review before saving changes.',
    };
  }

  if (
    (validated.nextStatus === 'Resolved' || validated.nextStatus === 'Closed') &&
    validated.resolutionNotes.trim().length < FIELD_LIMITS.resolutionNotesMinForClose
  ) {
    return {
      valid: false,
      error: `Please provide resolution notes (at least ${FIELD_LIMITS.resolutionNotesMinForClose} characters) before marking an issue Resolved or Closed.`,
    };
  }

  return {
    valid: true,
    normalizedStatus: validated.nextStatus,
    assignedDepartment: validated.assignedDepartment,
    resolutionNotes: validated.resolutionNotes,
  };
}
