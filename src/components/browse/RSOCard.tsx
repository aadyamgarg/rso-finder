import { CalendarClock, DollarSign, UserCheck } from "lucide-react";
import type { Club } from "../../lib/clubSearch";
import { ClubLinkButtons, ClubLogo, FunFact, SummaryNote } from "../ClubProfile";
import { ShortlistButton, type ShortlistActions } from "../MatchResults";

/** Tags shown on the small card; the rest are in the details. */
const CARD_TAG_COUNT = 2;

/** The small card in the grid: logo, name, category, a few tags, and the start of the description. */
export function RSOCard({ club, onOpen, shortlist }: { club: Club; onOpen: () => void; shortlist: ShortlistActions }) {
  return (
    <article className="rso-card" aria-label={club.name}>
      <div className="rso-card-top">
        <ClubLogo rso={club} size="small" />
        <div>
          <div className="org-category">{club.category}</div>
          <button type="button" className="rso-card-open" onClick={onOpen} aria-haspopup="dialog">
            <h3 className="org-name">{club.name}</h3>
          </button>
        </div>
      </div>
      <p className="rso-card-description">{club.description || "No description on OneIllinois yet."}</p>
      <div className="rso-card-tags">
        {club.tags.slice(0, CARD_TAG_COUNT).map((tag) => (
          <span key={tag} className="tag-pill">{tag}</span>
        ))}
        {club.tags.length > CARD_TAG_COUNT && <span className="tag-pill tag-more">+{club.tags.length - CARD_TAG_COUNT}</span>}
        {club.recruitmentStatus === "closed" && <span className="tag-pill tag-closed">Not taking new members</span>}
      </div>
      <div className="rso-card-actions">
        <ShortlistButton rsoId={club.slug} rsoName={club.name} compact
          shortlisted={shortlist.isShortlisted(club.slug)} onShortlist={shortlist.onShortlist}
          onViewShortlist={shortlist.onViewShortlist} />
      </div>
    </article>
  );
}

/** Everything known about a club, for the pop-up. Unknown details are left out, not guessed. */
export function RSODetails({ club, shortlist }: { club: Club; shortlist: ShortlistActions }) {
  return (
    <div className="match-details">
      <ClubLogo rso={club} size="banner" />
      <div>
        <div className="org-category">{club.category}</div>
        <h3 className="org-name">{club.name}</h3>
      </div>
      <div className="rso-card-tags">
        {club.tags.map((tag) => (
          <span key={tag} className="tag-pill">{tag}</span>
        ))}
      </div>
      <p className="org-blurb rso-details-description">{club.description || "No description on OneIllinois yet."}</p>
      <SummaryNote sources={club.descriptionSources} />
      <FunFact rso={club} />
      <div className="org-facts">
        {club.meetingDay && club.meetingTime && (
          <div className="org-fact">
            <CalendarClock size={15} /> {club.meetingDay}s, {club.meetingTime}
            {club.meetingLocation && ` · ${club.meetingLocation}`}
          </div>
        )}
        {club.membershipFees && (
          <div className="org-fact">
            <DollarSign size={15} /> {club.membershipFees}
          </div>
        )}
        {club.membershipRequirements && (
          <div className="org-fact">
            <UserCheck size={15} /> {club.membershipRequirements}
          </div>
        )}
        {club.recruitmentStatus === "closed" && (
          <div className="org-fact">
            <UserCheck size={15} /> OneIllinois lists this club as not taking new members.
          </div>
        )}
      </div>
      {club.links.website && <ClubLinkButtons rso={club} />}
      <div className="org-actions">
        <ShortlistButton rsoId={club.slug} rsoName={club.name} compact={false}
          shortlisted={shortlist.isShortlisted(club.slug)} onShortlist={shortlist.onShortlist}
          onViewShortlist={shortlist.onViewShortlist} />
      </div>
    </div>
  );
}
