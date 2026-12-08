import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, MapPin, Repeat } from 'lucide-react';
import type { CampusIssue, DepartmentConfig } from '../types/campus';
import {
  computeCampusMetrics,
  computeCategoryBreakdown,
  computeDailyTrends,
  computeDepartmentStats,
  computeLocationHotspots,
  computeRecurringClusters,
} from '../utils/analytics';
import { CHART_TOOLTIP_STYLE } from '../utils/issueFormatting';

interface CampusAnalyticsPageProps {
  issues: CampusIssue[];
  departments: DepartmentConfig[];
  onSelectIssue: (issue: CampusIssue) => void;
}

export function CampusAnalyticsPage({
  issues,
  departments,
  onSelectIssue,
}: CampusAnalyticsPageProps) {
  const [originScope, setOriginScope] = useState<'all' | 'user'>('all');

  const scopedIssues = useMemo(() => {
    if (originScope === 'user') {
      return issues.filter((i) => i.dataOrigin === 'user');
    }
    return issues;
  }, [issues, originScope]);

  const locationHotspots = useMemo(
    () => computeLocationHotspots(scopedIssues),
    [scopedIssues]
  );
  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(scopedIssues),
    [scopedIssues]
  );
  const deptStats = useMemo(
    () => computeDepartmentStats(scopedIssues, departments),
    [scopedIssues, departments]
  );
  const trends = useMemo(() => computeDailyTrends(scopedIssues), [scopedIssues]);

  const recurringClusters = useMemo(
    () => computeRecurringClusters(scopedIssues),
    [scopedIssues]
  );

  const summaryMetrics = useMemo(() => computeCampusMetrics(scopedIssues), [scopedIssues]);
  const totalSlaBreaches = useMemo(
    () => deptStats.reduce((sum, dept) => sum + dept.slaBreaches, 0),
    [deptStats]
  );

  const topLocation = locationHotspots[0];
  const topCategory = categoryBreakdown[0];
  const busiestDept = [...deptStats].sort((a, b) => b.openTotal - a.openTotal)[0];

  return (
    <div className="space-y-6">
      <div className="blueprint-panel px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#1A3C2B]">
            Operational Analytics &amp; Recurring Pattern Detection
          </h2>
          <p className="font-mono-data text-[11px] text-[#4A4A46] mt-0.5">
            Computed directly from {scopedIssues.length} persisted Firestore issue records.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter analytics dataset scope"
          className="inline-flex items-center gap-1 p-0.5 border border-[#3A3A38]/25 bg-[#FFFFFF] rounded-[2px] self-start sm:self-auto"
        >
          <button
            type="button"
            aria-pressed={originScope === 'all'}
            onClick={() => setOriginScope('all')}
            className={`px-3 py-1.5 font-mono-data text-[10px] uppercase tracking-[0.08em] rounded-[2px] cursor-pointer ${
              originScope === 'all'
                ? 'bg-[#1A3C2B] text-[#F7F7F5] font-semibold'
                : 'text-[#4A4A46] hover:text-[#1A3C2B]'
            }`}
          >
            All Records ({issues.length})
          </button>
          <button
            type="button"
            aria-pressed={originScope === 'user'}
            onClick={() => setOriginScope('user')}
            className={`px-3 py-1.5 font-mono-data text-[10px] uppercase tracking-[0.08em] rounded-[2px] cursor-pointer ${
              originScope === 'user'
                ? 'bg-[#1A3C2B] text-[#F7F7F5] font-semibold'
                : 'text-[#4A4A46] hover:text-[#1A3C2B]'
            }`}
          >
            User Submitted Only ({issues.filter((i) => i.dataOrigin === 'user').length})
          </button>
        </div>
      </div>

      {scopedIssues.length === 0 ? (
        <div className="blueprint-panel p-10 text-center font-mono-data text-xs text-[#4A4A46]">
          No records available in this scope yet. Submit a campus issue to generate analytics.
        </div>
      ) : (
        <>
          {/* Derived Operational Insights */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-px bg-[#3A3A38]/20 border border-[#3A3A38]/20">
            <div className="bg-[#F7F7F5] p-5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-[#FF8C69] border border-[#1A3C2B]/30 shrink-0" aria-hidden="true" />
                <p className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
                  Most Problematic Building
                </p>
              </div>
              <p className="text-lg font-display font-bold text-[#161816] truncate">
                {topLocation ? topLocation.location : 'N/A'}
              </p>
              <p className="text-xs font-mono-data text-[#4A4A46]">
                {topLocation
                  ? `${topLocation.total} total · ${topLocation.open} open · ${topLocation.topCategory}`
                  : 'No location data'}
              </p>
            </div>

            <div className="bg-[#F7F7F5] p-5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-[#F4D35E] border border-[#1A3C2B]/30 shrink-0" aria-hidden="true" />
                <p className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
                  Most Frequent Issue Category
                </p>
              </div>
              <p className="text-lg font-display font-bold text-[#161816] truncate">
                {topCategory ? topCategory.category : 'N/A'}
              </p>
              <p className="text-xs font-mono-data text-[#4A4A46]">
                {topCategory
                  ? `${topCategory.total} total · ${topCategory.open} open · ${topCategory.resolved} resolved`
                  : 'No category data'}
              </p>
            </div>

            <div className="bg-[#F7F7F5] p-5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-[#1A3C2B] shrink-0" aria-hidden="true" />
                <p className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
                  Highest Department Backlog
                </p>
              </div>
              <p className="text-lg font-display font-bold text-[#161816] truncate">
                {busiestDept ? busiestDept.department : 'N/A'}
              </p>
              <p className="text-xs font-mono-data text-[#4A4A46]">
                {busiestDept
                  ? `${busiestDept.openTotal} open · ${busiestDept.resolutionRate}% resolved`
                  : 'No workload data'}
              </p>
            </div>

            <div className="bg-[#F7F7F5] p-5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-[#9EFFBF] border border-[#1A3C2B]/30 shrink-0" aria-hidden="true" />
                <p className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
                  SLA &amp; Resolution Pace
                </p>
              </div>
              <p className="text-lg font-display font-bold text-[#161816] truncate">
                {totalSlaBreaches} open SLA {totalSlaBreaches === 1 ? 'breach' : 'breaches'}
              </p>
              <p className="text-xs font-mono-data text-[#4A4A46]">
                Avg resolution:{' '}
                {summaryMetrics.avgResolutionHours !== null
                  ? `${summaryMetrics.avgResolutionHours}h`
                  : 'No closed timestamps'}
              </p>
            </div>
          </div>

          {/* 2x2 Analytics Bento Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-[#3A3A38]/20 border border-[#3A3A38]/20">
            <section aria-labelledby="analytics-dept-heading" className="bg-[#F7F7F5] p-6 space-y-4">
              <div>
                <h3 id="analytics-dept-heading" className="font-display text-base font-bold text-[#1A3C2B]">
                  Department Workload Distribution
                </h3>
                <p className="text-xs text-[#4A4A46]">Pending vs In Progress vs Resolved tickets per team</p>
              </div>
              <div className="blueprint-inset p-3">
                <div className="h-72 w-full" aria-hidden="true">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                    initialDimension={{ width: 520, height: 288 }}
                  >
                    <BarChart data={deptStats} margin={{ top: 8, right: 12, left: -16, bottom: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(58, 58, 56, 0.16)" vertical={false} />
                      <XAxis
                        dataKey="shortName"
                        tick={{ fontSize: 10, fill: '#4A4A46', fontFamily: 'JetBrains Mono' }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 10, fill: '#4A4A46', fontFamily: 'JetBrains Mono' }}
                      />
                      <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                      <Bar dataKey="pending" name="Pending" stackId="w" fill="#1A3C2B" />
                      <Bar dataKey="inProgress" name="In Progress" stackId="w" fill="#F4D35E" />
                      <Bar dataKey="resolved" name="Resolved" stackId="w" fill="#9EFFBF" stroke="#1A3C2B" strokeWidth={0.5} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <table className="sr-only">
                <caption>Department Workload Distribution Summary</caption>
                <thead>
                  <tr>
                    <th scope="col">Department</th>
                    <th scope="col">Pending</th>
                    <th scope="col">In Progress</th>
                    <th scope="col">Resolved</th>
                  </tr>
                </thead>
                <tbody>
                  {deptStats.map((d) => (
                    <tr key={d.department}>
                      <td>{d.department}</td>
                      <td>{d.pending}</td>
                      <td>{d.inProgress}</td>
                      <td>{d.resolved}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section aria-labelledby="analytics-trends-heading" className="bg-[#F7F7F5] p-6 space-y-4">
              <div>
                <h3 id="analytics-trends-heading" className="font-display text-base font-bold text-[#1A3C2B]">
                  Unresolved vs Resolved Trends
                </h3>
                <p className="text-xs text-[#4A4A46]">7-day trajectory of open backlog vs completed work</p>
              </div>
              <div className="blueprint-inset p-3">
                <div className="h-72 w-full" aria-hidden="true">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                    initialDimension={{ width: 520, height: 288 }}
                  >
                    <LineChart data={trends} margin={{ top: 8, right: 12, left: -16, bottom: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(58, 58, 56, 0.16)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10, fill: '#4A4A46', fontFamily: 'JetBrains Mono' }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 10, fill: '#4A4A46', fontFamily: 'JetBrains Mono' }}
                      />
                      <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                      <Line
                        type="monotone"
                        dataKey="unresolved"
                        name="Still Unresolved"
                        stroke="#D9532B"
                        strokeWidth={2}
                        dot={{ r: 3, fill: '#FF8C69', stroke: '#D9532B' }}
                      />
                      <Line
                        type="monotone"
                        dataKey="resolved"
                        name="Resolved"
                        stroke="#1A3C2B"
                        strokeWidth={2}
                        dot={{ r: 3, fill: '#9EFFBF', stroke: '#1A3C2B' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <table className="sr-only">
                <caption>Unresolved versus Resolved Trends Summary</caption>
                <thead>
                  <tr>
                    <th scope="col">Day</th>
                    <th scope="col">Still Unresolved</th>
                    <th scope="col">Resolved</th>
                  </tr>
                </thead>
                <tbody>
                  {trends.map((t) => (
                    <tr key={t.label}>
                      <td>{t.label}</td>
                      <td>{t.unresolved}</td>
                      <td>{t.resolved}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Location Ranking & Recurring Clusters */}
            <section aria-labelledby="analytics-locations-heading" className="bg-[#F7F7F5] p-6 space-y-4">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#1A3C2B]" aria-hidden="true" />
                <h3 id="analytics-locations-heading" className="font-display text-base font-bold text-[#1A3C2B]">
                  Campus Location Breakdown
                </h3>
              </div>
              <div className="overflow-x-auto blueprint-inset p-3">
                <table className="w-full text-left border-collapse text-xs" aria-label="Campus Location Breakdown">
                  <thead>
                    <tr className="border-b border-[#3A3A38]/20 text-[#4A4A46]">
                      <th scope="col" className="py-2 pr-3 font-mono-data text-[10px] uppercase tracking-[0.08em]">
                        Building
                      </th>
                      <th scope="col" className="py-2 px-2 font-mono-data text-[10px] uppercase tracking-[0.08em]">
                        Primary Category
                      </th>
                      <th scope="col" className="py-2 px-2 font-mono-data text-[10px] uppercase tracking-[0.08em] text-right">
                        Open
                      </th>
                      <th scope="col" className="py-2 px-2 font-mono-data text-[10px] uppercase tracking-[0.08em] text-right">
                        High/Crit
                      </th>
                      <th scope="col" className="py-2 pl-2 font-mono-data text-[10px] uppercase tracking-[0.08em] text-right">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#3A3A38]/12">
                    {locationHotspots.map((loc) => (
                      <tr key={loc.location}>
                        <td className="py-2.5 pr-3 font-medium text-[#161816]">{loc.location}</td>
                        <td className="py-2.5 px-2 text-[#4A4A46]">{loc.topCategory}</td>
                        <td className="py-2.5 px-2 text-right font-mono-data text-[#4A4A46]">{loc.open}</td>
                        <td className="py-2.5 px-2 text-right font-mono-data text-[#8B1E1E]">{loc.critical}</td>
                        <td className="py-2.5 pl-2 text-right font-mono-data font-bold text-[#1A3C2B]">{loc.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section aria-labelledby="analytics-clusters-heading" className="bg-[#F7F7F5] p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Repeat className="w-4 h-4 text-[#7C4A03]" aria-hidden="true" />
                <h3 id="analytics-clusters-heading" className="font-display text-base font-bold text-[#1A3C2B]">
                  Recurring Problem Clusters (2+ Reports in Same Building &amp; Category)
                </h3>
              </div>

              {recurringClusters.length === 0 ? (
                <div className="blueprint-inset py-10 text-center font-mono-data text-xs text-[#4A4A46] flex flex-col items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-[#4A4A46]" aria-hidden="true" />
                  <span>No multi-report clusters detected in this dataset scope yet.</span>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {recurringClusters.map((cluster) => (
                    <div
                      key={`${cluster.location}-${cluster.category}`}
                      className="blueprint-inset p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#161816]">
                          {cluster.location} · {cluster.category}
                        </p>
                        <p className="text-[11px] text-[#4A4A46] mt-0.5 truncate">
                          Latest: {cluster.latest.title}
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <p className="font-mono-data text-xs font-bold text-[#7C4A03]">
                          {cluster.count} reports ({cluster.openCount} open)
                        </p>
                        <button
                          type="button"
                          onClick={() => onSelectIssue(cluster.latest)}
                          className="font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold text-[#1A3C2B] hover:underline cursor-pointer"
                        >
                          Inspect Latest
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
