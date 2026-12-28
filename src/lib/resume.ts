import { resumeLines } from "./resumeMatch";
import { embedTexts } from "./textModel";

/**
 * The student's resume as saved to their account: the lines worth matching on and the AI model's
 * fingerprint (vector) for each, so shortlisted clubs can be rated on any device without reading the
 * PDF again. Only the student can read it; Profile can replace or delete it.
 */
export interface SavedResume {
  lines: string[];
  vectors: number[][];
  /** ISO date and time it was saved. */
  savedAt: string;
}

/** Keeps the saved resume well under the account's size limit for one item (about 250 KB). */
export const MAX_SAVED_LINES = 80;
const VECTOR_LENGTH = 384;
const QUOTE_LENGTH = 90;

/** Four decimal places are plenty for comparing meanings and halve the size. */
const round = (value: number) => Math.round(value * 10_000) / 10_000;

/** Turns resume text into a SavedResume, running the AI model in the browser. Null if no usable lines. */
export async function prepareResume(
  text: string,
  onDownloadProgress: (percent: number) => void,
): Promise<SavedResume | null> {
  const lines = resumeLines(text).slice(0, MAX_SAVED_LINES);
  if (lines.length === 0) return null;
  const vectors = await embedTexts(lines, onDownloadProgress);
  return { lines, vectors: vectors.map((vector) => vector.map(round)), savedAt: new Date().toISOString() };
}

/** Reads a saved resume back, or null for anything that isn't one (so a damaged copy is ignored). */
export function parseSavedResume(value: unknown): SavedResume | null {
  if (typeof value !== "object" || value === null) return null;
  const { lines, vectors, savedAt } = value as Record<string, unknown>;
  const ok =
    Array.isArray(lines) &&
    Array.isArray(vectors) &&
    typeof savedAt === "string" &&
    lines.length > 0 &&
    lines.length === vectors.length &&
    lines.every((line) => typeof line === "string") &&
    vectors.every((vector) => Array.isArray(vector) && vector.length === VECTOR_LENGTH && vector.every((n) => typeof n === "number"));
  return ok ? { lines: lines as string[], vectors: vectors as number[][], savedAt } : null;
}

/** How well a club builds on the student's resume: 1–5 stars and the resume line it connects to. */
export interface ResumeRating {
  stars: number;
  line: string;
}

/**
 * Stars from where the club ranks among every club on campus for this resume (1 = the best fit):
 * the top 5% get 5 stars, the next 10% 4, the next 20% 3, the next 30% 2, and the rest 1. Ranking
 * against all clubs keeps ratings comparable between resumes of different lengths.
 */
export function starsFromPercentile(percentile: number): number {
  if (percentile >= 0.95) return 5;
  if (percentile >= 0.85) return 4;
  if (percentile >= 0.65) return 3;
  if (percentile >= 0.35) return 2;
  return 1;
}

export function quoteLine(line: string): string {
  return line.length > QUOTE_LENGTH ? `${line.slice(0, QUOTE_LENGTH - 1).trimEnd()}…` : line;
}

/** "Nov 28, 2026", for "Resume saved on …". */
export function savedDate(savedAt: string): string {
  return new Date(savedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
