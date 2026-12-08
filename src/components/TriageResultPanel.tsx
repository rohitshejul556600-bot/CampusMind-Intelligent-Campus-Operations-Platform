import { CheckCircle2, Cpu, GitMerge, ShieldAlert } from 'lucide-react';
import type { ActiveView, CampusIssue, IssueAnalysisResponse } from '../types/campus';
import { CornerMarkers } from './TechnicalPrimitives';
import { PriorityLabel } from './StatusIndicator';

interface TriageResultPanelProps {
  submittedRecord: {
    issue: CampusIssue;
    analysis: IssueAnalysisResponse;
  } | null;
  onNavigate: (view: ActiveView) => void;
}

/**
 * Displays live post-submission triage breakdown or pre-submission scoring guide.
 */
export function TriageResultPanel({ submittedRecord, onNavigate }: TriageResultPanelProps) {
  if (!submittedRecord) {
    return (
      <div className="blueprint-panel relative p-6 space-y-4 bg-[#F7F7F5]">
        <CornerMarkers />
        <div className="border-b border-[#3A3A38]/20 pb-3">
          <p className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
            PIPELINE SPEC // DETERMINISTIC + AI
          </p>
          <h3 className="font-display text-lg font-bold text-[#1A3C2B] mt-0.5">
            How CampusMind Triage Works
          </h3>
        </div>
        <ol className="space-y-3 text-xs text-[#4A4A46] leading-relaxed">
          <li className="blueprint-inset p-3">
            <strong className="font-mono-data text-[11px] uppercase tracking-[0.06em] text-[#1A3C2B] block mb-1">
              01. Validation &amp; Persistence
            </strong>
            Inputs are validated against schema constraints before processing and saved cleanly to Firestore without PII.
          </li>
          <li className="blueprint-inset p-3">
            <strong className="font-mono-data text-[11px] uppercase tracking-[0.06em] text-[#1A3C2B] block mb-1">
              02. Structured AI + Fallback Engine
            </strong>
            Gemini 4 Hydrogen extracts category, summary, and dispatcher steps; if unavailable, deterministic rules take over automatically.
          </li>
          <li className="blueprint-inset p-3">
            <strong className="font-mono-data text-[11px] uppercase tracking-[0.06em] text-[#1A3C2B] block mb-1">
              03. Transparent Priority Scoring
            </strong>
            Every ticket receives an explainable 0–100 score combining Urgency (40), Scope (25), Category Risk (20), and Hazard Signals (15).
          </li>
          <li className="blueprint-inset p-3">
            <strong className="font-mono-data text-[11px] uppercase tracking-[0.06em] text-[#1A3C2B] block mb-1">
              04. Human-in-the-Loop Safety &amp; Duplicates
            </strong>
            Potential duplicate reports and safety escalations are flagged for administrator confirmation—never auto-merged or silently closed.
          </li>
        </ol>
      </div>
    );
  }

  return (
    <div className="blueprint-panel relative p-6 space-y-5 bg-[#F7F7F5]">
      <CornerMarkers />
      <div className="flex items-start justify-between gap-3 border-b border-[#3A3A38]/20 pb-4">
        <div className="space-y-1">
          <p className="font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold text-[#1A3C2B] inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Persisted to Firestore · {submittedRecord.issue.id}</span>
          </p>
          <h3 className="text-base font-display font-bold text-[#161816]">
            {submittedRecord.issue.title}
          </h3>
        </div>
        <span className="font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold text-[#1A3C2B] border border-[#1A3C2B]/25 bg-[#FFFFFF] px-2 py-1 rounded-[2px] inline-flex items-center gap-1 shrink-0">
          <Cpu className="w-3 h-3" aria-hidden="true" />
          {submittedRecord.analysis.analysisSource === 'gemini' ? 'Gemini AI' : 'Rule-Based Engine'}
        </span>
      </div>

      {submittedRecord.analysis.fallbackReason && (
        <p className="font-mono-data text-[11px] text-[#4A4A46] bg-[#FFFFFF] border border-[#3A3A38]/20 rounded-[2px] px-3 py-2">
          {submittedRecord.analysis.fallbackReason}
        </p>
      )}

      <div className="grid grid-cols-2 gap-px bg-[#3A3A38]/20 border border-[#3A3A38]/20 text-xs">
        <div className="bg-[#FFFFFF] p-3 space-y-1">
          <span className="font-mono-data text-[10px] uppercase tracking-[0.08em] text-[#4A4A46]">
            Detected Category
          </span>
          <p className="font-semibold text-[#161816]">{submittedRecord.analysis.detectedCategory}</p>
        </div>
        <div className="bg-[#FFFFFF] p-3 space-y-1">
          <span className="font-mono-data text-[10px] uppercase tracking-[0.08em] text-[#4A4A46]">
            Assigned Department
          </span>
          <p className="font-semibold text-[#161816]">
            {submittedRecord.analysis.recommendedDepartment}
          </p>
        </div>
      </div>

      <div className="space-y-2 border-t border-[#3A3A38]/15 pt-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold text-[#161816]">
            Calculated Priority
          </span>
          <PriorityLabel
            priority={submittedRecord.analysis.priority}
            score={submittedRecord.analysis.priorityScore}
          />
        </div>
        <div className="space-y-1.5">
          {submittedRecord.analysis.priorityBreakdown.map((factor) => (
            <div
              key={factor.label}
              className="flex items-center justify-between text-xs text-[#4A4A46]"
            >
              <span>
                {factor.label} <span className="text-[#4A4A46]/80">({factor.detail})</span>
              </span>
              <span className="font-mono-data font-semibold text-[#161816]">
                {factor.points}/{factor.maxPoints}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-1.5 text-xs border-t border-[#3A3A38]/15 pt-3">
        <p className="font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold text-[#161816]">
          Operational Summary
        </p>
        <p className="text-[#4A4A46] leading-relaxed">{submittedRecord.analysis.conciseSummary}</p>
      </div>

      <div className="space-y-1.5 text-xs">
        <p className="font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold text-[#161816]">
          Recommended Action
        </p>
        <p className="text-[#4A4A46] leading-relaxed">
          {submittedRecord.analysis.actionRecommendation}
        </p>
      </div>

      {submittedRecord.analysis.safetyNotice && (
        <div className="flex items-start gap-2 text-xs text-[#8B1E1E] bg-[#FF8C69]/20 border border-[#8B1E1E]/40 rounded-[2px] p-3">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{submittedRecord.analysis.safetyNotice}</span>
        </div>
      )}

      {submittedRecord.analysis.duplicateCandidates.length > 0 && (
        <div className="border border-[#7C4A03]/40 bg-[#F4D35E]/25 rounded-[2px] p-3 space-y-2 text-xs">
          <p className="font-semibold text-[#7C4A03] flex items-center gap-1.5">
            <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {submittedRecord.analysis.duplicateCandidates.length} Similar Report(s) Flagged for Admin Review
            </span>
          </p>
          {submittedRecord.analysis.duplicateCandidates.map((cand) => (
            <p key={cand.issueId} className="text-[#161816] font-mono-data text-[11px]">
              {cand.issueId}: {cand.title} ({Math.round(cand.similarity * 100)}% match)
            </p>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => onNavigate('issues')}
        className="blueprint-btn w-full py-2.5 font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold cursor-pointer"
      >
        Manage This Issue in Issue Management
      </button>
    </div>
  );
}
