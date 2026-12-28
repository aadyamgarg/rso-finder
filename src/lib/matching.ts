import type { BackgroundMatch } from "./backgroundMatch";
import { ALL_MAJORS, HOBBIES, UNDECIDED_MAJOR } from "../data/quizOptions";
import {
  COMMITMENT_OPTIONS,
  FOCUS_OPTIONS,
  INTERESTS,
  type Commitment,
  type FocusAnswer,
  type InterestTag,
  type Rso,
  type Selectivity,
} from "../data/rsos";
import { CLUB_KINDS, type ClubKind } from "./clubKinds";

export interface QuizAnswers {
  /** A major from the list, or UNDECIDED_MAJOR. */
  major: string;
  /** Labels from HOBBIES. */
  hobbies: string[];
  /** Anything typed in the hobbies "Other" box. */
  otherHobbies: string;
  interests: InterestTag[];
  commitment: Commitment;
  /** Optional: "mix" or unanswered means no preference. */
  focus?: FocusAnswer;
}

/** A club to show, with why it fits. `kind` is set for quiz results, which come in slots. */
export interface Match {
  rso: Rso;
  score: number;
  reason: string;
  kind?: ClubKind;
}

/** One quiz result as saved in the browser: the club's id rather than the whole club. */
export interface QuizMatch {
  rsoId: string;
  kind: ClubKind;
  reason: string;
}

export interface QuizResults {
  /** One club per slot (career, project, social), in the order the student cares about most. */
  picks: QuizMatch[];
  /** Everything else worth a look, best first. */
  more: QuizMatch[];
}

/** How close one club is in meaning to the student's major and hobbies (from the database). */
export interface ClubSimilarity {
  slug: string;
  kind: ClubKind | null;
  major: number;
  hobby: number;
}

/** How long hobbies typed in "Other" may be; matching only needs a few words. */
export const OTHER_HOBBIES_MAX_LENGTH = 120;
/** Clubs kept in the "more" list. */
export const MORE_MATCHES_MAX = 45;

const INTEREST_BONUS = 0.03;
const MAX_INTEREST_BONUS = 0.06;
const COMMITMENT_BONUS = 0.02;

const COMMITMENT_TO_SELECTIVITY: Record<Commitment, Selectivity> = {
  casual: "open",
  moderate: "moderate",
  serious: "selective",
};

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/** Checks saved quiz answers still have the right shape. Answers from the old quiz (no major) don't. */
export function isQuizAnswers(value: unknown): value is QuizAnswers {
  if (typeof value !== "object" || value === null) return false;
  const answers = value as Record<string, unknown>;
  return (
    typeof answers.major === "string" &&
    (answers.major === UNDECIDED_MAJOR || ALL_MAJORS.includes(answers.major)) &&
    isStringArray(answers.hobbies) &&
    answers.hobbies.every((hobby) => HOBBIES.some(({ label }) => label === hobby)) &&
    typeof answers.otherHobbies === "string" &&
    answers.otherHobbies.length <= OTHER_HOBBIES_MAX_LENGTH &&
    isStringArray(answers.interests) &&
    answers.interests.every((tag) => INTERESTS.some((interest) => interest.tag === tag)) &&
    COMMITMENT_OPTIONS.some((option) => option.id === answers.commitment) &&
    (answers.focus === undefined || FOCUS_OPTIONS.some((option) => option.id === answers.focus))
  );
}

function isQuizMatch(value: unknown): value is QuizMatch {
  if (typeof value !== "object" || value === null) return false;
  const match = value as Record<string, unknown>;
  return (
    typeof match.rsoId === "string" &&
    typeof match.reason === "string" &&
    CLUB_KINDS.some((kind) => kind === match.kind)
  );
}

/** Checks saved quiz results still have the right shape. */
export function isQuizResults(value: unknown): value is QuizResults {
  if (typeof value !== "object" || value === null) return false;
  const results = value as Record<string, unknown>;
  return (
    Array.isArray(results.picks) &&
    results.picks.every(isQuizMatch) &&
    Array.isArray(results.more) &&
    results.more.every(isQuizMatch)
  );
}

function interestLabel(tag: InterestTag): string {
  return INTERESTS.find((interest) => interest.tag === tag)?.label.toLowerCase() ?? tag;
}

/** All the student's hobbies as one list: the picked ones, then anything typed in "Other". */
function hobbyList(answers: QuizAnswers): string[] {
  const typed = answers.otherHobbies.trim();
  return typed ? [...answers.hobbies, typed] : answers.hobbies;
}

/**
 * What the AI model reads about the student. Undecided students are matched on their interests in
 * place of a major.
 */
export function quizTexts(answers: QuizAnswers): { majorText: string; hobbyText: string } {
  const interests = answers.interests.map(interestLabel).join(", ");
  const majorText =
    answers.major === UNDECIDED_MAJOR ? `Exploring: ${interests || "many different fields"}` : `Major: ${answers.major}`;
  return { majorText, hobbyText: `Hobbies: ${hobbyList(answers).join(", ")}` };
}

/** Three letters or fewer must be a whole word, so "art" doesn't match "artificial". */
function keywordPattern(keyword: string): RegExp {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(keyword.length <= 3 ? `\\b${escaped}\\b` : `\\b${escaped}`, "i");
}

/** The first picked hobby the club's name or description mentions, if any. */
function matchedHobby(rso: Rso, answers: QuizAnswers): string | undefined {
  const text = `${rso.name} ${rso.blurb}`;
  return HOBBIES.find(
    ({ label, keywords }) =>
      answers.hobbies.includes(label) && keywords.some((keyword) => keywordPattern(keyword).test(text)),
  )?.label;
}

/** "a", "a and b", "a, b and c". */
function listOf(items: string[]): string {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** One sentence on why the club fits, in the words of its slot. */
function reasonFor(rso: Rso, kind: ClubKind, answers: QuizAnswers, sharedInterests: InterestTag[]): string {
  const major = answers.major === UNDECIDED_MAJOR ? null : answers.major;
  const hobby = matchedHobby(rso, answers)?.toLowerCase();
  const interestNote =
    sharedInterests.length > 0 ? ` and your interest in ${listOf(sharedInterests.map(interestLabel))}` : "";
  if (kind === "career") {
    return major ? `Builds skills for your ${major} major${interestNote}.` : `Builds career skills${interestNote}.`;
  }
  if (kind === "project") {
    const fit = major ? `a hands-on fit for your ${major} major` : "a hands-on way to try what interests you";
    return `Members build something together: ${fit}${hobby ? `, close to your love of ${hobby}` : ""}.`;
  }
  if (hobby) return `Matches your love of ${hobby}.`;
  return `Close to your hobbies: ${listOf(hobbyList(answers).map((h) => h.toLowerCase()))}.`;
}

/**
 * How well a club fits its slot. Career clubs are judged on the major, social clubs on hobbies, and
 * project teams on both (mostly the major: a build team is usually tied to what you study).
 */
function slotScore(kind: ClubKind, similarity: ClubSimilarity): number {
  if (kind === "career") return similarity.major;
  if (kind === "project") return 0.6 * similarity.major + 0.4 * similarity.hobby;
  return similarity.hobby;
}

/** Slots in the order the student cares about most: their socializing-or-projects answer goes first. */
export function slotOrder(focus: FocusAnswer | undefined): ClubKind[] {
  if (focus === "socializing") return ["social", "career", "project"];
  if (focus === "projects") return ["project", "career", "social"];
  return ["career", "project", "social"];
}

/**
 * Turns the database's similarities into the quiz results: the best club in each slot, then the rest
 * (led by any `background` clubs from the profile),
 * taking turns between slots and best first within each. Interests and commitment add a little on top of the AI's score; commitment only counts
 * for clubs whose selectivity is known. Clubs the app can't find are skipped.
 */
export function buildQuizResults(
  similarities: ClubSimilarity[],
  answers: QuizAnswers,
  findClub: (id: string) => Rso | undefined,
  background: BackgroundMatch[] = [],
): QuizResults {
  const preferredSelectivity = COMMITMENT_TO_SELECTIVITY[answers.commitment];
  const scored = similarities.flatMap((similarity) => {
    const rso = findClub(similarity.slug);
    if (!rso || !similarity.kind) return [];
    const sharedInterests = rso.tags.filter((tag) => answers.interests.includes(tag));
    const score =
      slotScore(similarity.kind, similarity) +
      Math.min(sharedInterests.length * INTEREST_BONUS, MAX_INTEREST_BONUS) +
      (rso.selectivity === preferredSelectivity ? COMMITMENT_BONUS : 0);
    const reason = reasonFor(rso, similarity.kind, answers, sharedInterests);
    return [{ match: { rsoId: rso.id, kind: similarity.kind, reason }, score }];
  });
  scored.sort((a, b) => b.score - a.score);

  const order = slotOrder(answers.focus);
  const bySlot = order.map((kind) => scored.filter(({ match }) => match.kind === kind).map(({ match }) => match));
  const picks = bySlot.flatMap((matches) => matches.slice(0, 1));
  // Clubs tied to the profile's background answers go first in "more", with their own reason.
  const picked = new Set(picks.map(({ rsoId }) => rsoId));
  const kinds = new Map(similarities.map(({ slug, kind }) => [slug, kind]));
  const boosted = background
    .filter(({ rsoId }) => !picked.has(rsoId) && findClub(rsoId))
    .map(({ rsoId, reason }): QuizMatch => ({ rsoId, kind: kinds.get(rsoId) ?? "social", reason }));
  const boostedIds = new Set(boosted.map(({ rsoId }) => rsoId));
  const rest = takeTurns(bySlot.map((matches) => matches.slice(1))).filter(({ rsoId }) => !boostedIds.has(rsoId));
  return { picks, more: [...boosted, ...rest].slice(0, MORE_MATCHES_MAX) };
}

/**
 * One from each list in turn: [a1, b1, c1, a2, b2, …]. Similarity to a major runs higher than to
 * hobbies, so ranking "more" purely by score filled it with career clubs; taking turns keeps a mix.
 */
function takeTurns<T>(lists: T[][]): T[] {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  return Array.from({ length: longest }, (_, i) => lists.flatMap((list) => (i < list.length ? [list[i]] : []))).flat();
}

/** Parses "6:00 PM–7:30 PM" into fractional hours, e.g. { start: 18, end: 19.5 }. */
export function parseTimeRange(range: string): { start: number; end: number } {
  const matches = [...range.matchAll(/(\d{1,2}):(\d{2})\s*(AM|PM)/gi)];
  if (matches.length < 2) return { start: 18, end: 19 };
  const toHour = (match: RegExpMatchArray) => {
    let hour = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10) / 60;
    const period = match[3].toUpperCase();
    if (period === "PM" && hour !== 12) hour += 12;
    if (period === "AM" && hour === 12) hour = 0;
    return hour + minutes;
  };
  return { start: toHour(matches[0]), end: toHour(matches[1]) };
}
