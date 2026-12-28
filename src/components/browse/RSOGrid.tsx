import { useState } from "react";
import type { Club } from "../../lib/clubSearch";
import { ClubDialog } from "../ClubDialog";
import { ClubDiscussion } from "../ClubDiscussion";
import type { ShortlistActions } from "../MatchResults";
import { RSOCard, RSODetails } from "./RSOCard";

/** Cards shown at first and added by each "Show more", so a thousand cards don't render at once. */
export const PAGE_SIZE = 24;

/**
 * The results as a grid of cards, a page at a time. Clicking a card opens its details.
 * Give it a `key` that changes with the search, so a new search starts back at the first page.
 */
export function RSOGrid({ clubs, shortlist }: { clubs: Club[]; shortlist: ShortlistActions }) {
  const [shown, setShown] = useState(PAGE_SIZE);
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const openClub = clubs.find((club) => club.slug === openSlug) ?? null;

  return (
    <>
      <div className="rso-grid">
        {clubs.slice(0, shown).map((club) => (
          <RSOCard key={club.slug} club={club} onOpen={() => setOpenSlug(club.slug)} shortlist={shortlist} />
        ))}
      </div>
      {shown < clubs.length && (
        <button type="button" className="btn btn-secondary rso-grid-more" onClick={() => setShown((n) => n + PAGE_SIZE)}>
          Show more ({clubs.length - shown} left)
        </button>
      )}
      {openClub && (
        <ClubDialog title={openClub.name} onClose={() => setOpenSlug(null)}>
          <RSODetails club={openClub} shortlist={shortlist} />
          <ClubDiscussion clubSlug={openClub.slug} clubName={openClub.name} />
        </ClubDialog>
      )}
    </>
  );
}
