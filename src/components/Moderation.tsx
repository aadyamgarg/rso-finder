import { Flag } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  COMMUNITY_GUIDELINES,
  REPORT_DETAILS_MAX_LENGTH,
  REPORT_REASONS,
  reportProblem,
  type ReportReason,
} from "../lib/clubDiscussion";
import { MascotSays } from "./Mascot";

export type ReportFn = (reason: ReportReason, details: string) => Promise<boolean>;

/**
 * "Report" on someone else's post. Opens a short form with a reason; once sent, the button turns
 * into a "Reported" label, so the same student can't report the same post twice.
 */
export function ReportButton({ what, reported, busy, onReport }: {
  what: "review" | "question" | "answer";
  reported: boolean;
  busy: boolean;
  onReport: ReportFn;
}) {
  const [open, setOpen] = useState(false);
  if (reported) {
    return (
      <span className="report-done">
        <Flag size={13} aria-hidden="true" /> Reported
      </span>
    );
  }
  return (
    <>
      <button type="button" className="btn btn-ghost btn-sm report-button" aria-expanded={open}
        onClick={() => setOpen((current) => !current)}>
        <Flag size={13} aria-hidden="true" /> Report
      </button>
      {open && (
        <ReportForm what={what} busy={busy} onCancel={() => setOpen(false)}
          onSubmit={async (reason, details) => {
            const sent = await onReport(reason, details);
            if (sent) setOpen(false);
            return sent;
          }} />
      )}
    </>
  );
}

function ReportForm({ what, busy, onSubmit, onCancel }: {
  what: string;
  busy: boolean;
  onSubmit: ReportFn;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const detailsId = useId();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = reportProblem(reason, details);
    setProblem(found);
    if (!found && reason) await onSubmit(reason, details);
  }

  return (
    <form className="report-form" onSubmit={submit} noValidate>
      <fieldset>
        <legend>What's wrong with this {what}?</legend>
        {REPORT_REASONS.map(({ id, label }) => (
          <label key={id} className="report-reason">
            <input type="radio" name={`${detailsId}-reason`} value={id} checked={reason === id}
              onChange={() => setReason(id)} />
            {label}
          </label>
        ))}
      </fieldset>
      <label htmlFor={detailsId} className="discussion-label">
        Details {reason === "other" ? "" : <span className="review-optional">optional</span>}
      </label>
      <textarea id={detailsId} rows={2} value={details} maxLength={REPORT_DETAILS_MAX_LENGTH}
        onChange={(event) => setDetails(event.target.value)} placeholder="Anything a moderator should know" />
      <p className="discussion-anonymous">Only moderators see reports, and they never see who sent one.</p>
      {problem && <p className="discussion-problem" role="alert">{problem}</p>}
      <div className="discussion-actions">
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Send report</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

/**
 * Scout's community guidelines. Before a student's first post they agree to them ("agree");
 * afterwards the link under reviews and questions shows them again to read ("read").
 */
export function GuidelinesPanel({ mode, busy, onAgree, onClose }: {
  mode: "agree" | "read";
  busy: boolean;
  onAgree: () => void;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  // It opens above the tabs, which may be scrolled out of view when Ask or Answer is pressed.
  // Braces matter: browsers' smooth scrollIntoView can return a promise, and React would try to
  // call whatever an effect returns as its clean-up when the panel closes, crashing the page.
  useEffect(() => {
    panelRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, []);
  return (
    <div ref={panelRef} className="guidelines" role="region" aria-label="Community guidelines">
      <MascotSays size={56} mood="happy">
        {mode === "agree"
          ? "Before you post: a few guidelines so this stays a helpful place for everyone."
          : "Our community guidelines:"}
      </MascotSays>
      <ol className="guidelines-list">
        {COMMUNITY_GUIDELINES.map((guideline) => (
          <li key={guideline}>{guideline}</li>
        ))}
      </ol>
      <div className="discussion-actions">
        {mode === "agree" ? (
          <>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={onAgree}>
              I agree, let me post
            </button>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Not now</button>
          </>
        ) : (
          <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
        )}
      </div>
    </div>
  );
}
