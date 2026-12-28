import { RotateCcw, Send, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { findRso } from "../data/rsos";
import type { Match } from "../lib/matching";
import { askScout, findCandidates } from "../lib/scoutChat";
import { MAX_MESSAGE_LENGTH, type ChatMessage } from "../lib/scoutChatTypes";
import { Mascot } from "./Mascot";
import { MatchResults } from "./MatchResults";

/** A message on screen. Scout's can come with club cards. */
interface ChatEntry extends ChatMessage {
  matches?: Match[];
}

type ChatStatus =
  | { kind: "idle" }
  | { kind: "working"; downloadPercent: number | null }
  | { kind: "error"; message: string };

const STARTERS = [
  "I like coding and want something chill, about 2 hours a week",
  "Beginner-friendly clubs for meeting new people",
  "Is Women in Computer Science beginner friendly?",
];

interface ScoutChatProps {
  /** Whether the chat panel is open. App holds this so other pages (Home) can open it too. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** False until the club list has loaded; Scout needs it to show clubs. */
  catalogReady: boolean;
  isShortlisted: (rsoId: string) => boolean;
  onShortlist: (rsoId: string) => void;
  onViewShortlist: () => void;
  onShowOnMap: (rsoId: string) => void;
}

/**
 * Scout as a chat bubble in the corner of every page. The student says what they're after, and
 * Scout answers with up to 3 clubs as cards they can open or shortlist (see api/scout-chat.ts).
 */
export function ScoutChat({ open, onOpenChange, catalogReady, ...actions }: ScoutChatProps) {
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<ChatStatus>({ kind: "idle" });
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const working = status.kind === "working";

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Keep the newest message in view.
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [entries, status]);

  function close() {
    onOpenChange(false);
    toggleRef.current?.focus();
  }

  /** Asks Scout about the conversation so far, which ends with the student's message. */
  async function ask(conversation: ChatEntry[]) {
    setStatus({ kind: "working", downloadPercent: null });
    const messages = conversation.map(({ role, text }) => ({ role, text }));
    try {
      const candidates = await findCandidates(messages, (percent) =>
        setStatus({ kind: "working", downloadPercent: percent }),
      );
      const { reply, picks } = await askScout(messages, candidates);
      const matches = picks.flatMap((pick) => {
        const rso = findRso(pick.id);
        return rso ? [{ rso, score: 0, reason: pick.reason }] : [];
      });
      setEntries([...conversation, { role: "scout", text: reply, matches }]);
      setStatus({ kind: "idle" });
    } catch (error) {
      setStatus({ kind: "error", message: (error as Error).message });
    }
  }

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || working || !catalogReady) return;
    const conversation = [...entries, { role: "student" as const, text: trimmed }];
    setEntries(conversation);
    setDraft("");
    void ask(conversation);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    send(draft);
  }

  function startOver() {
    setEntries([]);
    setStatus({ kind: "idle" });
    inputRef.current?.focus();
  }

  return (
    <div className="scout-chat">
      {open && (
        <section
          className="scout-chat-panel"
          role="dialog"
          aria-label="Chat with Scout"
          onKeyDown={(event) => event.key === "Escape" && close()}
        >
          <header className="scout-chat-header">
            <Mascot size={36} mood={working ? "thinking" : "happy"} />
            <div className="scout-chat-title">
              <h2>Ask Scout</h2>
              <span>Tell me what you're looking for in a club</span>
            </div>
            {entries.length > 0 && (
              <button type="button" className="scout-chat-icon" onClick={startOver} aria-label="Start a new chat"
                title="Start a new chat" disabled={working}>
                <RotateCcw size={17} />
              </button>
            )}
            <button type="button" className="scout-chat-icon" onClick={close} aria-label="Close chat" title="Close chat">
              <X size={18} />
            </button>
          </header>

          <div className="scout-chat-messages" aria-live="polite">
            <p className="scout-chat-bubble scout-chat-from-scout">
              Hi! I'm Scout. Tell me what you're into, how much time you have, or ask about a club, and I'll
              find clubs that fit.
            </p>
            {entries.length === 0 && (
              <div className="scout-chat-starters">
                <span>Try:</span>
                {STARTERS.map((starter) => (
                  <button key={starter} type="button" className="chip" onClick={() => send(starter)}
                    disabled={working || !catalogReady}>
                    {starter}
                  </button>
                ))}
              </div>
            )}
            {entries.map((entry, index) => (
              <div key={index} className="scout-chat-entry">
                <p className={`scout-chat-bubble scout-chat-from-${entry.role}`}>{entry.text}</p>
                {entry.matches && entry.matches.length > 0 && (
                  <MatchResults matches={entry.matches} featured {...actions} />
                )}
              </div>
            ))}
            {working && (
              <p className="scout-chat-bubble scout-chat-from-scout scout-chat-thinking" role="status">
                {status.downloadPercent !== null && status.downloadPercent < 100
                  ? `Getting ready (first time only)… ${Math.round(status.downloadPercent)}%`
                  : "Scout is thinking…"}
              </p>
            )}
            {status.kind === "error" && (
              <div className="scout-chat-error" role="alert">
                <p>{status.message}</p>
                <button type="button" className="btn btn-secondary" onClick={() => void ask(entries)}>
                  <RotateCcw size={15} /> Try again
                </button>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form className="scout-chat-form" onSubmit={onSubmit}>
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  send(draft);
                }
              }}
              rows={2}
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder={catalogReady ? "e.g. I like music and have Tuesday nights free" : "Loading clubs…"}
              aria-label="Message to Scout"
              disabled={!catalogReady}
            />
            <button type="submit" className="btn btn-primary scout-chat-send" aria-label="Send"
              disabled={working || !catalogReady || !draft.trim() || status.kind === "error"}>
              <Send size={17} />
            </button>
          </form>
        </section>
      )}

      <button
        ref={toggleRef}
        type="button"
        className={`scout-chat-toggle${open ? "" : " scout-chat-toggle-labelled"}`}
        onClick={() => (open ? close() : onOpenChange(true))}
        aria-expanded={open}
        aria-label={open ? "Close chat with Scout" : "Ask Scout"}
        title={open ? "Close chat" : "Ask Scout for club ideas"}
      >
        {open ? <X size={24} /> : <><Mascot size={40} /><span className="scout-chat-toggle-label">Ask Scout</span></>}
      </button>
    </div>
  );
}
