import { Star } from "lucide-react";
import { findRso } from "../data/rsos";
import type { ClubsState } from "../lib/clubsApi";
import type { SavedResume } from "../lib/resume";
import type { ShortlistDraft, ShortlistEntry } from "../lib/shortlist";
import { useResumeRatings } from "../lib/useResumeRatings";
import { ShortlistCard } from "./ShortlistCard";

interface ShortlistViewProps {
  entries: ShortlistEntry[];
  drafts: Record<string, ShortlistDraft>;
  onEdit: (rsoId: string, changes: Partial<ShortlistDraft>) => void;
  /** When each club last saved (Date.now()), so its card can say "Saved". */
  savedAt: Record<string, number>;
  onDiscard: (rsoId: string) => void;
  onRemove: (rsoId: string) => void;
  onShowOnMap: (rsoId: string) => void;
  onFindRsos: () => void;
  /** Whether the database's clubs have loaded, for shortlisted clubs that aren't hand-checked. */
  catalogStatus: ClubsState["status"];
  onRetryCatalog: () => void;
  /** Rates each club against it; without one, a hint points to Profile. */
  resume: SavedResume | null;
  onAddResume: () => void;
}

/** Entries with the soonest deadline first; entries without a deadline go last. */
function sortByDeadline(entries: ShortlistEntry[]): ShortlistEntry[] {
  return [...entries].sort((a, b) => {
    if (a.deadline === b.deadline) return 0;
    if (a.deadline === "") return 1;
    if (b.deadline === "") return -1;
    return a.deadline < b.deadline ? -1 : 1;
  });
}

export function ShortlistView({
  entries,
  drafts,
  onEdit,
  savedAt,
  onDiscard,
  onRemove,
  onShowOnMap,
  onFindRsos,
  catalogStatus,
  onRetryCatalog,
  resume,
  onAddResume,
}: ShortlistViewProps) {
  const resumeRatings = useResumeRatings(resume, entries.map((entry) => entry.rsoId));

  if (entries.length === 0) {
    return (
      <section className="results">
        <div className="empty-state">
          <Star size={28} strokeWidth={1.5} />
          <p>No clubs on your shortlist yet. Take the quiz and press “Shortlist” on clubs you like.</p>
          <button type="button" className="btn btn-primary" onClick={onFindRsos}>
            Find RSOs
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="results">
      <div className="section-head">
        <h2>My shortlist</h2>
        <p className="field-sub">Changes save automatically.</p>
      </div>
      {resumeRatings.status === "no-resume" && (
        <div className="resume-hint">
          <span>Add your resume to see how well each club builds on your experience.</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onAddResume}>Add resume in Profile</button>
        </div>
      )}
      {resumeRatings.status === "error" && (
        <div className="resume-hint" role="alert">
          <span>Couldn't rate your clubs against your resume: {resumeRatings.message}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={resumeRatings.retry}>Try again</button>
        </div>
      )}
      <div className="shortlist">
        {sortByDeadline(entries).map((entry) => {
          const rso = findRso(entry.rsoId);
          if (!rso) {
            return (
              <MissingClubCard
                key={entry.rsoId}
                catalogStatus={catalogStatus}
                onRetry={onRetryCatalog}
                onRemove={() => onRemove(entry.rsoId)}
              />
            );
          }
          return (
            <ShortlistCard
              key={rso.id}
              rso={rso}
              entry={entry}
              draft={drafts[rso.id]}
              onEdit={(changes) => onEdit(rso.id, changes)}
              savedAt={savedAt[rso.id]}
              onDiscard={() => onDiscard(rso.id)}
              onRemove={() => onRemove(rso.id)}
              onShowOnMap={() => onShowOnMap(rso.id)}
              resumeRating={
                resumeRatings.status === "loading" ? "loading"
                  : resumeRatings.status === "ready" ? (resumeRatings.ratings.get(rso.id) ?? null)
                    : null
              }
            />
          );
        })}
      </div>
    </section>
  );
}

/**
 * Stands in for a shortlisted club whose details aren't here: still loading, failed to load, or no
 * longer listed. The entry itself is kept, so nothing saved is lost while the clubs load.
 */
function MissingClubCard({
  catalogStatus,
  onRetry,
  onRemove,
}: {
  catalogStatus: ClubsState["status"];
  onRetry: () => void;
  onRemove: () => void;
}) {
  return (
    <article className="org-card shortlist-card missing-club" aria-busy={catalogStatus === "loading"}>
      {catalogStatus === "loading" && <p className="field-sub">Loading this club's details…</p>}
      {catalogStatus === "error" && (
        <>
          <p className="field-sub">Couldn't load this club's details. Check your connection and try again.</p>
          <button type="button" className="btn btn-ghost" onClick={onRetry}>
            Try again
          </button>
        </>
      )}
      {catalogStatus === "ready" && (
        <>
          <p className="field-sub">This club is no longer listed on OneIllinois.</p>
          <button type="button" className="btn btn-ghost btn-danger" onClick={onRemove}>
            Remove from shortlist
          </button>
        </>
      )}
    </article>
  );
}
