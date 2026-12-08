import type { CampusMetricsSummary } from '../../utils/analytics';

interface OverviewKpiGridProps {
  metrics: CampusMetricsSummary;
}

export function OverviewKpiGrid({ metrics }: OverviewKpiGridProps) {
  const cards = [
    {
      label: 'Total Reports',
      value: metrics.totalReports,
      note: 'Tracked in Firestore',
      chipClass: 'bg-[#1A3C2B]',
      valueClass: 'text-[#161816]',
    },
    {
      label: 'Pending Triage',
      value: metrics.pendingIssues,
      note: 'Submitted / Assigned',
      chipClass: 'bg-[#1A3C2B] border border-[#1A3C2B]',
      valueClass: 'text-[#1A3C2B]',
    },
    {
      label: 'In Progress',
      value: metrics.inProgressIssues,
      note: 'Active field dispatch',
      chipClass: 'bg-[#F4D35E] border border-[#3A3A38]/40',
      valueClass: 'text-[#7C4A03]',
    },
    {
      label: 'Resolved & Closed',
      value: metrics.resolvedIssues,
      note: 'Completed tickets',
      chipClass: 'bg-[#9EFFBF] border border-[#1A3C2B]/50',
      valueClass: 'text-[#1A3C2B]',
    },
    {
      label: 'Critical Open',
      value: metrics.criticalIssues,
      note: 'Immediate attention',
      chipClass: 'bg-[#FF8C69] border border-[#8B1E1E]/40',
      valueClass: 'text-[#8B1E1E]',
    },
    {
      label: 'Avg Resolution',
      value: metrics.avgResolutionHours !== null ? `${metrics.avgResolutionHours}h` : '—',
      note: 'From resolved timestamps',
      chipClass: 'bg-[#3A3A38]',
      valueClass: 'text-[#161816]',
    },
  ] as const;

  return (
    <section aria-label="Key Campus Operational Metrics">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-px bg-[#3A3A38]/20 border border-[#3A3A38]/20">
        {cards.map((card) => (
          <div key={card.label} className="bg-[#F7F7F5] p-5 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 shrink-0 ${card.chipClass}`} aria-hidden="true" />
              <p className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
                {card.label}
              </p>
            </div>
            <p className={`text-3xl font-display font-bold font-mono-data ${card.valueClass}`}>
              {card.value}
            </p>
            <p className="font-mono-data text-[10px] text-[#4A4A46]">{card.note}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
