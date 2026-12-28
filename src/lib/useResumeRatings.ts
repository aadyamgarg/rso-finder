import { useEffect, useRef, useState } from "react";
import { fetchResumeValue } from "./clubsApi";
import { starsFromPercentile, type ResumeRating, type SavedResume } from "./resume";

export type ResumeRatings =
  | { status: "no-resume" }
  | { status: "loading" }
  | { status: "error"; message: string; retry: () => void }
  | { status: "ready"; ratings: Map<string, ResumeRating> };

interface Loaded {
  key: string;
  ratings?: Map<string, ResumeRating>;
  error?: string;
}

/**
 * Rates each club in `rsoIds` against the saved resume (see the resume_value database function).
 * Asks again only when the resume or the set of clubs changes.
 */
export function useResumeRatings(resume: SavedResume | null, rsoIds: string[]): ResumeRatings {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const ids = [...new Set(rsoIds)].sort();
  const key = resume ? `${resume.savedAt}|${ids.join(",")}|${attempt}` : "";
  // The resume and clubs `key` stands for. The arrays are new every render, so the request below
  // depends on `key` alone and reads them from here.
  const latest = useRef({ resume, ids });
  useEffect(() => {
    latest.current = { resume, ids };
  });

  useEffect(() => {
    const { resume, ids } = latest.current;
    if (!resume || ids.length === 0) return;
    let cancelled = false;
    fetchResumeValue(resume.vectors, ids).then(
      (rows) => {
        if (cancelled) return;
        const ratings = new Map(
          rows.map((row) => [row.slug, { stars: starsFromPercentile(row.percentile), line: resume.lines[row.lineIndex] ?? "" }]),
        );
        setLoaded({ key, ratings });
      },
      (error: Error) => !cancelled && setLoaded({ key, error: error.message }),
    );
    return () => {
      cancelled = true;
    };
  }, [key]);

  if (!resume) return { status: "no-resume" };
  if (ids.length === 0) return { status: "ready", ratings: new Map() };
  if (loaded?.key !== key) return { status: "loading" };
  if (loaded.error !== undefined) {
    return { status: "error", message: loaded.error, retry: () => setAttempt((n) => n + 1) };
  }
  return { status: "ready", ratings: loaded.ratings ?? new Map() };
}
