import { useMemo, useState } from 'react';
import { Layers, PlusCircle } from 'lucide-react';
import type {
  ActiveView,
  CampusIssue,
  DepartmentConfig,
  IssueHistoryEntry,
} from '../types/campus';
import {
  computeCampusMetrics,
  computeCategoryBreakdown,
  computeDailyTrends,
  computeDepartmentStats,
  computeLocationHotspots,
} from '../utils/analytics';
import { OverviewActivitySection } from '../components/overview/OverviewActivitySection';
import { OverviewChartsGrid } from '../components/overview/OverviewChartsGrid';
import { OverviewHero } from '../components/overview/OverviewHero';
import { OverviewKpiGrid } from '../components/overview/OverviewKpiGrid';

interface OverviewPageProps {
  issues: CampusIssue[];
  departments: DepartmentConfig[];
  history: IssueHistoryEntry[];
  onSelectIssue: (issue: CampusIssue) => void;
  onNavigate: (view: ActiveView) => void;
}

export function OverviewPage({
  issues,
  departments,
  history,
  onSelectIssue,
  onNavigate,
}: OverviewPageProps) {
  const [originFilter, setOriginFilter] = useState<'all' | 'user' | 'sample'>('all');

  const filteredIssues = useMemo(() => {
    if (originFilter === 'all') return issues;
    return issues.filter((i) => i.dataOrigin === originFilter);
  }, [issues, originFilter]);

  const metrics = useMemo(() => computeCampusMetrics(filteredIssues), [filteredIssues]);
  const categoryData = useMemo(
    () => computeCategoryBreakdown(filteredIssues),
    [filteredIssues]
  );
  const departmentData = useMemo(
    () => computeDepartmentStats(filteredIssues, departments),
    [filteredIssues, departments]
  );
  const locationHotspots = useMemo(
    () => computeLocationHotspots(filteredIssues).slice(0, 5),
    [filteredIssues]
  );
  const dailyTrends = useMemo(() => computeDailyTrends(filteredIssues), [filteredIssues]);

  const sortedPriorityQueue = useMemo(
    () => [...filteredIssues].sort((a, b) => b.priorityScore - a.priorityScore).slice(0, 5),
    [filteredIssues]
  );

  return (
    <div className="space-y-6">
      <OverviewHero
        filteredCount={filteredIssues.length}
        userReports={metrics.userReports}
        sampleReports={metrics.sampleReports}
        originFilter={originFilter}
        onChangeOriginFilter={setOriginFilter}
        onNavigate={onNavigate}
      />

      <OverviewKpiGrid metrics={metrics} />

      {filteredIssues.length === 0 ? (
        <div className="blueprint-panel p-10 text-center space-y-3 bg-[#F7F7F5]">
          <Layers className="w-8 h-8 text-[#4A4A46] mx-auto" aria-hidden="true" />
          <h3 className="font-display text-lg font-bold text-[#1A3C2B]">
            No issues match the selected data filter
          </h3>
          <p className="text-sm text-[#4A4A46] max-w-md mx-auto">
            Submit a new campus infrastructure issue or switch back to All Data to inspect existing records.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('report')}
            className="blueprint-btn-primary inline-flex items-center gap-2 px-4 py-2 font-mono-data text-[11px] uppercase tracking-[0.1em] font-semibold cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            <span>Submit First Issue</span>
          </button>
        </div>
      ) : (
        <>
          <OverviewChartsGrid
            categoryData={categoryData}
            dailyTrends={dailyTrends}
            departmentData={departmentData}
            locationHotspots={locationHotspots}
            onNavigate={onNavigate}
          />

          <OverviewActivitySection
            priorityQueue={sortedPriorityQueue}
            history={history}
            onSelectIssue={onSelectIssue}
            onNavigate={onNavigate}
          />
        </>
      )}
    </div>
  );
}
