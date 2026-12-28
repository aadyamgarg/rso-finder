import { Globe, Lightbulb } from "lucide-react";
import { useId, useState, type SVGProps } from "react";
import type { Rso } from "../data/rsos";
import { badgeColor, clubInitials } from "../lib/clubInitials";

/** How many badge colours there are (.initials-badge-0 … in App.css). */
const BADGE_COLORS = 6;

/** A logo at least this many times wider than tall gets a wider box, or its text is too small to read. */
const WIDE_LOGO_RATIO = 2;

/**
 * The club's logo, or a badge with its initials if it has no logo or the logo fails to load.
 * "banner" fills the top of a card; "small" sits beside the name.
 */
export function ClubLogo({ rso, size }: { rso: Pick<Rso, "name" | "logoUrl">; size: "banner" | "small" }) {
  const [failed, setFailed] = useState(false);
  const [wide, setWide] = useState(false);

  return (
    <div className={`club-logo club-logo-${size}${wide ? " club-logo-wide" : ""}`}>
      {rso.logoUrl && !failed ? (
        <img
          src={rso.logoUrl}
          alt={`${rso.name} logo`}
          loading="lazy"
          onError={() => setFailed(true)}
          onLoad={(event) => {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            setWide(naturalHeight > 0 && naturalWidth / naturalHeight >= WIDE_LOGO_RATIO);
          }}
        />
      ) : (
<InitialsBadge name={rso.name} />
      )}
    </div>
  );
}

/** "CCC" for Cosmetic Chemistry Club, in one of a few colours that's always the same for that club. */
function InitialsBadge({ name }: { name: string }) {
  const initials = clubInitials(name);
  return (
    <span role="img" aria-label={`${name} (no logo yet)`}
      className={`initials-badge initials-badge-${badgeColor(name, BADGE_COLORS)} initials-badge-len-${initials.length}`}>
      <span aria-hidden="true">{initials}</span>
    </span>
  );
}

// Lucide dropped brand logos, so these two are drawn here in the same outline style.
function InstagramIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect width="20" height="20" x="2" y="2" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function LinkedInIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect width="4" height="12" x="2" y="9" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  );
}

/** Website, Instagram, and LinkedIn buttons. Accounts that weren't confirmed have no button. */
export function ClubLinkButtons({ rso }: { rso: Pick<Rso, "name" | "links"> }) {
  const { website, instagram, linkedin } = rso.links;
  return (
    <div className="club-links" aria-label={`${rso.name} online`} role="group">
      <a className="club-link" href={website} target="_blank" rel="noopener noreferrer">
        <Globe size={15} /> Website
      </a>
      {instagram && (
        <a className="club-link" href={instagram} target="_blank" rel="noopener noreferrer">
          <InstagramIcon /> Instagram
        </a>
      )}
      {linkedin && (
        <a className="club-link" href={linkedin} target="_blank" rel="noopener noreferrer">
          <LinkedInIcon /> LinkedIn
        </a>
      )}
    </div>
  );
}

/**
 * Under a description that's a summary written from the club's pages (its own OneIllinois text was
 * too short), saying so and linking the pages it came from.
 */
export function SummaryNote({ sources }: { sources: string[] | null | undefined }) {
  if (!sources) return null;
  return (
    <p className="summary-note">
      Summary written from the club's pages, since its OneIllinois description is very short.{" "}
      {sources.length > 0 && (
        <span>
          Sources:{" "}
          {sources.map((url, index) => (
            <span key={url}>
              {index > 0 && ", "}
              <a href={url} target="_blank" rel="noopener noreferrer">{new URL(url).hostname.replace(/^www\./, "")}</a>
            </span>
          ))}
        </span>
      )}
    </p>
  );
}

/** A "Fun fact" button that reveals one true fact about the club, with its source. */
export function FunFact({ rso }: { rso: Pick<Rso, "funFact" | "funFactSource"> }) {
  const [open, setOpen] = useState(false);
  const factId = useId();
  if (!rso.funFact) return null;
  return (
    <div className="fun-fact">
      <button
        type="button"
        className="fun-fact-toggle"
        aria-expanded={open}
        aria-controls={factId}
        onClick={() => setOpen((current) => !current)}
      >
        <Lightbulb size={15} /> {open ? "Hide fun fact" : "Fun fact"}
      </button>
      {open && (
        <p id={factId} className="fun-fact-text">
          {rso.funFact}{" "}
          {rso.funFactSource && (
            <a href={rso.funFactSource} target="_blank" rel="noopener noreferrer">
              Source
            </a>
          )}
        </p>
      )}
    </div>
  );
}
