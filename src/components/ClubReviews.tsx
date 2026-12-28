import { Pencil, Star, ThumbsUp, Trash2 } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import {
  ASPECTS,
  EMPTY_REVIEW,
  REVIEW_MAX_LENGTH,
  WORKLOAD_LABELS,
  averageRating,
  postedDate,
  ratingDistribution,
  reviewProblem,
  type AspectKey,
  type Review,
  type ReviewInput,
} from "../lib/clubDiscussion";
import { MascotSays } from "./Mascot";
import { ReportButton, type ReportFn } from "./Moderation";

export interface ReviewActions {
  busy: boolean;
  /** Each returns whether it worked, so the form knows whether to close. */
  /** `reviewId` is set when changing the student's existing review. */
  onSave: (review: ReviewInput, reviewId?: string) => Promise<boolean>;
  onDelete: (review: Review) => void;
  onHelpful: (review: Review) => void;
  /** Runs `start` once the student has agreed to the community guidelines. */
  beforePost: (start: () => void) => void;
  onReport: (review: Review, ...report: Parameters<ReportFn>) => Promise<boolean>;
}

/** Five stars, filled up to `rating`. */
export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span className="stars" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} aria-hidden="true" className={n <= rating ? "star-on" : "star-off"} />
      ))}
    </span>
  );
}

/**
 * The club's reviews: the average and how the stars are spread, a "Write a review" button that
 * opens the form, and a card for each review with its aspects and a Helpful vote.
 */
export function ClubReviews({ reviews, clubName, busy, onSave, onDelete, onHelpful, beforePost, onReport }: ReviewActions & {
  reviews: Review[];
  clubName: string;
}) {
  // "new" while writing a first review, "edit" while changing yours, null otherwise.
  const [form, setForm] = useState<"new" | "edit" | null>(null);
  const mine = reviews.find((review) => review.mine);
  const others = reviews.filter((review) => !review.mine);

  async function save(review: ReviewInput) {
    if (await onSave(review, form === "edit" ? mine?.id : undefined)) setForm(null);
  }

  return (
    <div className="discussion-block">
      {reviews.length > 0 && <RatingSummary reviews={reviews} />}

      {form ? (
        <ReviewForm initial={form === "edit" ? mine : undefined} clubName={clubName} busy={busy}
          onSubmit={save} onCancel={() => setForm(null)} />
      ) : (
        !mine && (
          <button type="button" className="btn btn-primary review-write" onClick={() => beforePost(() => setForm("new"))}>
            <Pencil size={15} /> Write a review
          </button>
        )
      )}

      {reviews.length === 0 && !form && (
        <MascotSays size={64} mood="thinking">
          No reviews yet! Been to {clubName}? Be the first to tell other students what it's like.
        </MascotSays>
      )}

      {reviews.length > 0 && (
        <ul className="discussion-list">
          {mine && form !== "edit" && (
            <ReviewCard review={mine} busy={busy} onHelpful={onHelpful} onReport={onReport}
              onEdit={() => setForm("edit")} onDelete={() => onDelete(mine)} />
          )}
          {others.map((review) => (
            <ReviewCard key={review.id} review={review} busy={busy} onHelpful={onHelpful} onReport={onReport} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** The big average, the number of reviews, and a bar for each star count. */
function RatingSummary({ reviews }: { reviews: Review[] }) {
  const average = averageRating(reviews)!;
  return (
    <div className="rating-summary">
      <div className="rating-overall">
        <span className="rating-number">{average}</span>
        <Stars rating={Math.round(Number(average))} size={18} />
        <span className="rating-count">{reviews.length} {reviews.length === 1 ? "review" : "reviews"}</span>
      </div>
      <ul className="rating-bars" aria-label="How students rated it">
        {ratingDistribution(reviews).map(({ stars, count }) => (
          <li key={stars} aria-label={`${stars} stars: ${count} ${count === 1 ? "review" : "reviews"}`}>
            <span aria-hidden="true">{stars}★</span>
            <span className="rating-bar" aria-hidden="true">
              <span style={{ width: `${(count / reviews.length) * 100}%` }} />
            </span>
            <span aria-hidden="true">{count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReviewCard({ review, busy, onHelpful, onReport, onEdit, onDelete }: {
  review: Review;
  busy: boolean;
  onHelpful: (review: Review) => void;
  onReport: ReviewActions["onReport"];
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const aspects = ASPECTS.filter(({ key }) => review[key] !== null);
  return (
    <li className={`discussion-item review-card${review.mine ? " review-mine" : ""}`}>
      <div className="review-top">
        <span className="review-author">{review.author ?? "Anonymous student"}</span>
        {review.mine && <span className="discussion-you">Your review</span>}
      </div>
      <div className="discussion-meta">
        <Stars rating={review.rating} />
        <span>{postedDate(review.createdAt)}{review.updatedAt > review.createdAt && " (edited)"}</span>
      </div>
      <p className="discussion-text">{review.text}</p>
      {(aspects.length > 0 || review.workload !== null) && (
        <ul className="review-aspects">
          {aspects.map(({ key, label }) => (
            <li key={key}>
              {label} <Stars rating={review[key]!} size={12} />
            </li>
          ))}
          {review.workload !== null && <li>Workload: <strong>{WORKLOAD_LABELS[review.workload - 1]}</strong></li>}
        </ul>
      )}
      <div className="discussion-actions review-card-actions">
        {review.mine ? (
          <>
            <span className="review-helpful-count">
              {review.helpful} {review.helpful === 1 ? "student" : "students"} found this helpful
            </span>
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={onEdit}>
              <Pencil size={14} /> Edit
            </button>
            <button type="button" className="btn btn-secondary btn-sm btn-danger" disabled={busy} onClick={onDelete}>
              <Trash2 size={14} /> Delete
            </button>
          </>
        ) : (
          <button type="button" className={`btn btn-secondary btn-sm review-helpful${review.voted ? " review-helpful-on" : ""}`}
            aria-pressed={review.voted} disabled={busy} onClick={() => onHelpful(review)}>
            <ThumbsUp size={14} /> Helpful ({review.helpful})
          </button>
        )}
        {!review.mine && (
          <span className="review-helpful-count">{review.voted ? "You found this helpful" : "Was this review helpful?"}</span>
        )}
        {!review.mine && (
          <ReportButton what="review" reported={review.reported} busy={busy}
            onReport={(reason, details) => onReport(review, reason, details)} />
        )}
      </div>
    </li>
  );
}

/** What each star count means, shown beside the stars as they're picked. */
const RATING_WORDS = ["Poor", "Fair", "Good", "Great", "Excellent"];

/** A row of five star buttons with the word for the chosen (or hovered) rating beside it. */
function StarPicker({ label, value, size, hint, onChange }: {
  label: string;
  value: number | null;
  size: number;
  hint: string;
  onChange: (value: number) => void;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const shown = hovered ?? value;
  return (
    <div className="star-picker-row">
      <div className="star-picker" role="radiogroup" aria-label={label} onMouseLeave={() => setHovered(null)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n}
            aria-label={`${n} ${n === 1 ? "star" : "stars"}: ${RATING_WORDS[n - 1]}`}
            className={shown !== null && n <= shown ? "star-on" : "star-off"}
            onMouseEnter={() => setHovered(n)} onClick={() => onChange(n)}>
            <Star size={size} aria-hidden="true" />
          </button>
        ))}
      </div>
      <span className={`star-word${shown === null ? " star-word-hint" : ""}`} aria-hidden="true">
        {shown === null ? hint : RATING_WORDS[shown - 1]}
      </span>
    </div>
  );
}

function ReviewForm({ initial, clubName, busy, onSubmit, onCancel }: {
  initial?: Review;
  clubName: string;
  busy: boolean;
  onSubmit: (review: ReviewInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [review, setReview] = useState<ReviewInput>(() => {
    if (!initial) return EMPTY_REVIEW;
    const { rating, text, social, learning, inclusivity, workload, showName } = initial;
    return { rating, text, social, learning, inclusivity, workload, showName };
  });
  const [problem, setProblem] = useState<string | null>(null);
  const textId = useId();
  const anonymousId = useId();
  const update = (change: Partial<ReviewInput>) => setReview((current) => ({ ...current, ...change }));
  const setAspect = (key: AspectKey, value: number | null) => setReview((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = reviewProblem(review);
    setProblem(found);
    if (!found) await onSubmit(review);
  }

  return (
    <form className="discussion-form review-form" onSubmit={submit} noValidate
      aria-label={initial ? "Edit your review" : `Review ${clubName}`}>
      <div className="review-form-overall">
        <span className="discussion-label">Overall rating</span>
        <StarPicker label="Overall rating" value={review.rating || null} size={30} hint="Tap a star"
          onChange={(rating) => update({ rating })} />
      </div>

      <label htmlFor={textId} className="discussion-label">Your review</label>
      <textarea id={textId} value={review.text} maxLength={REVIEW_MAX_LENGTH} rows={4}
        placeholder={`What's ${clubName} like? The people, what you learned, how much time it takes…`}
        onChange={(event) => update({ text: event.target.value })} />

      <fieldset className="review-aspect-fields">
        <legend>Rate specific parts <span className="review-optional">optional</span></legend>
        {ASPECTS.map(({ key, label }) => (
          <div key={key} className="review-form-row">
            <span className="review-aspect-label">{label}</span>
            <StarPicker label={label} value={review[key]} size={20} hint="Skip"
              onChange={(value) => setAspect(key, value)} />
            {review[key] !== null && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAspect(key, null)}
                aria-label={`Clear ${label.toLowerCase()} rating`}>
                Clear
              </button>
            )}
          </div>
        ))}
        <div className="review-form-row">
          <span className="review-aspect-label" id={`${textId}-workload`}>Workload</span>
          <div className="workload-picker" role="radiogroup" aria-labelledby={`${textId}-workload`}>
            {WORKLOAD_LABELS.map((label, index) => (
              <button key={label} type="button" role="radio" aria-checked={review.workload === index + 1}
                className={review.workload === index + 1 ? "workload-on" : ""}
                onClick={() => update({ workload: review.workload === index + 1 ? null : index + 1 })}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </fieldset>

      <label htmlFor={anonymousId} className="review-anonymous-toggle">
        <input id={anonymousId} type="checkbox" checked={!review.showName}
          onChange={(event) => update({ showName: !event.target.checked })} />
        Post anonymously
      </label>
      <p className="discussion-anonymous">
        {review.showName
          ? "Shows your first name and year from your Profile."
          : "Shows as \"Anonymous student\". Nobody can see it was you."}
      </p>

      {problem && <p className="discussion-problem" role="alert">{problem}</p>}
      <div className="discussion-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : initial ? "Save changes" : "Post review"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
