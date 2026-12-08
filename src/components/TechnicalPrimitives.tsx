import { Quote, Star } from 'lucide-react';

interface StatusBadgeProps {
  label: string;
  tone?: 'forest' | 'coral' | 'mint' | 'gold';
}

const SQUARE_TONES: Record<NonNullable<StatusBadgeProps['tone']>, string> = {
  forest: 'bg-[#1A3C2B]',
  coral: 'bg-[#FF8C69]',
  mint: 'bg-[#9EFFBF]',
  gold: 'bg-[#F4D35E]',
};

/**
 * Minimalist technical status indicator with 8x8px square marker and JetBrains Mono text.
 */
export function StatusBadge({ label, tone = 'forest' }: StatusBadgeProps) {
  return (
    <span className="inline-flex items-center gap-2 border border-[#1A3C2B]/20 bg-[#F7F7F5] px-3 py-1 rounded-[2px] whitespace-nowrap shrink-0">
      <span
        className={`w-2 h-2 shrink-0 ${SQUARE_TONES[tone]} border border-[#1A3C2B]/30`}
        aria-hidden="true"
      />
      <span className="font-mono-data text-[10px] font-semibold uppercase tracking-[0.1em] text-[#1A3C2B]">
        {label}
      </span>
    </span>
  );
}

/**
 * Four L-shaped 10x10px Forest Green corner markers for technical blueprint containers.
 */
export function CornerMarkers() {
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-px -left-px w-[10px] h-[10px] border-t-2 border-l-2 border-[#1A3C2B]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-px -right-px w-[10px] h-[10px] border-t-2 border-r-2 border-[#1A3C2B]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-px -left-px w-[10px] h-[10px] border-b-2 border-l-2 border-[#1A3C2B]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-px -right-px w-[10px] h-[10px] border-b-2 border-r-2 border-[#1A3C2B]"
      />
    </>
  );
}

interface NetworkTopologyGraphProps {
  centerLabel?: string;
  nodes?: Array<{ label: string; metric: string }>;
}

/**
 * Animated circular SVG topology diagram with central Forest Green hub and 3 orbiting nodes.
 */
export function NetworkTopologyGraph({
  centerLabel = 'TRIAGE CORE',
  nodes = [
    { label: 'IT SUPPORT', metric: 'WLAN / AV' },
    { label: 'ELECTRICAL', metric: 'POWER' },
    { label: 'INFRASTRUCTURE', metric: 'HVAC / LAB' },
  ],
}: NetworkTopologyGraphProps) {
  const n0 = nodes[0] ?? { label: 'NODE A', metric: '01' };
  const n1 = nodes[1] ?? { label: 'NODE B', metric: '02' };
  const n2 = nodes[2] ?? { label: 'NODE C', metric: '03' };

  return (
    <div className="relative w-full max-w-[450px] aspect-square mx-auto border border-[#3A3A38]/20 rounded-full bg-[#F7F7F5] flex items-center justify-center p-4">
      <svg
        viewBox="0 0 360 360"
        className="w-full h-full overflow-visible"
        role="img"
        aria-label={`Campus operations dispatch topology graph: ${n0.label} (${n0.metric}), ${n1.label} (${n1.metric}), ${n2.label} (${n2.metric})`}
      >
        {/* Outer static reference ring */}
        <circle
          cx="180"
          cy="180"
          r="140"
          fill="none"
          stroke="#1A3C2B"
          strokeWidth="1"
          strokeOpacity="0.25"
          strokeDasharray="4 4"
        />
        <circle
          cx="180"
          cy="180"
          r="82"
          fill="none"
          stroke="#3A3A38"
          strokeWidth="0.75"
          strokeOpacity="0.2"
        />

        {/* Rotating orbital assembly (20s linear infinite) */}
        <g className="animate-orbit-slow">
          {/* 1px solid radial lines at 0.2 opacity */}
          <line x1="180" y1="180" x2="180" y2="40" stroke="#1A3C2B" strokeWidth="1" strokeOpacity="0.2" />
          <line x1="180" y1="180" x2="301" y2="250" stroke="#1A3C2B" strokeWidth="1" strokeOpacity="0.2" />
          <line x1="180" y1="180" x2="59" y2="250" stroke="#1A3C2B" strokeWidth="1" strokeOpacity="0.2" />

          {/* Orbit Node 1 (Top - Coral) */}
          <rect x="172" y="32" width="16" height="16" fill="#FF8C69" stroke="#1A3C2B" strokeWidth="1" />
          {/* Orbit Node 2 (Bottom Right - Mint) */}
          <rect x="293" y="242" width="16" height="16" fill="#9EFFBF" stroke="#1A3C2B" strokeWidth="1" />
          {/* Orbit Node 3 (Bottom Left - Gold) */}
          <rect x="51" y="242" width="16" height="16" fill="#F4D35E" stroke="#1A3C2B" strokeWidth="1" />
        </g>

        {/* Central 16px solid Forest Green node */}
        <rect x="172" y="172" width="16" height="16" fill="#1A3C2B" />
        <text
          x="180"
          y="206"
          textAnchor="middle"
          fill="#1A3C2B"
          className="font-mono-data text-[10px] font-semibold tracking-[0.1em]"
        >
          {centerLabel}
        </text>
      </svg>

      {/* Crisp monospaced legend corners anchored inside boundary */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-[#F7F7F5] border border-[#3A3A38]/20 px-2 py-0.5 font-mono-data text-[9px] uppercase tracking-[0.1em] text-[#1A3C2B] whitespace-nowrap">
        {n0.label} · {n0.metric}
      </div>
      <div className="absolute bottom-6 left-4 bg-[#F7F7F5] border border-[#3A3A38]/20 px-2 py-0.5 font-mono-data text-[9px] uppercase tracking-[0.1em] text-[#1A3C2B] whitespace-nowrap">
        {n2.label} · {n2.metric}
      </div>
      <div className="absolute bottom-6 right-4 bg-[#F7F7F5] border border-[#3A3A38]/20 px-2 py-0.5 font-mono-data text-[9px] uppercase tracking-[0.1em] text-[#1A3C2B] whitespace-nowrap">
        {n1.label} · {n1.metric}
      </div>
    </div>
  );
}

interface MonospacedNoteCardProps {
  quote: string;
  author: string;
  role: string;
  initials: string;
  accentTone?: 'forest' | 'coral' | 'mint' | 'gold';
}

const AVATAR_TONE_CLASSES: Record<NonNullable<MonospacedNoteCardProps['accentTone']>, string> = {
  forest: 'bg-[#1A3C2B] text-[#FFFFFF]',
  coral: 'bg-[#FF8C69] text-[#161816]',
  mint: 'bg-[#9EFFBF] text-[#161816]',
  gold: 'bg-[#F4D35E] text-[#161816]',
};

/**
 * Flat 1px-bordered monospaced field log / testimonial card with square avatar tile.
 */
export function MonospacedNoteCard({
  quote,
  author,
  role,
  initials,
  accentTone = 'forest',
}: MonospacedNoteCardProps) {
  return (
    <article className="border border-[#3A3A38]/20 bg-[#F7F7F5] rounded-none flex flex-col justify-between">
      <div className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <Quote className="w-3.5 h-3.5 text-[#1A3C2B]" aria-hidden="true" />
          <div className="flex items-center gap-1" aria-label="Verified 5 of 5 reliability check">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Star
                key={idx}
                className="w-2.5 h-2.5 fill-[#1A3C2B] text-[#1A3C2B]"
                aria-hidden="true"
              />
            ))}
          </div>
        </div>
        <p className="font-mono-data text-[12px] leading-[1.6] text-[#161816]">{quote}</p>
      </div>
      <div className="border-t border-[#3A3A38]/20 px-5 py-3 flex items-center gap-3 bg-[#FFFFFF]">
        <div
          className={`w-8 h-8 rounded-none flex items-center justify-center font-mono-data text-[10px] font-semibold shrink-0 ${AVATAR_TONE_CLASSES[accentTone]}`}
          aria-hidden="true"
        >
          {initials}
        </div>
        <div className="min-w-0">
          <p className="font-mono-data text-[11px] font-semibold text-[#161816] truncate">
            {author}
          </p>
          <p className="font-mono-data text-[10px] uppercase tracking-[0.08em] text-[#4A4A46] truncate">
            {role}
          </p>
        </div>
      </div>
    </article>
  );
}
