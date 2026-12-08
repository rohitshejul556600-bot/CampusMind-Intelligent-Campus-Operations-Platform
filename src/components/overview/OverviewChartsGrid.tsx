import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, MapPin } from 'lucide-react';
import type { ActiveView } from '../../types/campus';
import type { computeDepartmentStats, computeLocationHotspots } from '../../utils/analytics';
import { CHART_TOOLTIP_STYLE } from '../../utils/issueFormatting';

interface OverviewChartsGridProps {
  categoryData: Array<{ category: string; open: number; resolved: number }>;
  dailyTrends: Array<{ label: string; submitted: number; resolved: number }>;
  departmentData: ReturnType<typeof computeDepartmentStats>;
  locationHotspots: ReturnType<typeof computeLocationHotspots>;
  onNavigate: (view: ActiveView) => void;
}

export function OverviewChartsGrid({
  categoryData,
  dailyTrends,
  departmentData,
  locationHotspots,
  onNavigate,
}: OverviewChartsGridProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-[#3A3A38]/20 border border-[#3A3A38]/20">
      {/* Cell 1: Reports by Category (Coral Accent) */}
      <section aria-labelledby="bento-category-heading" className="bg-[#F7F7F5] p-6 sm:p-8 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 bg-[#FF8C69] border border-[#1A3C2B]/30 shrink-0" aria-hidden="true" />
              <span className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
                BENTO 01 // CATEGORY VOLUME
              </span>
            </div>
            <h3 id="bento-category-heading" className="font-display text-lg font-bold text-[#1A3C2B]">
              Reports by Category
            </h3>
            <p className="text-xs text-[#4A4A46]">Open vs resolved volume per infrastructure type</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#1A3C2B] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>Full Analytics</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="blueprint-inset p-3">
          <div className="h-64 w-full" aria-hidden="true">
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 520, height: 256 }}
            >
              <BarChart data={categoryData} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(58, 58, 56, 0.16)" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 10, fill: '#4A4A46', fontFamily: 'JetBrains Mono' }}
                  tickFormatter={(v: string) => (v.length > 12 ? `${v.slice(0, 11)}…` : v)}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: '#4A4A46', fontFamily: 'JetBrains Mono' }}
                />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="open" name="Open" stackId="a" fill="#1A3C2B" />
                <Bar dataKey="resolved" name="Resolved" stackId="a" fill="#9EFFBF" stroke="#1A3C2B" strokeWidth={0.5} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <table className="sr-only">
          <caption>Reports by Category Summary</caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Open</th>
              <th scope="col">Resolved</th>
            </tr>
          </thead>
          <tbody>
            {categoryData.map((row) => (
              <tr key={row.category}>
                <td>{row.category}</td>
                <td>{row.open}</td>
                <td>{row.resolved}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Cell 2: 7-Day Issue & Resolution Trend (Mint Accent) */}
      <section aria-labelledby="bento-trend-heading" className="bg-[#F7F7F5] p-6 sm:p-8 space-y-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-[#9EFFBF] border border-[#1A3C2B]/30 shrink-0" aria-hidden="true" />
            <span className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
              BENTO 02 // VELOCITY CURVE
            </span>
          </div>
          <h3 id="bento-trend-heading" className="font-display text-lg font-bold text-[#1A3C2B]">
            7-Day Issue &amp; Resolution Trend
          </h3>
          <p className="text-xs text-[#4A4A46]">Submitted vs resolved volume by creation day</p>
        </div>

        <div className="blueprint-inset p-3">
          <div className="h-64 w-full" aria-hidden="true">
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 520, height: 256 }}
            >
              <AreaChart data={dailyTrends} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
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
                <Area
                  type="monotone"
                  dataKey="submitted"
                  name="Submitted"
                  stroke="#1A3C2B"
                  fill="#1A3C2B"
                  fillOpacity={0.14}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#D9532B"
                  fill="#FF8C69"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <table className="sr-only">
          <caption>7-Day Issue and Resolution Trend Summary</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Submitted</th>
              <th scope="col">Resolved</th>
            </tr>
          </thead>
          <tbody>
            {dailyTrends.map((day) => (
              <tr key={day.label}>
                <td>{day.label}</td>
                <td>{day.submitted}</td>
                <td>{day.resolved}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Cell 3: Department Workload & Performance (Gold Accent) */}
      <section aria-labelledby="bento-dept-heading" className="bg-[#F7F7F5] p-6 sm:p-8 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 bg-[#F4D35E] border border-[#1A3C2B]/30 shrink-0" aria-hidden="true" />
              <span className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
                BENTO 03 // UNIT THROUGHPUT
              </span>
            </div>
            <h3 id="bento-dept-heading" className="font-display text-lg font-bold text-[#1A3C2B]">
              Department Workload &amp; Performance
            </h3>
            <p className="text-xs text-[#4A4A46]">Active queues and resolution rates across 6 campus teams</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('departments')}
            className="font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#1A3C2B] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>Workspaces</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-x-auto blueprint-inset p-3">
          <table
            aria-label="Department Workload and Performance Summary"
            className="w-full text-left border-collapse text-xs"
          >
            <thead>
              <tr className="border-b border-[#3A3A38]/20 text-[#4A4A46]">
                <th scope="col" className="py-2 pr-4 font-mono-data text-[10px] uppercase tracking-[0.08em]">
                  Department
                </th>
                <th scope="col" className="py-2 px-3 font-mono-data text-[10px] uppercase tracking-[0.08em] text-right">
                  SLA Target
                </th>
                <th scope="col" className="py-2 px-3 font-mono-data text-[10px] uppercase tracking-[0.08em] text-right">
                  Open Queue
                </th>
                <th scope="col" className="py-2 px-3 font-mono-data text-[10px] uppercase tracking-[0.08em] text-right">
                  Resolved
                </th>
                <th scope="col" className="py-2 pl-3 font-mono-data text-[10px] uppercase tracking-[0.08em] text-right">
                  Resolution Rate
                </th>
              </tr>
            </thead>
            <tbody>
              {departmentData.map((dept) => (
                <tr key={dept.department} className="border-b border-[#3A3A38]/12 last:border-0">
                  <td className="py-2.5 pr-4 font-medium text-[#161816]">{dept.department}</td>
                  <td className="py-2.5 px-3 text-right font-mono-data text-[#4A4A46]">
                    {dept.slaHours}h
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-data font-semibold text-[#161816]">
                    {dept.openTotal}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-data text-[#1A3C2B]">
                    {dept.resolved}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono-data text-[#4A4A46]">
                    {dept.resolutionRate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Cell 4: Frequently Reported Locations (Forest Accent) */}
      <section aria-labelledby="bento-locations-heading" className="bg-[#F7F7F5] p-6 sm:p-8 space-y-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-[#1A3C2B] shrink-0" aria-hidden="true" />
            <span className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
              BENTO 04 // LOCATION CONCENTRATION
            </span>
          </div>
          <h3 id="bento-locations-heading" className="font-display text-lg font-bold text-[#1A3C2B]">
            Frequently Reported Locations
          </h3>
          <p className="text-xs text-[#4A4A46]">Top campus buildings by incident count</p>
        </div>

        <ul className="blueprint-inset divide-y divide-[#3A3A38]/15">
          {locationHotspots.map((loc, idx) => (
            <li
              key={loc.location}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#161816] truncate flex items-center gap-2">
                  <span className="font-mono-data text-[10px] text-[#4A4A46]">
                    0{idx + 1}
                  </span>
                  <MapPin className="w-3.5 h-3.5 text-[#1A3C2B] shrink-0" aria-hidden="true" />
                  <span className="truncate">{loc.location}</span>
                </p>
                <p className="font-mono-data text-[10px] text-[#4A4A46] mt-0.5 pl-6">
                  PRIMARY: {loc.topCategory.toUpperCase()} · {loc.open} OPEN
                </p>
              </div>
              <span className="font-mono-data text-sm font-bold text-[#1A3C2B] shrink-0 border border-[#3A3A38]/20 bg-[#F7F7F5] px-2.5 py-0.5 rounded-[2px]">
                {loc.total}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
