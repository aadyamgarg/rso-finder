import { Check, Download, MapPin, Trash2, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { hasMeeting, selectivityMeta, type Rso } from "../data/rsos";
import { downloadIcs } from "../lib/calendar";
import { formatShortDate, formatTime, todayAsDateString } from "../lib/dates";
import {
  availableStatuses,
  isDeadlinePassed,
  statusLabel,
  validateDraft,
  type ApplicationStatus,
  type ShortlistDraft,
  type ShortlistEntry,
} from "../lib/shortlist";
import { quoteLine, type ResumeRating } from "../lib/resume";
import { ClubLinkButtons, ClubLogo, FunFact } from "./ClubProfile";
import { Stars } from "./ClubReviews";
import { RsoFacts, SelectivityBadge } from "./RsoFacts";

const SAVED_MESSAGE_MS = 2500;

/** The pill's text: the saved status plus whichever date matters most right now. */
function statusSummary(entry: ShortlistEntry, today: string): { text: string; className: string } {
  const label = statusLabel(entry.status);
  if (isDeadlinePassed(entry, today)) {
    return { text: `Deadline passed · ${formatShortDate(entry.deadline)}`, className: "status-overdue" };
  }
  if (entry.status === "interested" && entry.deadline) {
    return { text: `${label} · due ${formatShortDate(entry.deadline)}`, className: `status-${entry.status}` };
  }
  if (entry.status === "interview" && entry.interviewDone) {
    return { text: "Interview done", className: `status-${entry.status}` };
  }
  if (entry.status === "interview" && entry.interviewDate) {
    const time = entry.interviewTime ? ` ${formatTime(entry.interviewTime)}` : "";
    return {
      text: `${label} · ${formatShortDate(entry.interviewDate)}${time}`,
      className: `status-${entry.status}`,
    };
  }
  return { text: label, className: `status-${entry.status}` };
}

interface ShortlistCardProps {
  rso: Rso;
  entry: ShortlistEntry;
  /** Edits that haven't saved yet (they save on their own), or undefined if the card matches what is saved. */
  draft: ShortlistDraft | undefined;
  onEdit: (changes: Partial<ShortlistDraft>) => void;
  /** When this club last saved (Date.now()); "Saved" shows briefly after each one. */
  savedAt?: number;
  onDiscard: () => void;
  onRemove: () => void;
  onShowOnMap: () => void;
  /** How well the club builds on the student's resume; "loading" while it's worked out, null without a resume. */
  resumeRating?: ResumeRating | "loading" | null;
}

/** "★★★★☆ Resume value", and the resume line the club connects to. */
function ResumeValue({ rating }: { rating: ResumeRating | "loading" }) {
  if (rating === "loading") return <p className="resume-value resume-value-loading">Rating against your resume…</p>;
  return (
    <div className="resume-value">
      <span className="resume-value-label">
        <Stars rating={rating.stars} /> Resume value
      </span>
      {rating.line && <span className="resume-value-reason">Builds on: "{quoteLine(rating.line)}"</span>}
    </div>
  );
}

export function ShortlistCard({
  rso,
  entry,
  draft,
  onEdit,
  savedAt,
  onDiscard,
  onRemove,
  onShowOnMap,
  resumeRating = null,
}: ShortlistCardProps) {
  // The save whose "Saved" message has already faded.
  const [fadedSave, setFadedSave] = useState<number | undefined>(undefined);
  const values = draft ?? entry;
  const today = todayAsDateString();
  const errors = validateDraft(values, entry, today);
  const hasErrors = Object.keys(errors).length > 0;
  const summary = statusSummary(entry, today);
  const showSaved = draft === undefined && savedAt !== undefined && savedAt !== fadedSave;

  useEffect(() => {
    if (savedAt === undefined) return;
    const timer = setTimeout(() => setFadedSave(savedAt), SAVED_MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [savedAt]);

  const statusId = `status-${rso.id}`;
  const deadlineId = `deadline-${rso.id}`;
  const interviewId = `interview-${rso.id}`;
  const interviewTimeId = `interview-time-${rso.id}`;
  const notesId = `notes-${rso.id}`;

  return (
    <article
      className={`org-card shortlist-card ${hasErrors ? "has-unsaved" : ""}`}
      aria-label={rso.name}
      style={{ borderLeftColor: selectivityMeta(rso).color }}
    >
      <div className="org-card-top">
        <div className="org-title-with-logo">
          <ClubLogo rso={rso} size="small" />
          <div>
            <div className="org-category">{rso.category}</div>
            <h3 className="org-name">{rso.name}</h3>
          </div>
        </div>
        <span className={`status-pill ${summary.className}`}>{summary.text}</span>
      </div>
      {resumeRating && <ResumeValue rating={resumeRating} />}

      <div className="tracker-row">
        <label htmlFor={statusId}>
          Status
          <select
            id={statusId}
            value={values.status}
            onChange={(e) => onEdit({ status: e.target.value as ApplicationStatus })}
          >
            {availableStatuses(rso, values.status).map((status) => (
              <option key={status.id} value={status.id}>
                {status.label}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor={deadlineId}>
          Application deadline
          <input
            id={deadlineId}
            type="date"
            min={today}
            value={values.deadline}
            aria-invalid={errors.deadline !== undefined}
            aria-describedby={errors.deadline ? `${deadlineId}-error` : undefined}
            onChange={(e) => onEdit({ deadline: e.target.value })}
          />
          {errors.deadline && (
            <span id={`${deadlineId}-error`} className="field-error">{errors.deadline}</span>
          )}
        </label>
        {values.status === "interview" && (
          <label htmlFor={interviewId}>
            Interview date
            <input
              id={interviewId}
              type="date"
              min={today}
              value={values.interviewDate}
              aria-invalid={errors.interviewDate !== undefined}
              aria-describedby={errors.interviewDate ? `${interviewId}-error` : undefined}
              onChange={(e) => onEdit({ interviewDate: e.target.value })}
            />
            {errors.interviewDate && (
              <span id={`${interviewId}-error`} className="field-error">{errors.interviewDate}</span>
            )}
          </label>
        )}
        {values.status === "interview" && (
          <label htmlFor={interviewTimeId}>
            Interview time (optional)
            <input
              id={interviewTimeId}
              type="time"
              value={values.interviewTime}
              onChange={(e) => onEdit({ interviewTime: e.target.value })}
            />
          </label>
        )}
      </div>

      {entry.status === "interview" && entry.interviewDone && (
        <p className="next-step" role="note">
          Interview done: set the status to Joined or Rejected when you hear back.
        </p>
      )}

      <label htmlFor={notesId} className="notes-label">
        Notes
        <textarea
          id={notesId}
          className="freetext"
          rows={2}
          maxLength={1000}
          placeholder="e.g. Info session Oct 9, ask about the software subteam"
          value={values.notes}
          onChange={(e) => onEdit({ notes: e.target.value })}
        />
      </label>

      <div className="save-row" role="status">
        {draft && hasErrors && (
          <>
            <span className="unsaved-note">Not saved: fix the date above.</span>
            <button type="button" className="btn btn-ghost" onClick={onDiscard}>
              <Undo2 size={15} /> Undo changes
            </button>
          </>
        )}
        {draft && !hasErrors && <span className="saving-note">Saving…</span>}
        {showSaved && (
          <span className="saved-note">
            <Check size={15} /> Saved
          </span>
        )}
      </div>

      <details className="app-details">
        <summary>How to apply &amp; meeting details</summary>
        <div className="app-details-body">
          <SelectivityBadge rso={rso} />
          <RsoFacts rso={rso} />
        </div>
      </details>

      <FunFact rso={rso} />
      <ClubLinkButtons rso={rso} />

      <div className="org-actions">
        {hasMeeting(rso) && (
          <button type="button" className="btn btn-ghost" onClick={() => downloadIcs(rso)}>
            <Download size={15} /> .ics file
          </button>
        )}
        {rso.location && (
          <button type="button" className="btn btn-ghost" onClick={onShowOnMap}>
            <MapPin size={15} /> Show on map
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost btn-danger"
          onClick={() => {
            if (window.confirm(`Remove ${rso.name} from your shortlist? Its status and notes will be lost.`)) {
              onRemove();
            }
          }}
        >
          <Trash2 size={15} /> Remove
        </button>
      </div>
    </article>
  );
}
