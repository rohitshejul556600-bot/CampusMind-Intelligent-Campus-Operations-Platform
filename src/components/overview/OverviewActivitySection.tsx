import { ArrowRight, Clock } from 'lucide-react';
import type { ActiveView, CampusIssue, IssueHistoryEntry } from '../../types/campus';
import { DataOriginLabel, PriorityLabel, StatusLabel } from '../StatusIndicator';
import { MonospacedNoteCard } from '../TechnicalPrimitives';

interface OverviewActivitySectionProps {
  priorityQueue: CampusIssue[];
  history: IssueHistoryEntry[];
  onSelectIssue: (issue: CampusIssue) => void;
  onNavigate: (view: ActiveView) => void;
}

export function OverviewActivitySection({
  priorityQueue,
  history,
  onSelectIssue,
  onNavigate,
}: OverviewActivitySectionProps) {
  const latestHighlightLog = history[0] ?? null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-px bg-[#3A3A38]/20 border border-[#3A3A38]/20">
      <section
        aria-labelledby="priority-queue-heading"
        className="bg-[#F7F7F5] p-6 sm:p-8 space-y-4 lg:col-span-2"
      >
        <div className="flex items-center justify-between border-b border-[#3A3A38]/20 pb-3">
          <div>
            <h3 id="priority-queue-heading" className="font-display text-lg font-bold text-[#1A3C2B]">
              Priority Issue Queue
            </h3>
            <p className="text-xs text-[#4A4A46]">
              Select any issue to inspect triage details or update status
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('issues')}
            className="font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#1A3C2B] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="divide-y divide-[#3A3A38]/15 border border-[#3A3A38]/20 bg-[#FFFFFF]">
          {priorityQueue.map((issue) => (
            <button
              key={issue.id}
              type="button"
              aria-label={`Inspect priority issue ${issue.id}: ${issue.title}`}
              onClick={() => onSelectIssue(issue)}
              className="w-full text-left py-3.5 px-4 hover:bg-[#F7F7F5] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#4A4A46]">
                  <span className="font-mono-data font-semibold text-[#1A3C2B]">{issue.id}</span>
                  <span aria-hidden="true">/</span>
                  <DataOriginLabel origin={issue.dataOrigin} />
                  <span aria-hidden="true">/</span>
                  <span className="font-mono-data">{issue.location}</span>
                </div>
                <p className="text-sm font-semibold text-[#161816] truncate">{issue.title}</p>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <PriorityLabel priority={issue.priority} score={issue.priorityScore} />
                <StatusLabel status={issue.status} />
              </div>
            </button>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="recent-activity-heading"
        className="bg-[#F7F7F5] p-6 sm:p-8 space-y-4"
      >
        <div className="border-b border-[#3A3A38]/20 pb-3">
          <h3 id="recent-activity-heading" className="font-display text-lg font-bold text-[#1A3C2B]">
            Recent Operational Activity
          </h3>
          <p className="text-xs text-[#4A4A46]">Latest audit events persisted in Firestore</p>
        </div>

        {history.length === 0 ? (
          <p className="font-mono-data text-xs text-[#4A4A46]">
            No recent operational history logged.
          </p>
        ) : (
          <div className="space-y-3">
            {latestHighlightLog && (
              <MonospacedNoteCard
                quote={latestHighlightLog.note}
                author={latestHighlightLog.actorLabel || 'Campus Operations'}
                role={`${latestHighlightLog.action} · ${latestHighlightLog.issueId}`}
                initials="OP"
                accentTone="forest"
              />
            )}
            <ul className="blueprint-inset divide-y divide-[#3A3A38]/15">
              {history.slice(1, 5).map((entry) => (
                <li key={entry.id} className="text-xs px-3.5 py-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-data text-[10px] uppercase tracking-[0.06em] font-semibold text-[#1A3C2B]">
                      {entry.action}
                    </span>
                    <span className="font-mono-data text-[10px] text-[#4A4A46] inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {new Date(entry.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-[#4A4A46] line-clamp-2">{entry.note}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
