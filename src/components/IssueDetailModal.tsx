import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  GitMerge,
  History,
  Save,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  DEPARTMENTS,
  FIELD_LIMITS,
  ISSUE_STATUSES,
  type CampusIssue,
  type DepartmentName,
  type IssueHistoryEntry,
  type IssueStatus,
} from '../types/campus';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { computeIssueSlaStatus } from '../utils/analytics';
import {
  AnalysisSourceLabel,
  DataOriginLabel,
  PriorityLabel,
  StatusLabel,
} from './StatusIndicator';
import { CornerMarkers } from './TechnicalPrimitives';

interface IssueDetailModalProps {
  issue: CampusIssue | null;
  historyEntries: IssueHistoryEntry[];
  slaHours?: number;
  onClose: () => void;
  onSave: (params: {
    issue: CampusIssue;
    nextStatus: IssueStatus;
    nextDepartment: DepartmentName;
    resolutionNotes: string;
    duplicateReviewStatus?: CampusIssue['duplicateReviewStatus'];
    linkedDuplicateId?: string;
  }) => Promise<void>;
}

export function IssueDetailModal({
  issue,
  historyEntries,
  slaHours = 12,
  onClose,
  onSave,
}: IssueDetailModalProps) {
  if (!issue) return null;

  return (
    <IssueDetailModalContent
      key={issue.id}
      issue={issue}
      historyEntries={historyEntries}
      slaHours={slaHours}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

interface IssueDetailModalContentProps extends Omit<IssueDetailModalProps, 'issue'> {
  issue: CampusIssue;
}

function IssueDetailModalContent({
  issue,
  historyEntries,
  slaHours = 12,
  onClose,
  onSave,
}: IssueDetailModalContentProps) {
  const [status, setStatus] = useState<IssueStatus>(issue.status);
  const [department, setDepartment] = useState<DepartmentName>(issue.assignedDepartment);
  const [resolutionNotes, setResolutionNotes] = useState(issue.resolutionNotes);
  const [duplicateReviewStatus, setDuplicateReviewStatus] =
    useState<CampusIssue['duplicateReviewStatus']>(issue.duplicateReviewStatus);
  const [linkedDuplicateId, setLinkedDuplicateId] = useState<string | undefined>(
    issue.linkedDuplicateId
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useFocusTrap({
    active: true,
    containerRef: dialogRef,
    onClose,
    lockScroll: true,
  });

  const issueHistory = historyEntries.filter((h) => h.issueId === issue.id);
  const slaStatus = computeIssueSlaStatus(issue, slaHours);

  async function handleSave() {
    setFormError(null);
    setSaving(true);
    try {
      await onSave({
        issue,
        nextStatus: status,
        nextDepartment: department,
        resolutionNotes,
        duplicateReviewStatus,
        linkedDuplicateId,
      });
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save issue update.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-modal-title"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#161816]/45"
      />
      <div
        ref={dialogRef}
        className="relative z-10 bg-[#F7F7F5] border border-[#3A3A38]/35 rounded-[2px] w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 md:p-8 text-[#161816]"
      >
        <CornerMarkers />

        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#3A3A38]/20">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A4A46]">
              <span className="font-mono-data font-semibold text-[#1A3C2B]">{issue.id}</span>
              <span aria-hidden="true">/</span>
              <DataOriginLabel origin={issue.dataOrigin} />
              <span aria-hidden="true">/</span>
              <AnalysisSourceLabel source={issue.analysisSource} />
              {slaStatus.isOpen && (
                <>
                  <span aria-hidden="true">/</span>
                  <span
                    className={`font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold ${
                      slaStatus.breached ? 'text-[#8B1E1E]' : 'text-[#1A3C2B]'
                    }`}
                  >
                    {slaStatus.breached
                      ? `Over SLA (${slaStatus.ageHours}h / ${slaStatus.slaHours}h)`
                      : `${slaStatus.hoursRemaining}h SLA left`}
                  </span>
                </>
              )}
            </div>
            <h2
              id="issue-modal-title"
              className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#1A3C2B]"
            >
              {issue.title}
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#4A4A46]">
              <span className="font-mono-data">{issue.location}</span>
              <span aria-hidden="true">/</span>
              <span className="font-mono-data">{issue.category}</span>
              <span aria-hidden="true">/</span>
              <PriorityLabel priority={issue.priority} score={issue.priorityScore} />
              <span aria-hidden="true">/</span>
              <StatusLabel status={issue.status} />
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close issue details"
            className="blueprint-btn p-2 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="py-6 space-y-6">
          <div>
            <h3 className="font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#4A4A46] mb-1.5">
              Reported Description
            </h3>
            <p className="text-sm text-[#161816] leading-relaxed">{issue.description}</p>
            {issue.attachmentName && (
              <p className="mt-2 text-xs text-[#4A4A46] font-mono-data">
                Attachment inspected at intake: {issue.attachmentName} ({issue.attachmentMimeType})
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-[#3A3A38]/20 border border-[#3A3A38]/20">
            <div className="bg-[#FFFFFF] p-4 space-y-1.5">
              <h3 className="font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#4A4A46]">
                Operational Summary ({issue.analysisSource === 'gemini' ? 'Gemini AI' : 'Rule Engine'})
              </h3>
              <p className="text-sm text-[#161816] leading-relaxed">{issue.aiSummary}</p>
            </div>
            <div className="bg-[#FFFFFF] p-4 space-y-1.5">
              <h3 className="font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#4A4A46]">
                Priority Rationale
              </h3>
              <p className="text-xs text-[#161816] font-mono-data leading-relaxed">
                {issue.priorityRationale}
              </p>
            </div>
          </div>

          <div className="blueprint-inset p-4 space-y-1.5">
            <h3 className="font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#1A3C2B]">
              Recommended Dispatcher Action
            </h3>
            <p className="text-sm text-[#161816] leading-relaxed">{issue.aiRecommendation}</p>
            {issue.category === 'Safety' && (
              <p className="text-xs text-[#8B1E1E] font-medium flex items-center gap-1.5 pt-1">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Safety-classified issue: human supervisor verification required before closure.
              </p>
            )}
          </div>

          {issue.duplicateCandidates.length > 0 && (
            <div className="border border-[#7C4A03]/40 bg-[#F4D35E]/20 rounded-[2px] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[#7C4A03] text-sm font-semibold">
                  <GitMerge className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Potential Duplicate Reports (Admin Confirmation Required)</span>
                </div>
                <span className="font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold text-[#7C4A03]">
                  {duplicateReviewStatus === 'linked_duplicate'
                    ? `Linked to ${linkedDuplicateId}`
                    : duplicateReviewStatus === 'confirmed_unique'
                      ? 'Confirmed Unique'
                      : 'Pending Review'}
                </span>
              </div>

              <div className="space-y-2">
                {issue.duplicateCandidates.map((cand) => (
                  <div
                    key={cand.issueId}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#FFFFFF] border border-[#3A3A38]/20 rounded-[2px] px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#161816] truncate">{cand.title}</p>
                      <p className="text-[#4A4A46] font-mono-data text-[11px]">
                        {cand.issueId} · {cand.location} · {Math.round(cand.similarity * 100)}% match
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        aria-pressed={
                          duplicateReviewStatus === 'linked_duplicate' &&
                          linkedDuplicateId === cand.issueId
                        }
                        onClick={() => {
                          setDuplicateReviewStatus('linked_duplicate');
                          setLinkedDuplicateId(cand.issueId);
                        }}
                        className={`px-2.5 py-1.5 font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold cursor-pointer ${
                          duplicateReviewStatus === 'linked_duplicate' &&
                          linkedDuplicateId === cand.issueId
                            ? 'blueprint-btn-primary'
                            : 'blueprint-btn'
                        }`}
                      >
                        Link Duplicate
                      </button>
                      <button
                        type="button"
                        aria-pressed={duplicateReviewStatus === 'confirmed_unique'}
                        onClick={() => {
                          setDuplicateReviewStatus('confirmed_unique');
                          setLinkedDuplicateId(undefined);
                        }}
                        className={`px-2.5 py-1.5 font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold cursor-pointer ${
                          duplicateReviewStatus === 'confirmed_unique'
                            ? 'blueprint-btn-primary'
                            : 'blueprint-btn'
                        }`}
                      >
                        Keep Separate
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-[#3A3A38]/20 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#1A3C2B]">
                Administrative Workflow Update
              </h3>
              {issue.status === 'Closed' && (
                <span
                  id="modal-closed-reopen-hint"
                  className="font-mono-data text-[11px] font-semibold text-[#7C4A03]"
                >
                  Closed ticket: select &quot;Under Review&quot; to reopen before making edits.
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="modal-status-select"
                  className="block font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#161816] mb-1.5"
                >
                  Workflow Status
                </label>
                <select
                  id="modal-status-select"
                  value={status}
                  aria-describedby={
                    issue.status === 'Closed' ? 'modal-closed-reopen-hint' : undefined
                  }
                  onChange={(e) => setStatus(e.target.value as IssueStatus)}
                  className="w-full bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3 py-2.5 text-sm text-[#161816]"
                >
                  {ISSUE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="modal-dept-select"
                  className="block font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#161816] mb-1.5"
                >
                  Assigned Department (Recommended: {issue.recommendedDepartment})
                </label>
                <select
                  id="modal-dept-select"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value as DepartmentName)}
                  className="w-full bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3 py-2.5 text-sm text-[#161816]"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="modal-resolution-notes"
                className="block font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#161816] mb-1.5"
              >
                Resolution &amp; Field Notes{' '}
                <span id="modal-resolution-notes-hint" className="text-[#4A4A46] font-normal">
                  (required when marking Resolved or Closed)
                </span>
              </label>
              <textarea
                id="modal-resolution-notes"
                rows={3}
                maxLength={FIELD_LIMITS.resolutionNotesMax}
                value={resolutionNotes}
                aria-invalid={Boolean(formError)}
                aria-describedby={
                  formError
                    ? 'modal-resolution-notes-hint modal-form-error'
                    : 'modal-resolution-notes-hint'
                }
                onChange={(e) => {
                  setResolutionNotes(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Document technician findings, parts replaced, or verification steps..."
                className="w-full bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3.5 py-2.5 text-sm text-[#161816]"
              />
            </div>

            {formError && (
              <div
                id="modal-form-error"
                role="alert"
                className="flex items-center gap-2 font-mono-data text-xs text-[#8B1E1E] bg-[#FF8C69]/20 border border-[#8B1E1E]/40 rounded-[2px] px-3.5 py-2.5"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="blueprint-btn px-4 py-2.5 font-mono-data text-[11px] uppercase tracking-[0.1em] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="blueprint-btn-primary inline-flex items-center gap-2 px-5 py-2.5 font-mono-data text-[11px] uppercase tracking-[0.1em] font-semibold cursor-pointer disabled:opacity-60"
              >
                {saving ? (
                  <span>Saving...</span>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Save Operational Update</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-[#3A3A38]/20">
            <h3 className="font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#4A4A46] flex items-center gap-1.5 mb-3">
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Audit History ({issueHistory.length})</span>
            </h3>
            {issueHistory.length === 0 ? (
              <p className="font-mono-data text-xs text-[#4A4A46]">No audit trail entries recorded yet.</p>
            ) : (
              <ol className="blueprint-inset divide-y divide-[#3A3A38]/15">
                {issueHistory.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-start justify-between gap-4 text-xs px-3.5 py-2.5"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[#161816] flex items-center gap-1.5">
                        <Check className="w-3 h-3 text-[#1A3C2B]" aria-hidden="true" />
                        <span>{entry.action}</span>
                      </p>
                      <p className="text-[#4A4A46]">{entry.note}</p>
                    </div>
                    <div className="text-right text-[#4A4A46] shrink-0 font-mono-data text-[10px]">
                      <div>{new Date(entry.createdAt).toLocaleString()}</div>
                      <div>{entry.actorLabel}</div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
