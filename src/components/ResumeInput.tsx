import { Check, FileUp, RefreshCw, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { readPdfText } from "../lib/pdfText";
import { prepareResume, savedDate, type SavedResume } from "../lib/resume";
import { resumeLines } from "../lib/resumeMatch";
import { MascotSays } from "./Mascot";

type Status = { kind: "idle" } | { kind: "busy"; message: string } | { kind: "error"; message: string };

/**
 * Adding a resume (upload a PDF or paste the text), used in profile setup and on the Profile tab.
 * The AI model reads it in the browser; its lines and their fingerprints are saved to the student's
 * account, where shortlisted clubs are rated against it. Once saved, it can be replaced or removed.
 */
export function ResumeInput({ resume, onSave, onRemove }: {
  resume: SavedResume | null;
  onSave: (resume: SavedResume) => void;
  onRemove: () => void;
}) {
  const [text, setText] = useState("");
  const [replacing, setReplacing] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [justSaved, setJustSaved] = useState(false);
  const textId = useId();
  const busy = status.kind === "busy";
  const lineCount = resumeLines(text).length;

  async function readPdf(file: File) {
    setStatus({ kind: "busy", message: "Reading your PDF…" });
    try {
      const pdfText = await readPdfText(file);
      if (resumeLines(pdfText).length === 0) {
        setStatus({ kind: "error", message: "No text found in that PDF. If it's a scanned image, paste the text instead." });
        return;
      }
      setText(pdfText);
      await save(pdfText);
    } catch {
      setStatus({ kind: "error", message: "Couldn't read that file. Make sure it's a PDF, or paste the text instead." });
    }
  }

  async function save(resumeText: string) {
    setStatus({ kind: "busy", message: "Loading the AI model…" });
    try {
      const prepared = await prepareResume(resumeText, (percent) =>
        setStatus({ kind: "busy", message: `Downloading the AI model (first time only)… ${percent}%` }));
      if (!prepared) {
        setStatus({ kind: "error", message: "That doesn't have any lines about your experience yet. Add a few, like \"Built a website for…\"." });
        return;
      }
      onSave(prepared);
      setText("");
      setReplacing(false);
      setJustSaved(true);
      setStatus({ kind: "idle" });
    } catch {
      setStatus({ kind: "error", message: "The AI model couldn't download. Check your internet connection and try again." });
    }
  }

  if (resume && !replacing) {
    return (
      <div className="resume-saved">
        <p className={justSaved ? "resume-saved-message" : "resume-saved-summary"} role="status">
          <Check size={16} aria-hidden="true" />{" "}
          {justSaved ? "Resume saved! " : "Resume saved "}
          {justSaved ? `${resume.lines.length} lines will be used to rate your shortlist.` : `on ${savedDate(resume.savedAt)} (${resume.lines.length} lines).`}
        </p>
        <div className="discussion-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => {
            setJustSaved(false);
            setReplacing(true);
          }}>
            <RefreshCw size={14} /> Replace
          </button>
          <button type="button" className="btn btn-secondary btn-sm btn-danger" onClick={() => {
            if (window.confirm("Remove your resume? Shortlisted clubs will no longer be rated against it.")) {
              setJustSaved(false);
              onRemove();
            }
          }}>
            <Trash2 size={14} /> Remove
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="resume-input">
      <label className={`btn btn-secondary resume-upload ${busy ? "btn-disabled" : ""}`}>
        <FileUp size={15} /> Upload PDF
        <input type="file" accept="application/pdf,.pdf" disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void readPdf(file);
          }} />
      </label>
      <label className="resume-text-label" htmlFor={textId}>…or paste your resume text</label>
      <textarea id={textId} className="resume-text" rows={6} value={text} disabled={busy}
        placeholder="e.g. Built a Python web scraper for course data; Treasurer of my high school robotics team…"
        onChange={(event) => setText(event.target.value)} />
      <div className="resume-actions">
        <button type="button" className="btn btn-primary" disabled={busy || lineCount === 0} onClick={() => void save(text)}>
          Save resume
        </button>
        {replacing && (
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setReplacing(false)}>Cancel</button>
        )}
      </div>
      <p className="form-hint">
        The AI reads your resume in your browser. Its lines are saved to your account (only you can see them)
        to rate how each shortlisted club builds on your experience.
      </p>
      {status.kind === "error" && <p className="resume-error" role="alert">{status.message}</p>}
      {status.kind === "busy" && (
        <div className="scout-working" role="status">
          <MascotSays size={64} mood="thinking">{status.message}</MascotSays>
        </div>
      )}
    </div>
  );
}
