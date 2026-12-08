import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertTriangle, ImagePlus, Send, Trash2 } from 'lucide-react';
import { analyzeIssueViaApi } from '../services/apiClient';
import {
  AFFECTED_SCOPES,
  ALLOWED_IMAGE_MIME_TYPES,
  CAMPUS_BUILDINGS,
  CATEGORIES,
  FIELD_LIMITS,
  URGENCY_LEVELS,
  type ActiveView,
  type AffectedScope,
  type AllowedImageMimeType,
  type CampusIssue,
  type IssueAnalysisResponse,
  type IssueCategory,
  type UrgencyLevel,
} from '../types/campus';
import { CornerMarkers, StatusBadge } from '../components/TechnicalPrimitives';
import { TriageResultPanel } from '../components/TriageResultPanel';

interface ReportIssuePageProps {
  existingIssues: CampusIssue[];
  onSubmitIssue: (params: {
    title: string;
    description: string;
    location: string;
    reportedCategory: IssueCategory;
    urgency: UrgencyLevel;
    affectedScope: AffectedScope;
    analysis: IssueAnalysisResponse;
    attachmentName?: string;
    attachmentMimeType?: string;
  }) => Promise<CampusIssue>;
  onNavigate: (view: ActiveView) => void;
}

export function ReportIssuePage({
  existingIssues,
  onSubmitIssue,
  onNavigate,
}: ReportIssuePageProps) {
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState<string>(CAMPUS_BUILDINGS[0]);
  const [category, setCategory] = useState<IssueCategory>('Infrastructure');
  const [urgency, setUrgency] = useState<UrgencyLevel>('Medium');
  const [affectedScope, setAffectedScope] = useState<AffectedScope>('Classroom / Lab');
  const [description, setDescription] = useState('');

  const [attachment, setAttachment] = useState<{
    fileName: string;
    mimeType: AllowedImageMimeType;
    base64Data: string;
    previewUrl: string;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrorKey, setFieldErrorKey] = useState<'title' | 'location' | 'description' | null>(
    null
  );
  const [submittedRecord, setSubmittedRecord] = useState<{
    issue: CampusIssue;
    analysis: IssueAnalysisResponse;
  } | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const locationInputRef = useRef<HTMLInputElement | null>(null);
  const descriptionInputRef = useRef<HTMLTextAreaElement | null>(null);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    setFieldErrorKey(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as AllowedImageMimeType)) {
      setError('Supporting image must be JPEG, PNG, or WebP format.');
      return;
    }

    if (file.size > FIELD_LIMITS.maxAttachmentBytes) {
      setError('Supporting image must be 2 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64Part = result.split(',')[1] ?? '';
      if (!base64Part) {
        setError('Unable to read image file.');
        return;
      }
      setAttachment({
        fileName: file.name,
        mimeType: file.type as AllowedImageMimeType,
        base64Data: base64Part,
        previewUrl: result,
      });
    };
    reader.onerror = () => {
      setError('Failed to read the selected image file. Please try another photo.');
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrorKey(null);

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const trimmedLoc = location.trim();

    if (trimmedTitle.length < FIELD_LIMITS.titleMin) {
      setFieldErrorKey('title');
      setError(`Issue title must be at least ${FIELD_LIMITS.titleMin} characters.`);
      titleInputRef.current?.focus();
      return;
    }
    if (trimmedLoc.length < FIELD_LIMITS.locationMin) {
      setFieldErrorKey('location');
      setError('Please enter a valid campus building or room location.');
      locationInputRef.current?.focus();
      return;
    }
    if (trimmedDesc.length < FIELD_LIMITS.descriptionMin) {
      setFieldErrorKey('description');
      setError(`Detailed description must be at least ${FIELD_LIMITS.descriptionMin} characters.`);
      descriptionInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const analysis = await analyzeIssueViaApi({
        title: trimmedTitle,
        description: trimmedDesc,
        location: trimmedLoc,
        category,
        urgency,
        affectedScope,
        existingIssues,
        imageAttachment: attachment
          ? {
              fileName: attachment.fileName,
              mimeType: attachment.mimeType,
              base64Data: attachment.base64Data,
            }
          : undefined,
      });

      const created = await onSubmitIssue({
        title: trimmedTitle,
        description: trimmedDesc,
        location: trimmedLoc,
        reportedCategory: category,
        urgency,
        affectedScope,
        analysis,
        attachmentName: attachment?.fileName,
        attachmentMimeType: attachment?.mimeType,
      });

      setSubmittedRecord({ issue: created, analysis });
      setTitle('');
      setDescription('');
      setAttachment(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit issue report.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Corner-Marked Technical Intake Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="blueprint-panel relative p-6 sm:p-8 space-y-5 lg:col-span-7 bg-[#F7F7F5]"
      >
        <CornerMarkers />

        <div className="space-y-2 border-b border-[#3A3A38]/20 pb-4">
          <StatusBadge label="INTAKE FORM // FIRESTORE + TRIAGE" tone="mint" />
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#1A3C2B] pt-1">
            Smart Campus Issue Intake
          </h2>
          <p className="text-xs text-[#4A4A46] leading-relaxed">
            Submitted reports are persisted to Firestore and analyzed by Gemini AI (with deterministic rule fallback) for categorization, priority scoring, department routing, and duplicate checks.
          </p>
        </div>

        <div>
          <label
            htmlFor="issue-title"
            className="block font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#161816] mb-1.5"
          >
            Issue Title <span className="text-[#8B1E1E]">*</span>
          </label>
          <input
            ref={titleInputRef}
            id="issue-title"
            type="text"
            required
            aria-required="true"
            maxLength={FIELD_LIMITS.titleMax}
            value={title}
            aria-invalid={fieldErrorKey === 'title'}
            aria-describedby={
              fieldErrorKey === 'title' ? 'issue-title-hint report-form-error' : 'issue-title-hint'
            }
            onChange={(e) => {
              setTitle(e.target.value);
              if (fieldErrorKey === 'title') {
                setFieldErrorKey(null);
                setError(null);
              }
            }}
            placeholder="e.g., Flickering overhead lights and tripped outlet in Lecture Hall 202"
            className="w-full bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3.5 py-2.5 text-sm text-[#161816]"
          />
          <p id="issue-title-hint" className="mt-1 text-[10px] text-[#4A4A46] font-mono-data">
            {title.length}/{FIELD_LIMITS.titleMax} characters
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="issue-location"
              className="block font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#161816] mb-1.5"
            >
              Campus Building / Location <span className="text-[#8B1E1E]">*</span>
            </label>
            <input
              ref={locationInputRef}
              id="issue-location"
              type="text"
              list="campus-buildings-list"
              required
              aria-required="true"
              maxLength={FIELD_LIMITS.locationMax}
              value={location}
              aria-invalid={fieldErrorKey === 'location'}
              aria-describedby={fieldErrorKey === 'location' ? 'report-form-error' : undefined}
              onChange={(e) => {
                setLocation(e.target.value);
                if (fieldErrorKey === 'location') {
                  setFieldErrorKey(null);
                  setError(null);
                }
              }}
              placeholder="Select or type building & room"
              className="w-full bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3.5 py-2.5 text-sm text-[#161816]"
            />
            <datalist id="campus-buildings-list">
              {CAMPUS_BUILDINGS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </datalist>
          </div>

          <div>
            <label
              htmlFor="issue-category"
              className="block font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#161816] mb-1.5"
            >
              Issue Category <span className="text-[#8B1E1E]">*</span>
            </label>
            <select
              id="issue-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as IssueCategory)}
              className="w-full bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3.5 py-2.5 text-sm text-[#161816]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="issue-urgency"
              className="block font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#161816] mb-1.5"
            >
              Urgency Level <span className="text-[#8B1E1E]">*</span>
            </label>
            <select
              id="issue-urgency"
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
              className="w-full bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3.5 py-2.5 text-sm text-[#161816]"
            >
              {URGENCY_LEVELS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="issue-scope"
              className="block font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#161816] mb-1.5"
            >
              Affected Operational Scope
            </label>
            <select
              id="issue-scope"
              value={affectedScope}
              onChange={(e) => setAffectedScope(e.target.value as AffectedScope)}
              className="w-full bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3.5 py-2.5 text-sm text-[#161816]"
            >
              {AFFECTED_SCOPES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="issue-description"
            className="block font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#161816] mb-1.5"
          >
            Detailed Description <span className="text-[#8B1E1E]">*</span>
          </label>
          <textarea
            ref={descriptionInputRef}
            id="issue-description"
            rows={4}
            required
            aria-required="true"
            maxLength={FIELD_LIMITS.descriptionMax}
            value={description}
            aria-invalid={fieldErrorKey === 'description'}
            aria-describedby={
              fieldErrorKey === 'description'
                ? 'issue-description-hint report-form-error'
                : 'issue-description-hint'
            }
            onChange={(e) => {
              setDescription(e.target.value);
              if (fieldErrorKey === 'description') {
                setFieldErrorKey(null);
                setError(null);
              }
            }}
            placeholder="Describe exact symptoms, room/floor details, safety observations, and impact on classes or operations..."
            className="w-full bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3.5 py-2.5 text-sm text-[#161816]"
          />
          <p id="issue-description-hint" className="mt-1 text-[10px] text-[#4A4A46] font-mono-data">
            {description.length}/{FIELD_LIMITS.descriptionMax} characters (min {FIELD_LIMITS.descriptionMin})
          </p>
        </div>

        <div>
          <span
            id="issue-attachment-label"
            className="block font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#161816] mb-1.5"
          >
            Optional Supporting Image (JPEG, PNG, WebP · max 2 MB)
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="issue-attachment"
              aria-labelledby="issue-attachment-label"
              className="blueprint-btn inline-flex items-center gap-2 px-3.5 py-2 font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#1A3C2B]" aria-hidden="true" />
              <span>{attachment ? 'Replace Image' : 'Attach Photo'}</span>
              <input
                id="issue-attachment"
                type="file"
                accept={ALLOWED_IMAGE_MIME_TYPES.join(',')}
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            {attachment && (
              <div className="flex items-center gap-2 text-xs text-[#4A4A46]">
                <span className="font-mono-data truncate max-w-[200px]">
                  {attachment.fileName}
                </span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  aria-label="Remove attached image"
                  className="font-mono-data text-[10px] uppercase tracking-[0.08em] text-[#8B1E1E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            )}
          </div>
          {attachment && (
            <div className="mt-3">
              <img
                src={attachment.previewUrl}
                alt={`Attachment preview: ${attachment.fileName}`}
                className="h-28 w-auto rounded-[2px] border border-[#3A3A38]/25 object-cover mix-blend-luminosity opacity-90 hover:mix-blend-normal hover:opacity-100 transition-all duration-200"
              />
            </div>
          )}
        </div>

        {error && (
          <div
            id="report-form-error"
            role="alert"
            className="flex items-center gap-2 font-mono-data text-xs text-[#8B1E1E] bg-[#FF8C69]/20 border border-[#8B1E1E]/40 rounded-[2px] px-4 py-3"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#3A3A38]/20">
          <button
            type="submit"
            disabled={submitting}
            className="blueprint-btn-primary inline-flex items-center gap-2 px-5 py-2.5 font-mono-data text-[11px] uppercase tracking-[0.1em] font-semibold cursor-pointer disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{submitting ? 'Analyzing & Saving...' : 'Submit & Run Intelligent Triage'}</span>
          </button>
        </div>
      </form>

      {/* Right Column: Live Triage Result or Transparent Scoring Explanation */}
      <aside
        className="space-y-5 lg:col-span-5"
        aria-label="Triage analysis details"
        aria-live="polite"
      >
        <TriageResultPanel submittedRecord={submittedRecord} onNavigate={onNavigate} />
      </aside>
    </div>
  );
}
