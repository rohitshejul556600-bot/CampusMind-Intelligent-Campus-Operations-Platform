import { useState } from 'react';
import { PlusCircle } from 'lucide-react';
import type { ActiveView } from '../../types/campus';
import { StatusBadge } from '../TechnicalPrimitives';

interface OverviewHeroProps {
  filteredCount: number;
  userReports: number;
  sampleReports: number;
  originFilter: 'all' | 'user' | 'sample';
  onChangeOriginFilter: (filter: 'all' | 'user' | 'sample') => void;
  onNavigate: (view: ActiveView) => void;
}

export function OverviewHero({
  filteredCount,
  userReports,
  sampleReports,
  originFilter,
  onChangeOriginFilter,
  onNavigate,
}: OverviewHeroProps) {
  const [heroImageError, setHeroImageError] = useState(false);

  return (
    <section
      aria-labelledby="overview-hero-title"
      className="blueprint-panel p-6 sm:p-8 bg-[#F7F7F5]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-8 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge label="OPEN OPS // FIRESTORE SYNC" tone="forest" />
            <span className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
              6 CAMPUS UNITS · REAL-TIME TRIAGE
            </span>
          </div>

          <h2
            id="overview-hero-title"
            className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[0.94] text-[#1A3C2B]"
          >
            Campus Operations Command Center
          </h2>

          <p className="border-l border-[#1A3C2B]/40 pl-3.5 font-mono-data text-[13px] uppercase tracking-[0.06em] leading-relaxed text-[#4A4A46]">
            Showing {filteredCount} records ({userReports} user-submitted · {sampleReports} labeled sample)
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <div
              role="group"
              aria-label="Filter operations data by origin"
              className="inline-flex items-center border border-[#3A3A38]/25 bg-[#FFFFFF] p-0.5 rounded-[2px]"
            >
              {(
                [
                  { id: 'all', label: 'All Data' },
                  { id: 'user', label: 'User Submitted' },
                  { id: 'sample', label: 'Sample Only' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={originFilter === tab.id}
                  onClick={() => onChangeOriginFilter(tab.id)}
                  className={`px-3 py-1.5 font-mono-data text-[10px] uppercase tracking-[0.08em] rounded-[2px] transition-colors whitespace-nowrap cursor-pointer ${
                    originFilter === tab.id
                      ? 'bg-[#1A3C2B] text-[#F7F7F5] font-semibold'
                      : 'text-[#4A4A46] hover:text-[#1A3C2B]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="blueprint-btn-primary inline-flex items-center gap-1.5 px-4 py-2 font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Log Campus Issue</span>
            </button>
          </div>
        </div>

        {/* Wireframe Orbit Container + Luminosity Blended Aerial Graphic */}
        <div className="lg:col-span-4 flex justify-center lg:justify-end">
          <div className="relative w-full max-w-[240px] aspect-square border border-[#3A3A38]/25 bg-[#FFFFFF] p-4 flex items-center justify-center rounded-[2px]">
            <svg
              viewBox="0 0 220 220"
              className="pointer-events-none absolute inset-0 w-full h-full animate-orbit-slow"
              aria-hidden="true"
            >
              <circle
                cx="110"
                cy="110"
                r="98"
                fill="none"
                stroke="#1A3C2B"
                strokeWidth="1"
                strokeOpacity="0.3"
                strokeDasharray="4 4"
              />
              <rect x="106" y="8" width="8" height="8" fill="#FF8C69" stroke="#1A3C2B" strokeWidth="1" />
              <rect x="192" y="150" width="8" height="8" fill="#9EFFBF" stroke="#1A3C2B" strokeWidth="1" />
              <rect x="20" y="150" width="8" height="8" fill="#F4D35E" stroke="#1A3C2B" strokeWidth="1" />
            </svg>

            <div className="relative w-full h-full overflow-hidden border border-[#3A3A38]/25 bg-[#F7F7F5]">
              {heroImageError ? (
                <div
                  className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-[#F7F7F5]"
                  aria-label="Architectural blueprint campus grid schematic"
                >
                  <svg viewBox="0 0 120 120" className="w-20 h-20 text-[#1A3C2B]" aria-hidden="true">
                    <rect x="12" y="12" width="96" height="96" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />
                    <line x1="60" y1="12" x2="60" y2="108" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.4" />
                    <line x1="12" y1="60" x2="108" y2="60" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.4" />
                    <rect x="34" y="34" width="52" height="52" fill="#9EFFBF" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.2" />
                  </svg>
                  <span className="font-mono-data text-[9px] uppercase tracking-[0.1em] text-[#1A3C2B] mt-2">
                    QUAD BLUEPRINT // SECTOR 01
                  </span>
                </div>
              ) : (
                <img
                  src="/src/assets/images/campus_blueprint_aerial_1796712940308.jpg"
                  alt="Aerial blueprint view of the campus quad and engineering facilities"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImageError(true)}
                  className="w-full h-full object-cover mix-blend-luminosity opacity-90 hover:mix-blend-normal hover:opacity-100 transition-all duration-200"
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
