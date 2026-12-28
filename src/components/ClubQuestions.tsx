import { ArrowLeft, MessageCircle, MessageCirclePlus, Pencil, ThumbsUp, Trash2, UserRound } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import {
  ANSWER_MAX_LENGTH,
  QUESTION_MAX_LENGTH,
  postProblem,
  postedDate,
  questionHelpful,
  sortAnswers,
  type Answer,
  type Question,
} from "../lib/clubDiscussion";
import { MascotSays } from "./Mascot";
import { ReportButton, type ReportFn } from "./Moderation";

type Save = (text: string, showName: boolean) => Promise<boolean>;

export interface QuestionActions {
  busy: boolean;
  onAsk: Save;
  onEditQuestion: (question: Question, text: string, showName: boolean) => Promise<boolean>;
  onDeleteQuestion: (question: Question) => void;
  onAnswer: (question: Question, text: string, showName: boolean) => Promise<boolean>;
  onEditAnswer: (answer: Answer, text: string, showName: boolean) => Promise<boolean>;
  onDeleteAnswer: (answer: Answer) => void;
  onAnswerHelpful: (answer: Answer) => void;
  /** Runs `start` once the student has agreed to the community guidelines. */
  beforePost: (start: () => void) => void;
  onReport: (kind: "question" | "answer", postId: string, ...report: Parameters<ReportFn>) => Promise<boolean>;
}

/**
 * The club's questions: a list to browse and an "Ask a question" button, and each question's own
 * view with its answers. Students choose to post with their name or anonymously.
 */
export function ClubQuestions({ questions, clubName, ...actions }: QuestionActions & {
  questions: Question[];
  clubName: string;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  // A question deleted while open sends the student back to the list.
  const open = questions.find((question) => question.id === openId);

  if (open) {
    return <QuestionThread question={open} onBack={() => setOpenId(null)} {...actions} />;
  }

  return (
    <div className="discussion-block">
      {asking ? (
        <Composer what="question" label={`Your question about ${clubName}`} maxLength={QUESTION_MAX_LENGTH}
          placeholder="e.g. Do you need experience to join? How big are the meetings?" submitLabel="Post question"
          busy={actions.busy} onCancel={() => setAsking(false)}
          onSubmit={async (text, showName) => {
            const posted = await actions.onAsk(text, showName);
            if (posted) setAsking(false);
            return posted;
          }} />
      ) : (
        <button type="button" className="btn btn-primary review-write" onClick={() => actions.beforePost(() => setAsking(true))}>
          <MessageCirclePlus size={16} /> Ask a question
        </button>
      )}

      {questions.length === 0 && !asking ? (
        <MascotSays size={64} mood="thinking">
          No questions yet! Be the first to ask something about {clubName}. Members and other students can answer.
        </MascotSays>
      ) : (
        <ul className="discussion-list">
          {questions.map((question) => (
            <li key={question.id}>
              <button type="button" className="question-card" onClick={() => setOpenId(question.id)}>
                <span className="question-card-text">{question.question}</span>
                <span className="discussion-meta">
                  <AuthorBadge author={question.author} mine={question.mine} />
                  <span>{postedDate(question.createdAt)}</span>
                  <span className="question-card-count">
                    <MessageCircle size={13} aria-hidden="true" />
                    {question.answers.length} {question.answers.length === 1 ? "answer" : "answers"}
                  </span>
                  {questionHelpful(question) > 0 && (
                    <span className="question-card-count">
                      <ThumbsUp size={13} aria-hidden="true" /> {questionHelpful(question)} helpful
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** "Jordan · Sophomore" or "Anonymous student", with a "You" tag on the viewer's own posts. */
function AuthorBadge({ author, mine }: { author: string | null; mine: boolean }) {
  return (
    <span className="author-badge">
      <span className={`author-avatar${author ? "" : " author-avatar-anonymous"}`} aria-hidden="true">
        {author ? author[0].toUpperCase() : <UserRound size={13} />}
      </span>
      <span className="author-name">{author ?? "Anonymous student"}</span>
      {mine && <span className="discussion-you">You</span>}
    </span>
  );
}

function When({ createdAt, updatedAt }: { createdAt: string; updatedAt: string }) {
  return <span>{postedDate(createdAt)}{updatedAt > createdAt && " (edited)"}</span>;
}

function QuestionThread({ question, onBack, busy, onEditQuestion, onDeleteQuestion, onAnswer, onEditAnswer,
  onDeleteAnswer, onAnswerHelpful, beforePost, onReport }: QuestionActions & { question: Question; onBack: () => void }) {
  const [editing, setEditing] = useState(false);
  const [answering, setAnswering] = useState(false);
  const answers = sortAnswers(question.answers);

  return (
    <div className="discussion-block question-thread">
      <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
        <ArrowLeft size={14} /> All questions
      </button>

      {editing ? (
        <Composer what="question" label="Edit your question" maxLength={QUESTION_MAX_LENGTH} submitLabel="Save changes"
          initial={{ text: question.question, showName: question.showName }} busy={busy}
          onCancel={() => setEditing(false)}
          onSubmit={async (text, showName) => {
            const saved = await onEditQuestion(question, text, showName);
            if (saved) setEditing(false);
            return saved;
          }} />
      ) : (
        <article className="question-full">
          <div className="discussion-meta">
            <AuthorBadge author={question.author} mine={question.mine} />
            <When createdAt={question.createdAt} updatedAt={question.updatedAt} />
          </div>
          <h3 className="question-full-text">{question.question}</h3>
          {!question.mine && (
            <div className="discussion-actions">
              <ReportButton what="question" reported={question.reported} busy={busy}
                onReport={(reason, details) => onReport("question", question.id, reason, details)} />
            </div>
          )}
          {question.mine && (
            <div className="discussion-actions">
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setEditing(true)}>
                <Pencil size={14} /> Edit
              </button>
              <button type="button" className="btn btn-secondary btn-sm btn-danger" disabled={busy}
                onClick={() => onDeleteQuestion(question)}>
                <Trash2 size={14} /> Delete
              </button>
            </div>
          )}
        </article>
      )}

      <h4 className="thread-heading">
        {answers.length === 0 ? "No answers yet" : `${answers.length} ${answers.length === 1 ? "answer" : "answers"}`}
      </h4>
      {answers.length === 0 && !answering && (
        <p className="discussion-empty">Know something about this? You could be the first to help.</p>
      )}
      {answers.length > 0 && (
        <ul className="discussion-list">
          {answers.map((answer) => (
            <AnswerItem key={answer.id} answer={answer} busy={busy} onEdit={onEditAnswer}
              onDelete={onDeleteAnswer} onHelpful={onAnswerHelpful}
              onReport={(reason, details) => onReport("answer", answer.id, reason, details)} />
          ))}
        </ul>
      )}

      {answering ? (
        <Composer what="answer" label="Your answer" maxLength={ANSWER_MAX_LENGTH} submitLabel="Post answer"
          placeholder="Share what you know: from being a member, going to an event, or asking around." busy={busy}
          onCancel={() => setAnswering(false)}
          onSubmit={async (text, showName) => {
            const posted = await onAnswer(question, text, showName);
            if (posted) setAnswering(false);
            return posted;
          }} />
      ) : (
        <button type="button" className="btn btn-primary review-write thread-answer" onClick={() => beforePost(() => setAnswering(true))}>
          <MessageCircle size={16} /> Answer this question
        </button>
      )}
    </div>
  );
}

function AnswerItem({ answer, busy, onEdit, onDelete, onHelpful, onReport }: {
  answer: Answer;
  busy: boolean;
  onReport: ReportFn;
  onEdit: QuestionActions["onEditAnswer"];
  onDelete: QuestionActions["onDeleteAnswer"];
  onHelpful: QuestionActions["onAnswerHelpful"];
}) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <li>
        <Composer what="answer" label="Edit your answer" maxLength={ANSWER_MAX_LENGTH} submitLabel="Save changes"
          initial={{ text: answer.answer, showName: answer.showName }} busy={busy} onCancel={() => setEditing(false)}
          onSubmit={async (text, showName) => {
            const saved = await onEdit(answer, text, showName);
            if (saved) setEditing(false);
            return saved;
          }} />
      </li>
    );
  }
  return (
    <li className={`discussion-item${answer.mine ? " review-mine" : ""}`}>
      <div className="discussion-meta">
        <AuthorBadge author={answer.author} mine={answer.mine} />
        <When createdAt={answer.createdAt} updatedAt={answer.updatedAt} />
      </div>
      <p className="discussion-text">{answer.answer}</p>
      <div className="discussion-actions review-card-actions">
        {answer.mine ? (
          <>
            <span className="review-helpful-count">
              {answer.helpful} {answer.helpful === 1 ? "student" : "students"} found this helpful
            </span>
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setEditing(true)}>
              <Pencil size={14} /> Edit
            </button>
            <button type="button" className="btn btn-secondary btn-sm btn-danger" disabled={busy}
              onClick={() => onDelete(answer)}>
              <Trash2 size={14} /> Delete
            </button>
          </>
        ) : (
          <button type="button" className={`btn btn-secondary btn-sm review-helpful${answer.voted ? " review-helpful-on" : ""}`}
            aria-pressed={answer.voted} disabled={busy} onClick={() => onHelpful(answer)}>
            <ThumbsUp size={14} /> Helpful ({answer.helpful})
          </button>
        )}
        {!answer.mine && <ReportButton what="answer" reported={answer.reported} busy={busy} onReport={onReport} />}
      </div>
    </li>
  );
}

/** A text box with the "Post anonymously" choice, for asking, answering, and editing either. */
function Composer({ what, label, placeholder, maxLength, submitLabel, initial, busy, onSubmit, onCancel }: {
  what: "question" | "answer";
  label: string;
  placeholder?: string;
  maxLength: number;
  submitLabel: string;
  initial?: { text: string; showName: boolean };
  busy: boolean;
  onSubmit: Save;
  onCancel: () => void;
}) {
  const [text, setText] = useState(initial?.text ?? "");
  const [showName, setShowName] = useState(initial?.showName ?? false);
  const [problem, setProblem] = useState<string | null>(null);
  const textId = useId();
  const anonymousId = useId();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = postProblem(text, maxLength, what);
    setProblem(found);
    if (!found) await onSubmit(text, showName);
  }

  return (
    <form className="discussion-form review-form" onSubmit={submit} noValidate>
      <label htmlFor={textId} className="discussion-label">{label}</label>
      <textarea id={textId} value={text} maxLength={maxLength} rows={what === "question" ? 3 : 4}
        placeholder={placeholder} onChange={(event) => setText(event.target.value)} />
      <span className="composer-count">{text.trim().length} / {maxLength}</span>
      <label htmlFor={anonymousId} className="review-anonymous-toggle">
        <input id={anonymousId} type="checkbox" checked={!showName} onChange={(event) => setShowName(!event.target.checked)} />
        Post anonymously
      </label>
      <p className="discussion-anonymous">
        {showName ? "Shows your first name and year from your Profile." : "Shows as \"Anonymous student\". Nobody can see it was you."}
      </p>
      {problem && <p className="discussion-problem" role="alert">{problem}</p>}
      <div className="discussion-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
