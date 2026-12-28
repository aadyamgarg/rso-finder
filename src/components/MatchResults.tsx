import { Briefcase, Check, Download, MapPin, PartyPopper, Sparkles, Star, Wrench, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { hasMeeting, selectivityMeta } from "../data/rsos";
import { downloadIcs } from "../lib/calendar";
import { KIND_LABELS, type ClubKind } from "../lib/clubKinds";
import type { Match } from "../lib/matching";
import { ClubDialog } from "./ClubDialog";
import { ClubDiscussion } from "./ClubDiscussion";
import { ClubLinkButtons, ClubLogo, FunFact, SummaryNote } from "./ClubProfile";
import { RsoFacts, SelectivityBadge } from "./RsoFacts";

interface MatchResultsProps {
  matches: Match[];
  /** Bigger tiles that show why each club fits, for the quiz's top picks. */
  featured?: boolean;
  isShortlisted: (rsoId: string) => boolean;
  onShortlist: (rsoId: string) => void;
  onViewShortlist: () => void;
  onShowOnMap: (rsoId: string) => void;
}

/** The first sentence of a club's description, for the compact card. */
function shortSummary(blurb: string): string {
  return blurb.split(/(?<=[.!?])\s/)[0];
}

/** The quiz results as small tiles. Clicking a tile opens everything about that club in a pop-up. */
export function MatchResults({ matches, featured = false, ...actions }: MatchResultsProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const openMatch = matches.find((match) => match.rso.id === openId) ?? null;

  return (
    <>
      <div className={`match-tiles ${featured ? "match-tiles-featured" : ""}`}>
        {matches.map((match) => (
          <MatchTile key={match.rso.id} match={match} featured={featured} onOpen={() => setOpenId(match.rso.id)} {...actions} />
        ))}
      </div>
      {openMatch && (
        <ClubDialog title={openMatch.rso.name} onClose={() => setOpenId(null)}>
          <MatchDetails match={openMatch} {...actions} />
          <ClubDiscussion clubSlug={openMatch.rso.id} clubName={openMatch.rso.name} />
        </ClubDialog>
      )}
    </>
  );
}

interface TileProps extends Omit<MatchResultsProps, "matches"> {
  match: Match;
  onOpen: () => void;
}

const KIND_ICONS: Record<ClubKind, LucideIcon> = { career: Briefcase, project: Wrench, social: PartyPopper };

/** Which of the quiz's three slots a club is in. */
function KindBadge({ kind }: { kind: ClubKind }) {
  const Icon = KIND_ICONS[kind];
  return (
    <span className={`kind-badge kind-${kind}`}>
      <Icon size={13} aria-hidden="true" /> {KIND_LABELS[kind]}
    </span>
  );
}

/** The small card: logo, name, when it meets, and one sentence. Clicking it opens the details. */
function MatchTile({ match, featured, onOpen, isShortlisted, onShortlist, onViewShortlist }: TileProps) {
  const { rso, kind, reason } = match;
  return (
    <article
      className="match-tile"
      style={{ borderLeftColor: selectivityMeta(rso).color }}
      aria-label={rso.name}
    >
      <ClubLogo rso={rso} size="small" />
      <div className="match-tile-text">
        {kind && <KindBadge kind={kind} />}
        <button type="button" className="match-tile-open" onClick={onOpen} aria-haspopup="dialog">
          <span className="org-category">
            {rso.category} · {selectivityMeta(rso).label}
            {rso.meetingDay && ` · ${rso.meetingDay}s`}
          </span>
          <h3 className="org-name">{rso.name}</h3>
        </button>
        {featured && reason ? (
          <p className="match-tile-reason">
            <Sparkles size={13} strokeWidth={2} aria-hidden="true" /> {reason}
          </p>
        ) : (
          <p className="match-tile-blurb">{shortSummary(rso.blurb)}</p>
        )}
      </div>
      <div className="match-tile-actions">
        <ShortlistButton rsoId={rso.id} rsoName={rso.name} compact
          shortlisted={isShortlisted(rso.id)} onShortlist={onShortlist} onViewShortlist={onViewShortlist} />
      </div>
    </article>
  );
}

interface DetailsProps extends Omit<MatchResultsProps, "matches"> {
  match: Match;
}

/** Everything about one club: why it matched, how to join, a fun fact, and its links. */
function MatchDetails({ match, isShortlisted, onShortlist, onViewShortlist, onShowOnMap }: DetailsProps) {
  const { rso, reason } = match;
  return (
    <div className="match-details">
      <ClubLogo rso={rso} size="banner" />
      <div className="org-card-top">
        <div>
          <div className="org-category">{rso.category}</div>
          <h3 className="org-name">{rso.name}</h3>
        </div>
        <SelectivityBadge rso={rso} />
      </div>
      {reason && (
        <p className="org-reason">
          <Sparkles size={14} strokeWidth={2} /> {reason}
        </p>
      )}
      <p className="org-blurb">{rso.blurb}</p>
      <SummaryNote sources={rso.blurbSources} />
      <RsoFacts rso={rso} />
      <FunFact rso={rso} />
      <ClubLinkButtons rso={rso} />
      <div className="org-actions">
        <ShortlistButton rsoId={rso.id} rsoName={rso.name} compact={false}
          shortlisted={isShortlisted(rso.id)} onShortlist={onShortlist} onViewShortlist={onViewShortlist} />
        {hasMeeting(rso) && (
          <button type="button" className="btn btn-ghost" onClick={() => downloadIcs(rso)}>
            <Download size={15} /> .ics file
          </button>
        )}
        {rso.location && (
          <button type="button" className="btn btn-ghost" onClick={() => onShowOnMap(rso.id)}>
            <MapPin size={15} /> Show on map
          </button>
        )}
      </div>
    </div>
  );
}

/** What a screen needs to let you shortlist a club and jump to your shortlist. */
export interface ShortlistActions {
  isShortlisted: (rsoId: string) => boolean;
  onShortlist: (rsoId: string) => void;
  onViewShortlist: () => void;
}

interface ShortlistButtonProps {
  rsoId: string;
  rsoName: string;
  compact: boolean;
  shortlisted: boolean;
  onShortlist: (rsoId: string) => void;
  onViewShortlist: () => void;
}

export function ShortlistButton({ rsoId, rsoName, compact, shortlisted, onShortlist, onViewShortlist }: ShortlistButtonProps) {
  if (shortlisted) {
    return (
      <button type="button" className="btn btn-secondary" onClick={onViewShortlist}>
        <Check size={15} /> {compact ? "Shortlisted" : "Shortlisted · view"}
      </button>
    );
  }
  return (
    <button type="button" className="btn btn-primary" onClick={() => onShortlist(rsoId)}
      aria-label={`Shortlist ${rsoName}`}>
      <Star size={15} /> Shortlist
    </button>
  );
}
