import { useMemo, useState } from 'react';
import { Building2, Clock, Play, Wrench } from 'lucide-react';
import {
  DEPARTMENTS,
  type CampusIssue,
  type DepartmentConfig,
  type DepartmentName,
  type IssueStatus,
} from '../types/campus';
import { computeDepartmentStats, computeIssueSlaStatus } from '../utils/analytics';
import { DataOriginLabel, PriorityLabel, StatusLabel } from '../components/StatusIndicator';

interface DepartmentOperationsPageProps {
  issues: CampusIssue[];
  departments: DepartmentConfig[];
  onSelectIssue: (issue: CampusIssue) => void;
  onQuickTransition: (params: {
    issue: CampusIssue;
    nextStatus: IssueStatus;
    nextDepartment: DepartmentName;
    resolutionNotes: string;
  }) => Promise<void>;
}

export function DepartmentOperationsPage({
  issues,
  departments,
  onSelectIssue,
  onQuickTransition,
}: DepartmentOperationsPageProps) {
  const [selectedDept, setSelectedDept] = useState<DepartmentName>('IT Support');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [transitionError, setTransitionError] = useState<string | null>(null);
  const [transitionStatus, setTransitionStatus] = useState<string | null>(null);

  const stats = useMemo(
    () => computeDepartmentStats(issues, departments),
    [issues, departments]
  );

  const statsByDept = useMemo(
    () => new Map(stats.map((s) => [s.department, s])),
    [stats]
  );
  const configByDept = useMemo(
    () => new Map(departments.map((d) => [d.name, d])),
    [departments]
  );

  const activeStat = statsByDept.get(selectedDept) ?? stats[0];
  const activeConfig = configByDept.get(selectedDept);

  const deptIssues = useMemo(() => {
    return issues
      .filter((i) => i.assignedDepartment === selectedDept)
      .sort((a, b) => b.priorityScore - a.priorityScore);
  }, [issues, selectedDept]);

  async function handleStartWork(issue: CampusIssue) {
    setBusyId(issue.id);
    setTransitionError(null);
    setTransitionStatus(null);
    try {
      await onQuickTransition({
        issue,
        nextStatus: 'In Progress',
        nextDepartment: issue.assignedDepartment,
        resolutionNotes:
          issue.resolutionNotes || 'Technician dispatched and actively investigating.',
      });
      setTransitionStatus(`Marked ${issue.id} ("${issue.title}") as In Progress.`);
    } catch (err) {
      setTransitionError(
        err instanceof Error ? err.message : 'Unable to start work on this issue.'
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {transitionError && (
        <div
          role="alert"
          className="blueprint-panel border-[#8B1E1E]/40 bg-[#FF8C69]/20 px-5 py-3 font-mono-data text-xs font-medium text-[#8B1E1E]"
        >
          {transitionError}
        </div>
      )}
      {transitionStatus && (
        <div
          role="status"
          aria-live="polite"
          className="blueprint-panel border-[#1A3C2B]/40 bg-[#9EFFBF]/30 px-5 py-3 font-mono-data text-xs font-medium text-[#1A3C2B]"
        >
          {transitionStatus}
        </div>
      )}

      <div className="blueprint-panel px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F7F7F5]">
        <div>
          <h2 className="font-display text-lg font-bold text-[#1A3C2B]">
            Department Operational Workspaces
          </h2>
          <p className="text-xs text-[#4A4A46]">
            Open demonstration workspace view without role-based auth locks. Select a department to manage its live queue.
          </p>
        </div>
      </div>

      {/* 6-Cell Department Selector Strip */}
      <div
        role="group"
        aria-label="Select campus department workspace"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px bg-[#3A3A38]/20 border border-[#3A3A38]/20"
      >
        {DEPARTMENTS.map((deptName) => {
          const stat = statsByDept.get(deptName);
          const isSelected = selectedDept === deptName;
          return (
            <button
              key={deptName}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelectedDept(deptName)}
              className={`p-4 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#1A3C2B] text-[#F7F7F5]'
                  : 'bg-[#F7F7F5] text-[#161816] hover:bg-[#FFFFFF]'
              }`}
            >
              <p className="text-xs font-semibold truncate">{deptName}</p>
              <div
                className={`mt-2 flex items-center justify-between text-[10px] font-mono-data ${
                  isSelected ? 'text-[#9EFFBF]' : 'text-[#4A4A46]'
                }`}
              >
                <span>{stat?.openTotal ?? 0} open</span>
                <span>{stat?.resolutionRate ?? 0}% done</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Department KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-[#3A3A38]/20 border border-[#3A3A38]/20">
        <div className="bg-[#F7F7F5] p-5 space-y-1">
          <p className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
            Pending Workload
          </p>
          <p className="text-3xl font-display font-bold font-mono-data text-[#1A3C2B]">
            {activeStat?.pending ?? 0}
          </p>
          <p className="font-mono-data text-[10px] text-[#4A4A46]">Awaiting active start</p>
        </div>

        <div className="bg-[#F7F7F5] p-5 space-y-1">
          <p className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
            Work In Progress
          </p>
          <p className="text-3xl font-display font-bold font-mono-data text-[#7C4A03]">
            {activeStat?.inProgress ?? 0}
          </p>
          <p className="font-mono-data text-[10px] text-[#4A4A46]">Technicians on site</p>
        </div>

        <div className="bg-[#F7F7F5] p-5 space-y-1">
          <p className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
            Resolution Rate
          </p>
          <p className="text-3xl font-display font-bold font-mono-data text-[#1A3C2B]">
            {activeStat?.resolutionRate ?? 0}%
          </p>
          <p className="font-mono-data text-[10px] text-[#4A4A46]">
            {activeStat?.resolved ?? 0} of {activeStat?.total ?? 0} closed/resolved
          </p>
        </div>

        <div className="bg-[#F7F7F5] p-5 space-y-1">
          <p className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
            Department SLA Target
          </p>
          <p className="text-3xl font-display font-bold font-mono-data text-[#161816]">
            {activeStat?.slaHours ?? 12}h
          </p>
          <p className="font-mono-data text-[10px] text-[#4A4A46] truncate">
            {activeConfig?.leadTitle ?? 'Department Duty Lead'}
          </p>
        </div>
      </div>

      {/* Department Queue */}
      <section
        aria-labelledby="department-queue-heading"
        className="blueprint-panel p-6 space-y-4 bg-[#F7F7F5]"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#3A3A38]/20 pb-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#1A3C2B]" aria-hidden="true" />
            <h3 id="department-queue-heading" className="font-display text-base font-bold text-[#1A3C2B]">
              {selectedDept} Assigned Queue ({deptIssues.length})
            </h3>
          </div>
          {activeConfig?.coverageAreas && (
            <p className="font-mono-data text-[10px] uppercase tracking-[0.06em] text-[#4A4A46]">
              Scope: {activeConfig.coverageAreas.join(' · ')}
            </p>
          )}
        </div>

        {deptIssues.length === 0 ? (
          <div className="blueprint-inset py-10 text-center font-mono-data text-xs text-[#4A4A46]">
            No issues are currently assigned to {selectedDept}.
          </div>
        ) : (
          <div className="blueprint-inset divide-y divide-[#3A3A38]/15">
            {deptIssues.map((issue) => {
              const sla = computeIssueSlaStatus(issue, activeStat?.slaHours ?? 12);
              return (
                <div
                  key={issue.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#4A4A46]">
                      <span className="font-mono-data font-semibold text-[#1A3C2B]">{issue.id}</span>
                      <span aria-hidden="true">/</span>
                      <DataOriginLabel origin={issue.dataOrigin} />
                      <span aria-hidden="true">/</span>
                      <span className="font-mono-data">{issue.location}</span>
                      <span aria-hidden="true">/</span>
                      <span className="inline-flex items-center gap-1 font-mono-data">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        {new Date(issue.createdAt).toLocaleDateString()}
                      </span>
                      {sla.isOpen && (
                        <>
                          <span aria-hidden="true">/</span>
                          <span
                            className={`font-mono-data font-semibold ${
                              sla.breached ? 'text-[#8B1E1E]' : 'text-[#1A3C2B]'
                            }`}
                          >
                            {sla.breached
                              ? `Over SLA (${sla.ageHours}h / ${sla.slaHours}h)`
                              : `${sla.hoursRemaining}h SLA left`}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-[#161816]">{issue.title}</p>
                    <p className="text-xs text-[#4A4A46] line-clamp-2">{issue.aiRecommendation}</p>
                    {issue.resolutionNotes && (
                      <p className="font-mono-data text-[11px] text-[#161816] font-medium">
                        Latest note: {issue.resolutionNotes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <PriorityLabel priority={issue.priority} score={issue.priorityScore} />
                    <StatusLabel status={issue.status} />

                    {(issue.status === 'Submitted' ||
                      issue.status === 'Under Review' ||
                      issue.status === 'Assigned') && (
                      <button
                        type="button"
                        disabled={busyId === issue.id}
                        aria-label={`Start work on ${issue.id}: ${issue.title}`}
                        onClick={() => handleStartWork(issue)}
                        className="blueprint-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold cursor-pointer disabled:opacity-60"
                      >
                        <Play className="w-3 h-3" aria-hidden="true" />
                        <span>{busyId === issue.id ? 'Updating...' : 'Start Work'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      aria-label={`Manage ${issue.id}: ${issue.title}`}
                      onClick={() => onSelectIssue(issue)}
                      className="blueprint-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold cursor-pointer"
                    >
                      <Wrench className="w-3 h-3" aria-hidden="true" />
                      <span>Manage</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
