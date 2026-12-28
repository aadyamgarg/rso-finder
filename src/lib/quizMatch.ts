import { useEffect, useState } from "react";
import { allRsos, findRso } from "../data/rsos";
import { backgroundMatches } from "./backgroundMatch";
import { fetchQuizSimilarities } from "./clubsApi";
import { buildQuizResults, quizTexts, type QuizAnswers, type QuizResults } from "./matching";
import type { Profile } from "./profile";
import { embedTexts } from "./textModel";

/**
 * Runs the quiz's AI matching: the model (in the browser) turns the major and hobbies into vectors,
 * the database finds the closest clubs, and buildQuizResults picks the three slots and the rest.
 * Clubs tied to the profile's background answers lead "more matches".
 * `onDownloadProgress` reports the model download (0–100) the first time.
 */
export async function findQuizMatches(
  answers: QuizAnswers,
  profile: Profile,
  onDownloadProgress: (percent: number) => void,
): Promise<QuizResults> {
  const { majorText, hobbyText } = quizTexts(answers);
  const [majorVector, hobbyVector] = await embedTexts([majorText, hobbyText], onDownloadProgress);
  const similarities = await fetchQuizSimilarities(majorVector, hobbyVector);
  return buildQuizResults(similarities, answers, findRso, backgroundMatches(profile, allRsos()));
}

export type QuizRunState =
  | { status: "working"; downloadPercent: number | null }
  | { status: "error"; message: string }
  | { status: "done" };

/**
 * Finds matches for `answers` and hands them to `onResults`. Waits until the clubs are loaded
 * (`catalogReady`), since results are built from them. `retry` runs it again after an error.
 */
export function useQuizMatching(
  answers: QuizAnswers,
  profile: Profile,
  catalogReady: boolean,
  onResults: (results: QuizResults) => void,
): QuizRunState & { retry: () => void } {
  const [state, setState] = useState<QuizRunState>({ status: "working", downloadPercent: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!catalogReady) return;
    let cancelled = false;
    findQuizMatches(answers, profile, (percent) => !cancelled && setState({ status: "working", downloadPercent: percent })).then(
      (results) => {
        if (cancelled) return;
        setState({ status: "done" });
        onResults(results);
      },
      (error: Error) => !cancelled && setState({ status: "error", message: error.message }),
    );
    return () => {
      cancelled = true;
    };
  }, [answers, profile, catalogReady, onResults, attempt]);

  return {
    ...state,
    retry: () => {
      setState({ status: "working", downloadPercent: null });
      setAttempt((n) => n + 1);
    },
  };
}
