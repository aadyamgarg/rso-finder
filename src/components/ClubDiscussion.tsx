import { MessageCircleQuestion, Star } from "lucide-react";
import { useEffect, useId, useState } from "react";
import {
  supabaseDiscussionApi,
  type Discussion,
  type DiscussionApi,
  type PostKind,
  type ReportReason,
} from "../lib/clubDiscussion";
import { supabase } from "../lib/supabaseClient";
import { ClubQuestions } from "./ClubQuestions";
import { ClubReviews } from "./ClubReviews";
import { GuidelinesPanel } from "./Moderation";

const databaseApi = supabase ? supabaseDiscussionApi(supabase) : null;

interface Loaded {
  slug: string;
  discussion?: Discussion | null;
  error?: string;
}

/**
 * Reviews and questions for one club, at the bottom of its pop-up, in two tabs. Students post with
 * their name or anonymously, vote reviews and answers helpful, and edit or delete what they wrote.
 */
export function ClubDiscussion({ clubSlug, clubName, api = databaseApi }: {
  clubSlug: string;
  clubName: string;
  api?: DiscussionApi | null;
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; problem: boolean } | null>(null);
  const [tab, setTab] = useState<"reviews" | "questions">("reviews");
  // The guidelines, either to agree to before posting (then `then` opens the form) or just to read.
  const [guidelines, setGuidelines] = useState<{ mode: "agree"; then: () => void } | { mode: "read" } | null>(null);
  const tabsId = useId();

  useEffect(() => {
    if (!api) return;
    let cancelled = false;
    api.load(clubSlug).then(
      (discussion) => !cancelled && setLoaded({ slug: clubSlug, discussion }),
      (error: Error) => !cancelled && setLoaded({ slug: clubSlug, error: error.message }),
    );
    return () => {
      cancelled = true;
    };
  }, [api, clubSlug, version]);

  if (!api) return null;
  // After posting, the old list stays up while the new one loads, so the pop-up doesn't flicker.
  const current = loaded?.slug === clubSlug ? loaded : null;

  /** Runs one post or delete, then reloads. Returns whether it worked, so forms know to clear. */
  async function run(action: () => Promise<void>, done: string): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ text: done, problem: false });
      setVersion((n) => n + 1);
      return true;
    } catch (error) {
      setMessage({ text: `Couldn't save that: ${(error as Error).message} Try again.`, problem: true });
      return false;
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete(what: string, action: () => Promise<void>) {
    if (window.confirm(`Delete your ${what}? This can't be undone.`)) void run(action, `Your ${what} was deleted.`);
  }

  let body;
  if (!current) {
    body = <p className="discussion-empty">Loading reviews and questions…</p>;
  } else if (current.error !== undefined) {
    body = (
      <div className="discussion-problem" role="alert">
        Reviews and questions didn't load. {current.error}{" "}
        <button type="button" className="btn btn-ghost" onClick={() => setVersion((n) => n + 1)}>Try again</button>
      </div>
    );
  } else if (!current.discussion) {
    body = <p className="discussion-empty">Reviews and questions aren't available for this club yet.</p>;
  } else {
    const { rsoId, reviews, questions, agreedGuidelines } = current.discussion;
    const beforePost = (start: () => void) => {
      if (agreedGuidelines) start();
      else setGuidelines({ mode: "agree", then: start });
    };
    const sendReport = (kind: PostKind, postId: string, reason: ReportReason, details: string) =>
      run(() => api.report(kind, postId, reason, details), "Thanks for reporting. A moderator will take a look.");
    const tabs = [
      { key: "reviews", label: "Reviews", count: reviews.length, Icon: Star },
      { key: "questions", label: "Questions", count: questions.length, Icon: MessageCircleQuestion },
    ] as const;
    body = (
      <>
        <div className="discussion-tabs" role="tablist" aria-label={`About ${clubName}`}>
          {tabs.map(({ key, label, count, Icon }) => (
            <button key={key} type="button" role="tab" id={`${tabsId}-${key}`} aria-selected={tab === key}
              aria-controls={`${tabsId}-${key}-panel`} className={tab === key ? "discussion-tab-on" : ""}
              onClick={() => {
                setTab(key);
                setMessage(null);
              }}>
              <Icon size={16} aria-hidden="true" /> {label} <span className="discussion-tab-count">{count}</span>
            </button>
          ))}
        </div>
        <p className={message?.problem ? "discussion-problem" : "discussion-saved"} role="status">
          {message?.text}
        </p>
        {guidelines && (
          <GuidelinesPanel mode={guidelines.mode} busy={busy} onClose={() => setGuidelines(null)}
            onAgree={async () => {
              if (guidelines.mode !== "agree") return;
              if (await run(() => api.agreeToGuidelines(), "Thanks! You're all set to post.")) {
                setGuidelines(null);
                guidelines.then();
              }
            }} />
        )}
        <div role="tabpanel" id={`${tabsId}-${tab}-panel`} aria-labelledby={`${tabsId}-${tab}`}>
          {tab === "reviews" ? (
            <ClubReviews reviews={reviews} clubName={clubName} busy={busy}
              onSave={(review, reviewId) => run(() => api.saveReview(rsoId, review, reviewId),
                reviewId ? "Review updated." : "Review posted.")}
              onDelete={(review) => confirmDelete("review", () => api.deleteReview(review.id))}
              onHelpful={(review) => void run(() => api.setHelpful(review.id, !review.voted),
                review.voted ? "Took back your Helpful vote." : "Marked helpful. Thanks!")}
              beforePost={beforePost}
              onReport={(review, reason, details) => sendReport("review", review.id, reason, details)} />
          ) : (
            <ClubQuestions questions={questions} clubName={clubName} busy={busy}
              onAsk={(text, showName) => run(() => api.ask(rsoId, text, showName), "Question posted.")}
              onEditQuestion={(question, text, showName) =>
                run(() => api.editQuestion(question.id, text, showName), "Question updated.")}
              onDeleteQuestion={(question) => confirmDelete("question", () => api.deleteQuestion(question.id))}
              onAnswer={(question, text, showName) => run(() => api.answer(question.id, text, showName), "Answer posted.")}
              onEditAnswer={(answer, text, showName) =>
                run(() => api.editAnswer(answer.id, text, showName), "Answer updated.")}
              onDeleteAnswer={(answer) => confirmDelete("answer", () => api.deleteAnswer(answer.id))}
              onAnswerHelpful={(answer) => void run(() => api.setAnswerHelpful(answer.id, !answer.voted),
                answer.voted ? "Took back your Helpful vote." : "Marked helpful. Thanks!")}
              beforePost={beforePost} onReport={sendReport} />
          )}
        </div>
        <button type="button" className="btn btn-ghost btn-sm guidelines-link" onClick={() => setGuidelines({ mode: "read" })}>
          Community guidelines
        </button>
      </>
    );
  }

  return (
    <section className="discussion" aria-label={`Reviews and questions about ${clubName}`}>
      {body}
    </section>
  );
}
