import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  FlaskConical,
  Info,
  Loader2,
  UserCheck,
  Wrench,
} from 'lucide-react';
import type { IssueStatus, PriorityLevel } from '../types/campus';

export function PriorityLabel({ priority, score }: { priority: PriorityLevel; score?: number }) {
  const styles: Record<PriorityLevel, { text: string; chip: string; Icon: typeof AlertOctagon }> = {
    Critical: { text: 'text-[#8B1E1E]', chip: 'bg-[#FF8C69]', Icon: AlertOctagon },
    High: { text: 'text-[#7C4A03]', chip: 'bg-[#F4D35E]', Icon: AlertTriangle },
    Medium: { text: 'text-[#1A3C2B]', chip: 'bg-[#9EFFBF]', Icon: Info },
    Low: { text: 'text-[#4A4A46]', chip: 'bg-[#D6D6D0]', Icon: Clock },
  };
  const { text, chip, Icon } = styles[priority];

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono-data text-[11px] font-semibold uppercase tracking-[0.06em] ${text}`}
    >
      <span className={`w-2 h-2 shrink-0 ${chip} border border-[#3A3A38]/30`} aria-hidden="true" />
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{priority}</span>
      {typeof score === 'number' && (
        <span className="font-mono-data text-[10px] font-medium opacity-80">({score})</span>
      )}
    </span>
  );
}

export function StatusLabel({ status }: { status: IssueStatus }) {
  const styles: Record<IssueStatus, { text: string; Icon: typeof CheckCircle2 }> = {
    Submitted: { text: 'text-[#4A4A46]', Icon: Clock },
    'Under Review': { text: 'text-[#1A3C2B]', Icon: Info },
    Assigned: { text: 'text-[#1A3C2B]', Icon: UserCheck },
    'In Progress': { text: 'text-[#7C4A03]', Icon: Wrench },
    Resolved: { text: 'text-[#1A3C2B]', Icon: CheckCircle2 },
    Closed: { text: 'text-[#4A4A46]', Icon: CheckCircle2 },
  };
  const { text, Icon } = styles[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono-data text-[11px] font-medium uppercase tracking-[0.06em] ${text}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function DataOriginLabel({ origin }: { origin: 'user' | 'sample' }) {
  if (origin === 'sample') {
    return (
      <span
        className="inline-flex items-center gap-1 font-mono-data text-[10px] uppercase tracking-[0.08em] font-medium text-[#4A4A46]"
        title="Demonstration sample record"
      >
        <FlaskConical className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>Sample Data</span>
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold text-[#1A3C2B]"
      title="Live user-submitted record"
    >
      <UserCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>User Submitted</span>
    </span>
  );
}

export function AnalysisSourceLabel({ source }: { source: 'gemini' | 'fallback' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 font-mono-data text-[10px] uppercase tracking-[0.08em] font-medium ${
        source === 'gemini' ? 'text-[#1A3C2B]' : 'text-[#4A4A46]'
      }`}
    >
      <Cpu className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{source === 'gemini' ? 'Gemini AI' : 'Rule-Based Engine'}</span>
    </span>
  );
}

export function LoadingState({ label = 'Loading campus records...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="blueprint-panel p-10 flex flex-col items-center justify-center text-[#1A3C2B] gap-3"
    >
      <Loader2 className="w-5 h-5 animate-spin text-[#1A3C2B]" aria-hidden="true" />
      <p className="font-mono-data text-xs uppercase tracking-[0.1em] font-medium">{label}</p>
    </div>
  );
}
