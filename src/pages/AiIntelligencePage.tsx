import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bot,
  Cpu,
  GitMerge,
  Scale,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { queryAssistantViaApi } from '../services/apiClient';
import {
  DEPARTMENTS,
  FIELD_LIMITS,
  isIssueOpen,
  type AssistantResponse,
  type CampusIssue,
} from '../types/campus';
import { PriorityLabel, StatusLabel } from '../components/StatusIndicator';
import {
  CornerMarkers,
  NetworkTopologyGraph,
  StatusBadge,
} from '../components/TechnicalPrimitives';

interface AiIntelligencePageProps {
  issues: CampusIssue[];
  geminiConfigured: boolean | null;
  onSelectIssue: (issue: CampusIssue) => void;
}

const SUGGESTED_QUESTIONS = [
  'Which department has the highest pending workload?',
  'Which campus location has the most reports?',
  'What are the most common reported problems?',
  'Which issues need administrative attention?',
  'What operational improvements would you recommend?',
];

interface ChatTurn {
  id: string;
  question: string;
  response: AssistantResponse;
}

export function AiIntelligencePage({
  issues,
  geminiConfigured,
  onSelectIssue,
}: AiIntelligencePageProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const questionInputRef = useRef<HTMLInputElement | null>(null);

  const pendingDuplicates = useMemo(() => {
    return issues.filter(
      (i) => i.duplicateReviewStatus === 'pending_review' && i.duplicateCandidates.length > 0
    );
  }, [issues]);

  const issueById = useMemo(() => new Map(issues.map((i) => [i.id, i])), [issues]);

  const topTopologyNodes = useMemo(() => {
    const counts = DEPARTMENTS.map((dept) => {
      const open = issues.filter(
        (i) => i.assignedDepartment === dept && isIssueOpen(i.status)
      ).length;
      return {
        label: dept.split(' ')[0].toUpperCase(),
        metric: `${open} OPEN`,
        open,
      };
    }).sort((a, b) => b.open - a.open);

    return counts.slice(0, 3).map(({ label, metric }) => ({ label, metric }));
  }, [issues]);

  async function askAssistant(promptText: string) {
    const trimmed = promptText.trim();
    if (trimmed.length < FIELD_LIMITS.questionMin) {
      setError(`Please enter at least ${FIELD_LIMITS.questionMin} characters.`);
      questionInputRef.current?.focus();
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const response = await queryAssistantViaApi(trimmed, issues);
      setTurns((prev) => [
        {
          id: `${Date.now()}`,
          question: trimmed,
          response,
        },
        ...prev,
      ]);
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assistant request failed.');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void askAssistant(question);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 7 cols: Corner-Marked AI Operations Administrator Assistant */}
      <section
        aria-labelledby="assistant-section-heading"
        className="blueprint-panel relative p-6 sm:p-8 space-y-5 lg:col-span-7 bg-[#F7F7F5]"
      >
        <CornerMarkers />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#3A3A38]/20 pb-4">
          <div className="space-y-1.5">
            <StatusBadge
              label={geminiConfigured ? 'GEMINI 4 HYDROGEN CONNECTED' : 'RULE-BASED ANALYTICS FALLBACK'}
              tone={geminiConfigured ? 'mint' : 'gold'}
            />
            <h2
              id="assistant-section-heading"
              className="font-display text-2xl font-bold tracking-tight text-[#1A3C2B] flex items-center gap-2 pt-1"
            >
              <Bot className="w-5 h-5 text-[#1A3C2B]" aria-hidden="true" />
              <span>AI Operations Administrator Assistant</span>
            </h2>
            <p className="text-xs text-[#4A4A46]">
              Queries live Firestore campus records ({issues.length} active records) and never invents statistics.
            </p>
          </div>

          <span className="font-mono-data text-[10px] uppercase tracking-[0.08em] text-[#1A3C2B] inline-flex items-center gap-1.5 shrink-0">
            <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{issues.length} RECORDS INDEXED</span>
          </span>
        </div>

        <div className="space-y-2">
          <p className="font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#4A4A46]">
            Suggested Operational Queries
          </p>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => void askAssistant(q)}
                className="blueprint-btn px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-60 text-left"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <label htmlFor="assistant-question" className="sr-only">
            Ask a question about campus operations data
          </label>
          <input
            ref={questionInputRef}
            id="assistant-question"
            type="text"
            maxLength={FIELD_LIMITS.questionMax}
            value={question}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'assistant-query-error' : undefined}
            onChange={(e) => {
              setQuestion(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Ask about pending workload, building hotspots, critical issues..."
            className="flex-1 bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-4 py-2.5 text-sm text-[#161816]"
          />
          <button
            type="submit"
            disabled={loading}
            className="blueprint-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{loading ? 'Analyzing...' : 'Ask Assistant'}</span>
          </button>
        </form>

        {error && (
          <div
            id="assistant-query-error"
            role="alert"
            className="flex items-center gap-2 font-mono-data text-xs text-[#8B1E1E] bg-[#FF8C69]/20 border border-[#8B1E1E]/40 rounded-[2px] px-3.5 py-2.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-4 pt-2" aria-live="polite" aria-busy={loading}>
          {turns.length === 0 ? (
            <div className="blueprint-inset p-6 text-center font-mono-data text-xs text-[#4A4A46]">
              Select a suggested operational question or type your own above to inspect live campus metrics.
            </div>
          ) : (
            turns.map((turn) => (
              <article
                key={turn.id}
                className="border border-[#3A3A38]/25 bg-[#FFFFFF] rounded-[2px] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#3A3A38]/15 pb-2">
                  <p className="text-xs font-semibold text-[#161816]">{turn.question}</p>
                  <span className="font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold text-[#1A3C2B] shrink-0">
                    {turn.response.source === 'gemini' ? 'Gemini AI' : 'Deterministic Engine'}
                  </span>
                </div>

                {turn.response.fallbackReason && (
                  <p className="font-mono-data text-[11px] text-[#4A4A46]">
                    {turn.response.fallbackReason}
                  </p>
                )}

                <p className="text-sm text-[#161816] leading-relaxed">{turn.response.answer}</p>

                {turn.response.highlights.length > 0 && (
                  <ul className="space-y-1 text-xs text-[#4A4A46] list-disc pl-4">
                    {turn.response.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                )}

                {turn.response.referencedIssueIds.length > 0 && (
                  <div className="pt-2 border-t border-[#3A3A38]/15 flex flex-wrap items-center gap-2">
                    <span className="font-mono-data text-[10px] uppercase tracking-[0.08em] text-[#4A4A46]">
                      Referenced issues:
                    </span>
                    {turn.response.referencedIssueIds.map((refId) => {
                      const target = issueById.get(refId);
                      return (
                        <button
                          key={refId}
                          type="button"
                          onClick={() => target && onSelectIssue(target)}
                          disabled={!target}
                          className="blueprint-btn px-2.5 py-1 text-[11px] font-mono-data cursor-pointer disabled:opacity-50"
                        >
                          {refId}
                        </button>
                      );
                    })}
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </section>

      {/* Right 5 cols: Network Topology Graph, Duplicate Queue & Scoring Transparency */}
      <aside className="space-y-6 lg:col-span-5" aria-label="Operations topology and triage rules">
        <section aria-labelledby="topology-section-heading" className="blueprint-panel p-6 space-y-4 bg-[#F7F7F5]">
          <div className="flex items-center justify-between border-b border-[#3A3A38]/20 pb-3">
            <div>
              <span className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46]">
                ROUTING TOPOLOGY // LIVE LOAD
              </span>
              <h3 id="topology-section-heading" className="font-display text-base font-bold text-[#1A3C2B]">
                Campus Dispatch Network
              </h3>
            </div>
          </div>
          <NetworkTopologyGraph centerLabel="TRIAGE CORE" nodes={topTopologyNodes} />
        </section>

        <section aria-labelledby="duplicate-queue-heading" className="blueprint-panel p-5 space-y-4 bg-[#F7F7F5]">
          <div className="flex items-center justify-between">
            <h3
              id="duplicate-queue-heading"
              className="font-display text-base font-bold text-[#1A3C2B] flex items-center gap-2"
            >
              <GitMerge className="w-4 h-4 text-[#7C4A03]" aria-hidden="true" />
              <span>Duplicate Review Queue ({pendingDuplicates.length})</span>
            </h3>
          </div>
          <p className="text-xs text-[#4A4A46]">
            Similar reports are flagged automatically using token &amp; trigram similarity, never merged without administrator confirmation.
          </p>

          {pendingDuplicates.length === 0 ? (
            <div className="blueprint-inset p-4 font-mono-data text-xs text-[#4A4A46]">
              All flagged duplicate candidates have been reviewed.
            </div>
          ) : (
            <div className="space-y-3">
              {pendingDuplicates.map((issue) => (
                <div
                  key={issue.id}
                  className="border border-[#7C4A03]/40 bg-[#F4D35E]/20 rounded-[2px] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <PriorityLabel priority={issue.priority} score={issue.priorityScore} />
                    <StatusLabel status={issue.status} />
                  </div>
                  <p className="text-xs font-semibold text-[#161816]">{issue.title}</p>
                  <p className="text-[11px] text-[#4A4A46] font-mono-data">
                    Matches {issue.duplicateCandidates[0]?.issueId} (
                    {Math.round((issue.duplicateCandidates[0]?.similarity ?? 0) * 100)}% similarity)
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectIssue(issue)}
                    className="blueprint-btn w-full py-1.5 font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold cursor-pointer"
                  >
                    Review &amp; Confirm Action
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="scoring-transparency-heading" className="blueprint-panel p-5 space-y-3 bg-[#F7F7F5]">
          <h3
            id="scoring-transparency-heading"
            className="font-display text-base font-bold text-[#1A3C2B] flex items-center gap-2"
          >
            <Scale className="w-4 h-4 text-[#1A3C2B]" aria-hidden="true" />
            <span>Transparent Priority Scoring Algorithm</span>
          </h3>
          <p className="text-xs text-[#4A4A46] leading-relaxed">
            Priority is calculated deterministically out of 100 points so every administrator sees why an issue was escalated:
          </p>
          <ul className="space-y-2 text-xs text-[#161816] font-mono-data">
            <li className="flex justify-between border-b border-[#3A3A38]/15 pb-1.5">
              <span>Reporter Urgency (Low 10 → Crit 40)</span>
              <span>40 pts</span>
            </li>
            <li className="flex justify-between border-b border-[#3A3A38]/15 pb-1.5">
              <span>Operational Impact Scope</span>
              <span>25 pts</span>
            </li>
            <li className="flex justify-between border-b border-[#3A3A38]/15 pb-1.5">
              <span>Category Risk Weight</span>
              <span>20 pts</span>
            </li>
            <li className="flex justify-between">
              <span>Acute Hazard Keyword Signals</span>
              <span>15 pts</span>
            </li>
          </ul>
          <div className="blueprint-inset p-3 text-xs text-[#4A4A46] flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1A3C2B] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Guardrail: AI never overrides safety flags or auto-closes issues; safety-related tickets enforce human supervisor verification.
            </span>
          </div>
        </section>
      </aside>
    </div>
  );
}
