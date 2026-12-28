import { EyeOff, Flag, RotateCcw, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { REPORT_REASONS, postedDate } from "../lib/clubDiscussion";
import type { ModerationAction, ModerationApi, ModerationItem } from "../lib/moderation";
import { MascotSays } from "./Mascot";

const REASON_LABELS = Object.fromEntries(REPORT_REASONS.map(({ id, label }) => [id, label]));

const DONE_MESSAGES: Record<ModerationAction, string> = {
  hide: "Hidden. Students won't see it anymore.",
  dismiss: "Reports dismissed. The post stays up.",
  restore: "Restored. Students can see it again.",
};

/**
 * For moderators: every reported review, question, and answer with the reasons students gave,
 * to hide or keep, plus hidden posts that can be restored. Never shows who wrote or reported a post.
 */
export function ModerationPage({ api }: { api: ModerationApi }) {
  const [items, setItems] = useState<ModerationItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.queue().then(
      (queue) => {
        if (cancelled) return;
        setItems(queue);
        setError(null);
      },
      (failure: Error) => !cancelled && setError(failure.message),
    );
    return () => {
      cancelled = true;
    };
  }, [api, version]);

  async function act(item: ModerationItem, action: ModerationAction) {
    setBusy(true);
    setMessage(null);
    try {
      await api.moderate(item.kind, item.id, action);
      setMessage(DONE_MESSAGES[action]);
      setVersion((n) => n + 1);
    } catch (failure) {
      setMessage(`Couldn't do that: ${(failure as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  const open = items?.filter((item) => !item.hidden && item.reports.length > 0) ?? [];
  const hidden = items?.filter((item) => item.hidden) ?? [];

  return (
    <section className="form moderation-page">
      <h2><ShieldCheck size={22} aria-hidden="true" /> Moderation</h2>
      <p className="form-hint">
        Reported reviews, questions, and answers. You see what was posted and why it was reported, but not
        who wrote or reported it.
      </p>
      <p className="discussion-saved" role="status">{message}</p>

      {error ? (
        <div className="discussion-problem" role="alert">
          Reports didn't load: {error}{" "}
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setVersion((n) => n + 1)}>
            Try again
          </button>
        </div>
      ) : items === null ? (
        <p className="discussion-empty">Loading reports…</p>
      ) : (
        <>
          <h3 className="moderation-heading">Needs review ({open.length})</h3>
          {open.length === 0 ? (
            <MascotSays size={64} mood="cheering">All clear! Nothing has been reported.</MascotSays>
          ) : (
            <ul className="discussion-list">
              {open.map((item) => (
                <ModerationCard key={`${item.kind}-${item.id}`} item={item} busy={busy} onAct={act} />
              ))}
            </ul>
          )}
          <h3 className="moderation-heading">Hidden ({hidden.length})</h3>
          {hidden.length === 0 ? (
            <p className="discussion-empty">No hidden posts.</p>
          ) : (
            <ul className="discussion-list">
              {hidden.map((item) => (
                <ModerationCard key={`${item.kind}-${item.id}`} item={item} busy={busy} onAct={act} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function ModerationCard({ item, busy, onAct }: {
  item: ModerationItem;
  busy: boolean;
  onAct: (item: ModerationItem, action: ModerationAction) => void;
}) {
  return (
    <li className="discussion-item moderation-card">
      <div className="discussion-meta">
        <span className="moderation-kind">{item.kind}</span>
        <strong>{item.club}</strong>
        <span>{item.author ?? "Anonymous student"} · {postedDate(item.createdAt)}</span>
      </div>
      {item.context && <p className="moderation-context">Answering: “{item.context}”</p>}
      <p className="discussion-text">{item.text || <em>(no text)</em>}</p>
      {item.reports.length > 0 && (
        <ul className="moderation-reports" aria-label="Reports">
          {item.reports.map((report, index) => (
            <li key={index}>
              <Flag size={13} aria-hidden="true" /> <strong>{REASON_LABELS[report.reason]}</strong>
              {report.details && <> — {report.details}</>} <span className="moderation-date">{postedDate(report.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="discussion-actions review-card-actions">
        {item.hidden ? (
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => onAct(item, "restore")}>
            <RotateCcw size={14} /> Restore
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-secondary btn-sm btn-danger" disabled={busy}
              onClick={() => onAct(item, "hide")}>
              <EyeOff size={14} /> Hide post
            </button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => onAct(item, "dismiss")}>
              Keep it up (dismiss)
            </button>
          </>
        )}
      </div>
    </li>
  );
}
