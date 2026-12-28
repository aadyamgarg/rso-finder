import { Loader2, RotateCcw } from "lucide-react";
import { useState } from "react";
import { findRso } from "../data/rsos";
import type { ClubsState } from "../lib/clubsApi";
import type { Match, QuizAnswers, QuizMatch, QuizResults } from "../lib/matching";
import type { Profile } from "../lib/profile";
import { useQuizMatching } from "../lib/quizMatch";
import { MascotSays } from "./Mascot";
import { MatchResults, type ShortlistActions } from "./MatchResults";

/** "More clubs" shown at first and added by each "Show more". */
export const MORE_PAGE_SIZE = 9;

type ResultActions = ShortlistActions & { onShowOnMap: (rsoId: string) => void };

interface QuizResultsViewProps extends ResultActions {
  answers: QuizAnswers;
  /** Background answers move related clubs to the front of "more". */
  profile: Profile;
  /** Null until matching has finished for these answers. */
  results: QuizResults | null;
  onResults: (results: QuizResults) => void;
  catalogStatus: ClubsState["status"];
  onRetryCatalog: () => void;
  onRetake: () => void;
}

/** Saved results point at clubs by id; these are the ones the app can show right now. */
function toMatches(quizMatches: QuizMatch[]): Match[] {
  return quizMatches.flatMap(({ rsoId, kind, reason }) => {
    const rso = findRso(rsoId);
    return rso ? [{ rso, kind, reason, score: 0 }] : [];
  });
}

/** The Find tab after the quiz: three top picks, one per slot, then more clubs to browse. */
export function QuizResultsView({
  answers,
  profile,
  results,
  onResults,
  catalogStatus,
  onRetryCatalog,
  onRetake,
  ...actions
}: QuizResultsViewProps) {
  return (
    <section className="results">
      <div className="section-head">
        <h2>Your matches</h2>
        <button type="button" className="btn btn-secondary" onClick={onRetake}>
          <RotateCcw size={15} /> Retake quiz
        </button>
      </div>
      {catalogStatus === "error" ? (
        <div className="quiz-status" role="alert">
          <p>Couldn't load the clubs. Check your connection and try again.</p>
          <button type="button" className="btn btn-secondary" onClick={onRetryCatalog}>Try again</button>
        </div>
      ) : results === null ? (
        <MatchingProgress answers={answers} profile={profile} catalogReady={catalogStatus === "ready"} onResults={onResults} />
      ) : catalogStatus === "loading" ? (
        <p className="quiz-status" role="status"><Loader2 size={16} className="spin" /> Loading your clubs…</p>
      ) : (
        <ResultsList results={results} {...actions} />
      )}
    </section>
  );
}

function MatchingProgress({
  answers,
  profile,
  catalogReady,
  onResults,
}: {
  answers: QuizAnswers;
  profile: Profile;
  catalogReady: boolean;
  onResults: (results: QuizResults) => void;
}) {
  const run = useQuizMatching(answers, profile, catalogReady, onResults);
  if (run.status === "error") {
    return (
      <div className="quiz-status" role="alert">
        <p>Couldn't find your matches: {run.message}</p>
        <button type="button" className="btn btn-secondary" onClick={run.retry}>Try again</button>
      </div>
    );
  }
  return (
    <div className="scout-working" role="status">
      <MascotSays size={88} mood="thinking">
        {run.status === "working" && run.downloadPercent !== null && run.downloadPercent < 100
          ? `Hmm, let me grab my thinking cap… downloading the free AI model (first time only) ${run.downloadPercent}%`
          : "Hmm, let me think… comparing your answers with every club!"}
      </MascotSays>
    </div>
  );
}

function ResultsList({ results, ...actions }: { results: QuizResults } & ResultActions) {
  const [shown, setShown] = useState(MORE_PAGE_SIZE);
  const picks = toMatches(results.picks);
  const more = toMatches(results.more);

  if (picks.length === 0) {
    return <p className="field-sub">No clubs matched those answers. Try different hobbies or retake the quiz.</p>;
  }
  return (
    <>
      <h3 className="results-subhead">Your top {picks.length}</h3>
      <p className="field-sub">One club that builds skills for your major, one hands-on team, and one for fun. Click a club to see everything about it.</p>
      <MatchResults matches={picks} featured {...actions} />

      {more.length > 0 && (
        <>
          <h3 className="results-subhead">More clubs you might like</h3>
          <MatchResults matches={more.slice(0, shown)} {...actions} />
          {shown < more.length && (
            <button type="button" className="btn btn-secondary results-more" onClick={() => setShown((n) => n + MORE_PAGE_SIZE)}>
              Show more
            </button>
          )}
        </>
      )}
      <p className="disclaimer">
        Picked from every club on OneIllinois by a free AI model that compares your answers with each club's
        description. Meeting times and dues change every semester, so check a club's page before you go.
      </p>
    </>
  );
}
