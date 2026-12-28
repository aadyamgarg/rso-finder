import type { SupabaseClient } from "@supabase/supabase-js";

/** Reviews and Q&A are anonymous: `mine` is the only hint of who wrote something. */
export interface Review extends ReviewInput {
  id: string;
  /** Whether the viewer has reported it. */
  reported: boolean;
  /** "Jordan · Sophomore" when posted with a name, or null for "Anonymous student". */
  author: string | null;
  /** How many other students marked it helpful, and whether the viewer did. */
  helpful: number;
  voted: boolean;
  createdAt: string;
  updatedAt: string;
  mine: boolean;
}

/** The star aspects, each 1–5 or null when the writer skipped it. */
export const ASPECTS = [
  { key: "social", label: "Social environment" },
  { key: "learning", label: "Learning opportunities" },
  { key: "inclusivity", label: "Inclusivity" },
] as const;
export type AspectKey = (typeof ASPECTS)[number]["key"];

/** Workload is a scale, not a score: 1 is light and 5 heavy, so a demanding club doesn't look bad. */
export const WORKLOAD_LABELS = ["Very light", "Light", "Moderate", "Heavy", "Very heavy"] as const;

/** What a student fills in. Only the stars and the written review are required. */
export interface ReviewInput {
  rating: number;
  text: string;
  social: number | null;
  learning: number | null;
  inclusivity: number | null;
  workload: number | null;
  /** Post as "First name · Year" instead of "Anonymous student". */
  showName: boolean;
}

export const EMPTY_REVIEW: ReviewInput = {
  rating: 0, text: "", social: null, learning: null, inclusivity: null, workload: null, showName: false,
};

/** What questions and answers share: who wrote it (if they chose to say) and when. */
interface Post {
  id: string;
  /** Whether the viewer has reported it. */
  reported: boolean;
  /** "Jordan · Sophomore" when posted with a name, or null for "Anonymous student". */
  author: string | null;
  showName: boolean;
  createdAt: string;
  updatedAt: string;
  mine: boolean;
}

export interface Answer extends Post {
  answer: string;
  helpful: number;
  voted: boolean;
}

export interface Question extends Post {
  question: string;
  answers: Answer[];
}

/** The answers' Helpful votes added up, shown on the question in the list. */
export function questionHelpful(question: Pick<Question, "answers">): number {
  return question.answers.reduce((sum, answer) => sum + answer.helpful, 0);
}

/** Most helpful answers first; ties keep the oldest first, so the conversation reads in order. */
export function sortAnswers(answers: Answer[]): Answer[] {
  return [...answers].sort((a, b) => b.helpful - a.helpful || a.createdAt.localeCompare(b.createdAt));
}

/** Everything a club's pop-up shows. `rsoId` is the club's database id, needed to post. */
export interface Discussion {
  rsoId: string;
  /** Whether the viewer agreed to the community guidelines, which posting needs. */
  agreedGuidelines: boolean;
  reviews: Review[];
  questions: Question[];
}

/** The database calls the pop-up makes, so tests can swap in a pretend version. */
export interface DiscussionApi {
  /** null when the club isn't in the database. */
  load(clubSlug: string): Promise<Discussion | null>;
  /** Adds a review, or changes the student's existing one (`reviewId`). */
  saveReview(rsoId: string, review: ReviewInput, reviewId?: string): Promise<void>;
  deleteReview(reviewId: string): Promise<void>;
  /** Marks someone else's review helpful (true) or takes the vote back (false). */
  setHelpful(reviewId: string, helpful: boolean): Promise<void>;
  ask(rsoId: string, question: string, showName: boolean): Promise<void>;
  editQuestion(questionId: string, question: string, showName: boolean): Promise<void>;
  deleteQuestion(questionId: string): Promise<void>;
  answer(questionId: string, answer: string, showName: boolean): Promise<void>;
  editAnswer(answerId: string, answer: string, showName: boolean): Promise<void>;
  deleteAnswer(answerId: string): Promise<void>;
  /** Marks someone else's answer helpful (true) or takes the vote back (false). */
  setAnswerHelpful(answerId: string, helpful: boolean): Promise<void>;
  agreeToGuidelines(): Promise<void>;
  /** Reports someone else's post for a moderator to review. Once per post per student. */
  report(kind: PostKind, postId: string, reason: ReportReason, details: string): Promise<void>;
}

export type PostKind = "review" | "question" | "answer";

export const REPORT_REASONS = [
  { id: "inappropriate", label: "Inappropriate" },
  { id: "spam", label: "Spam or ads" },
  { id: "misleading", label: "Misleading or false" },
  { id: "abusive", label: "Abusive or harassing" },
  { id: "other", label: "Something else" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["id"];
export const REPORT_DETAILS_MAX_LENGTH = 500;

/** Why a report can't be sent yet, or null. "Something else" needs a few words. */
export function reportProblem(reason: ReportReason | null, details: string): string | null {
  if (!reason) return "Pick a reason.";
  if (details.trim().length > REPORT_DETAILS_MAX_LENGTH) return `Keep details under ${REPORT_DETAILS_MAX_LENGTH} characters.`;
  if (reason === "other" && !details.trim()) return "Tell us briefly what's wrong.";
  return null;
}

/** Shown before a student's first post, and from the link under reviews and questions. */
export const COMMUNITY_GUIDELINES = [
  "Be kind. Talk about the club and your experience, not about individual people.",
  "Be honest. Share what you actually saw or did, and don't make things up.",
  "Keep it private. No names, contact details, or photos of other students.",
  "No spam, ads, or off-topic links.",
  "Posting anonymously hides your name from other students, but posts that break these guidelines can be reported and hidden.",
];

export const REVIEW_MIN_LENGTH = 10;
export const REVIEW_MAX_LENGTH = 2000;
export const QUESTION_MAX_LENGTH = 1000;
export const ANSWER_MAX_LENGTH = 2000;

const isScore = (value: number | null) => value === null || (Number.isInteger(value) && value >= 1 && value <= 5);

/** Why a review can't be posted yet, or null. */
export function reviewProblem(review: ReviewInput): string | null {
  if (review.rating === 0) return "Pick an overall rating from 1 to 5 stars.";
  const length = review.text.trim().length;
  if (length < REVIEW_MIN_LENGTH) return `Write a few words about your experience (at least ${REVIEW_MIN_LENGTH} characters).`;
  if (length > REVIEW_MAX_LENGTH) return `Keep your review under ${REVIEW_MAX_LENGTH} characters.`;
  const scores = [review.rating, review.social, review.learning, review.inclusivity, review.workload];
  if (!scores.every(isScore)) return "Ratings go from 1 to 5.";
  return null;
}

/** How many reviews gave each star count, as [5 stars, 4, 3, 2, 1]. */
export function ratingDistribution(reviews: Pick<Review, "rating">[]): { stars: number; count: number }[] {
  return [5, 4, 3, 2, 1].map((stars) => ({ stars, count: reviews.filter((review) => review.rating === stars).length }));
}

/** Why a question or answer can't be posted yet, or null. */
export function postProblem(text: string, maxLength: number, what: "question" | "answer"): string | null {
  const trimmed = text.trim();
  if (!trimmed) return `Type your ${what} first.`;
  if (trimmed.length > maxLength) return `Keep your ${what} under ${maxLength} characters.`;
  return null;
}

/** The average rating to one decimal place ("4.3"), or null with no reviews. */
export function averageRating(reviews: Pick<Review, "rating">[]): string | null {
  if (reviews.length === 0) return null;
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  return (total / reviews.length).toFixed(1);
}

/** "Nov 28, 2026": short enough for a list, with the year since reviews outlast a semester. */
export function postedDate(timestamp: string): string {
  return new Date(timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

interface PostRow {
  id: string;
  reported: boolean;
  author: string | null;
  show_name: boolean;
  created_at: string;
  updated_at: string;
  mine: boolean | null;
}

function toPost(row: PostRow): Post {
  return {
    id: row.id,
    reported: row.reported,
    author: row.author,
    showName: row.show_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    mine: row.mine === true,
  };
}

interface DiscussionRow {
  rso_id: string;
  agreed_guidelines: boolean;
  reviews: {
    id: string;
    rating: number;
    text: string;
    social: number | null;
    learning: number | null;
    inclusivity: number | null;
    workload: number | null;
    show_name: boolean;
    author: string | null;
    helpful: number;
    voted: boolean;
    reported: boolean;
    created_at: string;
    updated_at: string;
    mine: boolean | null;
  }[];
  questions: (PostRow & {
    question: string;
    answers: (PostRow & { answer: string; helpful: number; voted: boolean })[];
  })[];
}

function toDiscussion(row: DiscussionRow): Discussion {
  return {
    rsoId: row.rso_id,
    agreedGuidelines: row.agreed_guidelines,
    reviews: row.reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      text: review.text,
      social: review.social,
      learning: review.learning,
      inclusivity: review.inclusivity,
      workload: review.workload,
      showName: review.show_name,
      author: review.author,
      helpful: review.helpful,
      voted: review.voted,
      reported: review.reported,
      createdAt: review.created_at,
      updatedAt: review.updated_at,
      mine: review.mine === true,
    })),
    questions: row.questions.map((question) => ({
      ...toPost(question),
      question: question.question,
      answers: question.answers.map((answer) => ({
        ...toPost(answer),
        answer: answer.answer,
        helpful: answer.helpful,
        voted: answer.voted,
      })),
    })),
  };
}

/** Throws Supabase's error so the pop-up can show it, instead of failing quietly. */
function check(result: { error: { message: string } | null }): void {
  if (result.error) throw new Error(result.error.message);
}

/** The real database. Posting needs the signed-in student's id, which row level security checks. */
export function supabaseDiscussionApi(client: SupabaseClient): DiscussionApi {
  async function studentId(): Promise<string> {
    const { data } = await client.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new Error("Sign in again to post.");
    return id;
  }

  return {
    async load(clubSlug) {
      const { data, error } = await client.rpc("club_discussion", { club_slug: clubSlug });
      if (error) throw new Error(error.message);
      return data ? toDiscussion(data as DiscussionRow) : null;
    },
    async saveReview(rsoId, review, reviewId) {
      // Only these columns can be changed later; the database refuses edits to anything else.
      const fields = {
        rating: review.rating,
        review_text: review.text.trim(),
        social_rating: review.social,
        learning_rating: review.learning,
        inclusivity_rating: review.inclusivity,
        workload: review.workload,
        show_name: review.showName,
      };
      if (reviewId) {
        check(await client.from("reviews").update(fields).eq("id", reviewId));
      } else {
        check(await client.from("reviews").insert({ ...fields, user_id: await studentId(), rso_id: rsoId }));
      }
    },
    async setHelpful(reviewId, helpful) {
      const user_id = await studentId();
      check(helpful
        ? await client.from("review_helpful_votes").insert({ review_id: reviewId, user_id })
        : await client.from("review_helpful_votes").delete().eq("review_id", reviewId).eq("user_id", user_id));
    },
    async deleteReview(reviewId) {
      check(await client.from("reviews").delete().eq("id", reviewId));
    },
    async ask(rsoId, question, showName) {
      const user_id = await studentId();
      check(await client.from("questions").insert({ user_id, rso_id: rsoId, question: question.trim(), show_name: showName }));
    },
    async editQuestion(questionId, question, showName) {
      check(await client.from("questions").update({ question: question.trim(), show_name: showName }).eq("id", questionId));
    },
    async deleteQuestion(questionId) {
      check(await client.from("questions").delete().eq("id", questionId));
    },
    async answer(questionId, answer, showName) {
      const user_id = await studentId();
      check(await client.from("question_answers").insert({
        user_id, question_id: questionId, answer: answer.trim(), show_name: showName,
      }));
    },
    async editAnswer(answerId, answer, showName) {
      check(await client.from("question_answers").update({ answer: answer.trim(), show_name: showName }).eq("id", answerId));
    },
    async agreeToGuidelines() {
      const { error } = await client.from("guideline_agreements").insert({ user_id: await studentId() });
      // Agreeing twice (say, from two tabs) is fine.
      if (error && error.code !== "23505") throw new Error(error.message);
    },
    async report(kind, postId, reason, details) {
      check(await client.rpc("report_post", {
        kind, post_id: postId, report_reason: reason, report_details: details.trim(),
      }));
    },
    async setAnswerHelpful(answerId, helpful) {
      const user_id = await studentId();
      check(helpful
        ? await client.from("answer_helpful_votes").insert({ answer_id: answerId, user_id })
        : await client.from("answer_helpful_votes").delete().eq("answer_id", answerId).eq("user_id", user_id));
    },
    async deleteAnswer(answerId) {
      check(await client.from("question_answers").delete().eq("id", answerId));
    },
  };
}
