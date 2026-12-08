import { useState } from 'react';
import { Database, RotateCcw, Save, ShieldAlert, Trash2 } from 'lucide-react';
import type { HealthStatus } from '../services/apiClient';
import { FIELD_LIMITS, type DepartmentConfig } from '../types/campus';
import { CornerMarkers } from '../components/TechnicalPrimitives';

interface SettingsPageProps {
  departments: DepartmentConfig[];
  health: HealthStatus | null;
  firestoreOnline: boolean | null;
  sampleCount: number;
  userCount: number;
  onSaveDepartment: (departmentId: string, slaHours: number, leadTitle: string) => Promise<void>;
  onLoadSampleData: () => Promise<void>;
  onClearSampleData: () => Promise<void>;
}

export function SettingsPage({
  departments,
  health,
  firestoreOnline,
  sampleCount,
  userCount,
  onSaveDepartment,
  onLoadSampleData,
  onClearSampleData,
}: SettingsPageProps) {
  const [drafts, setDrafts] = useState<Record<string, { slaInput: string; leadTitle: string }>>({});
  const [savingDeptId, setSavingDeptId] = useState<string | null>(null);
  const [datasetBusy, setDatasetBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  function getDraft(dept: DepartmentConfig) {
    return (
      drafts[dept.id] ?? {
        slaInput: String(dept.slaHours),
        leadTitle: dept.leadTitle,
      }
    );
  }

  async function handleSaveDept(dept: DepartmentConfig) {
    const draft = getDraft(dept);
    const trimmedLead = (draft.leadTitle.trim() || dept.leadTitle).trim();
    if (trimmedLead.length < 2) {
      setFeedback('Department lead title must be at least 2 characters.');
      return;
    }
    const trimmedSla = draft.slaInput.trim();
    const parsedSla = Number(trimmedSla);
    if (
      !trimmedSla ||
      !Number.isInteger(parsedSla) ||
      parsedSla < FIELD_LIMITS.slaHoursMin ||
      parsedSla > FIELD_LIMITS.slaHoursMax
    ) {
      setFeedback(
        `SLA target must be a whole number between ${FIELD_LIMITS.slaHoursMin} and ${FIELD_LIMITS.slaHoursMax} hours.`
      );
      return;
    }
    setSavingDeptId(dept.id);
    setFeedback(null);
    try {
      await onSaveDepartment(dept.id, parsedSla, trimmedLead.slice(0, FIELD_LIMITS.leadTitleMax));
      setDrafts((prev) => {
        if (!(dept.id in prev)) return prev;
        const next = { ...prev };
        delete next[dept.id];
        return next;
      });
      setFeedback(`Updated SLA target for ${dept.name}.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update department SLA.');
    } finally {
      setSavingDeptId(null);
    }
  }

  async function handleLoadSample() {
    setDatasetBusy(true);
    setFeedback(null);
    try {
      await onLoadSampleData();
      setFeedback('Loaded 8 demonstration campus records into Firestore.');
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Unable to load sample demonstration records.'
      );
    } finally {
      setDatasetBusy(false);
    }
  }

  async function handleClearSample() {
    setDatasetBusy(true);
    setFeedback(null);
    try {
      await onClearSampleData();
      setFeedback('Cleared sample demonstration records while preserving user-submitted issues.');
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Unable to clear sample demonstration records.'
      );
    } finally {
      setDatasetBusy(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="blueprint-panel border-[#1A3C2B]/40 bg-[#9EFFBF]/25 px-5 py-3 font-mono-data text-xs font-medium text-[#1A3C2B]"
        >
          {feedback}
        </div>
      )}

      {/* System Capability Summary */}
      <section aria-labelledby="settings-platform-heading" className="blueprint-panel p-6 space-y-4 bg-[#F7F7F5]">
        <h2 id="settings-platform-heading" className="font-display text-lg font-bold text-[#1A3C2B]">
          Platform Integration &amp; AI Configuration
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#3A3A38]/20 border border-[#3A3A38]/20 text-xs">
          <div className="bg-[#FFFFFF] p-4 space-y-1">
            <p className="font-mono-data text-[10px] uppercase tracking-[0.08em] text-[#4A4A46]">
              Firestore Persistence
            </p>
            <p className="text-sm font-semibold text-[#161816]">
              {firestoreOnline ? 'Connected to Firestore Enterprise' : 'Connection Check Pending / Offline'}
            </p>
            <p className="text-[#4A4A46] font-mono-data">
              {userCount} user-submitted · {sampleCount} sample records
            </p>
          </div>

          <div className="bg-[#FFFFFF] p-4 space-y-1">
            <p className="font-mono-data text-[10px] uppercase tracking-[0.08em] text-[#4A4A46]">
              Server-Side Intelligence Engine
            </p>
            <p className="text-sm font-semibold text-[#161816]">
              {health?.geminiConfigured
                ? 'Gemini 4 Hydrogen Active'
                : 'Deterministic Rule Fallback Active'}
            </p>
            <p className="text-[#4A4A46]">
              API credentials are managed server-side via environment configuration.
            </p>
          </div>
        </div>
      </section>

      {/* Sample Dataset Management */}
      <section aria-labelledby="settings-dataset-heading" className="blueprint-panel p-6 space-y-4 bg-[#F7F7F5]">
        <div className="space-y-1">
          <h2 id="settings-dataset-heading" className="font-display text-lg font-bold text-[#1A3C2B] flex items-center gap-2">
            <Database className="w-4 h-4 text-[#1A3C2B]" aria-hidden="true" />
            <span>Demonstration Dataset Controls</span>
          </h2>
          <p className="text-xs text-[#4A4A46]">
            Sample records are strictly tagged as <span className="font-mono-data">dataOrigin: &quot;sample&quot;</span> so operators can distinguish demonstration scenarios from real user-submitted issues.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={datasetBusy}
            onClick={handleLoadSample}
            className="blueprint-btn inline-flex items-center gap-2 px-4 py-2.5 font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold cursor-pointer disabled:opacity-60"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Load / Restore Sample Dataset (8 Issues)</span>
          </button>

          <button
            type="button"
            disabled={datasetBusy || sampleCount === 0}
            onClick={handleClearSample}
            className="blueprint-btn inline-flex items-center gap-2 px-4 py-2.5 font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold text-[#8B1E1E] cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear Sample Records Only</span>
          </button>
        </div>
      </section>

      {/* Corner-Marked Department SLA Targets */}
      <section aria-labelledby="settings-sla-heading" className="blueprint-panel relative p-6 space-y-4 bg-[#F7F7F5]">
        <CornerMarkers />
        <div>
          <h2 id="settings-sla-heading" className="font-display text-lg font-bold text-[#1A3C2B]">
            Department SLA &amp; Operations Leads
          </h2>
          <p id="settings-sla-hint" className="text-xs text-[#4A4A46]">
            Enter whole SLA target hours between 1 and 720. Updates persist directly to the Firestore <span className="font-mono-data">departments</span> collection.
          </p>
        </div>

        <div className="space-y-2.5">
          {departments.map((dept) => {
            const draft = getDraft(dept);
            return (
              <div
                key={dept.id}
                className="blueprint-inset p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
              >
                <div className="md:col-span-4">
                  <p className="text-xs font-semibold text-[#161816]">{dept.name}</p>
                </div>
                <div className="md:col-span-4">
                  <label className="sr-only" htmlFor={`lead-${dept.id}`}>
                    Lead Title for {dept.name}
                  </label>
                  <input
                    id={`lead-${dept.id}`}
                    type="text"
                    maxLength={FIELD_LIMITS.leadTitleMax}
                    value={draft.leadTitle}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [dept.id]: { ...draft, leadTitle: e.target.value },
                      }))
                    }
                    className="w-full bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-2.5 py-1.5 text-xs text-[#161816]"
                  />
                </div>
                <div className="md:col-span-2 flex items-center gap-1.5">
                  <label className="sr-only" htmlFor={`sla-${dept.id}`}>
                    SLA Hours for {dept.name}
                  </label>
                  <input
                    id={`sla-${dept.id}`}
                    type="number"
                    min={FIELD_LIMITS.slaHoursMin}
                    max={FIELD_LIMITS.slaHoursMax}
                    aria-describedby="settings-sla-hint"
                    value={draft.slaInput}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [dept.id]: { ...draft, slaInput: e.target.value },
                      }))
                    }
                    className="w-full bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-2.5 py-1.5 text-xs font-mono-data text-[#161816]"
                  />
                  <span className="font-mono-data text-xs text-[#4A4A46]">h</span>
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <button
                    type="button"
                    disabled={savingDeptId === dept.id}
                    onClick={() => void handleSaveDept(dept)}
                    className="blueprint-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3 h-3" aria-hidden="true" />
                    <span>{savingDeptId === dept.id ? 'Saving' : 'Save'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Open Demonstration Disclosure */}
      <section aria-labelledby="settings-security-heading" className="blueprint-panel p-6 space-y-2 border-[#7C4A03]/35 bg-[#F4D35E]/15">
        <h2 id="settings-security-heading" className="font-display text-sm font-bold text-[#7C4A03] flex items-center gap-2">
          <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          <span>Public Demonstration Security Notice</span>
        </h2>
        <p className="text-xs text-[#161816] leading-relaxed">
          Per demonstration requirements, CampusMind omits login screens so evaluators can immediately inspect every workflow. Do not enter personal, student, or confidential institutional data. Before production campus deployment, enable Firebase Authentication and role-based access controls on all administrative mutations.
        </p>
      </section>
    </div>
  );
}
