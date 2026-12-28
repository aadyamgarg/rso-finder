import { ArrowRight, CalendarClock, Compass, ListChecks, Loader2, MessageCircle, RotateCcw, Sparkles, Star } from "lucide-react";
import { COMMITMENT_OPTIONS, findRso } from "../data/rsos";
import { REMINDER_DAYS, upcomingEvents, type UpcomingEvent } from "../lib/calendarEvents";
import { daysUntil, formatShortDate, relativeDay, todayAsDateString } from "../lib/dates";
import type { Match, QuizAnswers } from "../lib/matching";
import type { Profile } from "../lib/profile";
import { APPLICATION_STATUSES, statusLabel, type ShortlistEntry } from "../lib/shortlist";
import { KIND_LABELS } from "../lib/clubKinds";
import { ClubLogo } from "./ClubProfile";
import { MASCOT_NAME, MascotSays } from "./Mascot";

const UPCOMING_COUNT = 4;
const SHORTLIST_PREVIEW_COUNT = 4;

interface HomePageProps {
  answers: QuizAnswers | null;
  profile: Profile;
  /** The quiz's top picks; null while they are still being found. */
  topPicks: Match[] | null;
  shortlist: ShortlistEntry[];
  /** True if the student was brand new when this visit began, so the greeting says "Hi", not "Welcome back". */
  newThisVisit: boolean;
  /** The three ways to start on the landing page: the quiz (Find), Browse, and the Scout chat. */
  onTakeQuiz: () => void;
  onBrowse: () => void;
  /** Opens Scout's chat; left out when there's no chat (not signed in). */
  onAskScout?: () => void;
  onRetakeQuiz: () => void;
  onSeeMatches: () => void;
  onOpenShortlist: () => void;
  onOpenSchedule: () => void;
}

/**
 * Where the site opens: three ways to start for first-time visitors, and what's next for returning
 * ones. Anyone with a shortlist is returning, even without quiz answers (say, answers from the old quiz).
 */
export function HomePage({ answers, onTakeQuiz, onBrowse, onAskScout, ...props }: HomePageProps) {
  if (!answers && props.shortlist.length === 0) {
    return <Landing onTakeQuiz={onTakeQuiz} onBrowse={onBrowse} onAskScout={onAskScout} />;
  }
  return <Dashboard answers={answers} {...props} />;
}

/** The three ways to find clubs, each with when to use it, so a new student knows where to start. */
function Landing({ onTakeQuiz, onBrowse, onAskScout }: Pick<HomePageProps, "onTakeQuiz" | "onBrowse" | "onAskScout">) {
  const ways = [
    {
      Icon: ListChecks,
      color: "yellow",
      title: "Take the quiz",
      when: "Not sure what you want? Answer a few questions and get 3 top picks: one for your career, one hands-on team, and one for fun.",
      action: "Start the quiz",
      onClick: onTakeQuiz,
    },
    {
      Icon: Compass,
      color: "mint",
      title: "Browse every club",
      when: "Know what you're looking for? Search and filter every club by name, topic, time, and more.",
      action: "Browse clubs",
      onClick: onBrowse,
    },
    ...(onAskScout
      ? [{
          Icon: MessageCircle,
          color: "pink",
          title: `Ask ${MASCOT_NAME}`,
          when: "Rather say it in your own words? Tell Scout what you like or how much time you have, and get club ideas.",
          action: `Chat with ${MASCOT_NAME}`,
          onClick: onAskScout,
        }]
      : []),
  ];

  return (
    <section className="landing">
      <div className="landing-hero">
        <div className="landing-copy">
          <p className="eyebrow">Illinois has over 1,800 student organizations.</p>
          <h1>Find your people at UIUC.</h1>
          <p className="intro-copy">
            Pick a way to find clubs below. Shortlist the ones you like, and RSO Finder keeps their deadlines,
            interviews, and meetings in one place.
          </p>
        </div>
        <MascotSays size={150}>
          Hi, I'm {MASCOT_NAME}! Campus has a <em>lot</em> of clubs. Pick whichever way to start feels
          easiest.
        </MascotSays>
      </div>

      <h2 className="landing-ways-title">How do you want to start?</h2>
      <ul className="landing-ways">
        {ways.map(({ Icon, color, title, when, action, onClick }) => (
          <li key={title} className={`landing-way landing-way-${color}`}>
            <Icon size={26} aria-hidden="true" />
            <h3>{title}</h3>
            <p>{when}</p>
            <button type="button" className="btn btn-primary" onClick={onClick}>
              {action} <ArrowRight size={16} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What the mascot says to a returning visitor: a heads-up about something soon, or a nudge. */
function mascotTip(upcoming: UpcomingEvent[], shortlist: ShortlistEntry[], today: string): string {
  const soon = upcoming.find(
    ({ date, event }) => event.kind !== "meeting" && daysUntil(date, today) <= REMINDER_DAYS,
  );
  if (soon) return `Heads up: ${soon.event.title} ${relativeDay(soon.date, today)}. You've got this!`;
  if (shortlist.length === 0) return "Star a few clubs you like, and I'll keep an eye on their deadlines for you.";
  return "Nothing urgent this week. A good time to drop by a club meeting!";
}

/** "Hi" on the visit a student starts out, "Welcome back" once they've come back. */
function greeting(name: string, newThisVisit: boolean): string {
  if (newThisVisit) return name ? `Hi, ${name}!` : "Hi there!";
  return name ? `Welcome back, ${name}!` : "Welcome back!";
}

function Dashboard({
  answers,
  profile,
  newThisVisit,
  topPicks,
  shortlist,
  onRetakeQuiz,
  onSeeMatches,
  onOpenShortlist,
  onOpenSchedule,
}: Omit<HomePageProps, "onTakeQuiz" | "onBrowse" | "onAskScout">) {
  const today = todayAsDateString();
  const upcoming = upcomingEvents(shortlist, today, UPCOMING_COUNT);
  const statusCounts = APPLICATION_STATUSES.map(({ id, label }) => ({
    id,
    label,
    count: shortlist.filter((entry) => entry.status === id).length,
  })).filter(({ count }) => count > 0);
  const shortlistPreview = shortlist.slice(0, SHORTLIST_PREVIEW_COUNT).flatMap((entry) => {
    const rso = findRso(entry.rsoId);
    return rso ? [{ entry, rso }] : [];
  });

  return (
    <section className="results home-page">
      <div className="home-hello">
        <h2>{greeting(profile.name, newThisVisit)}</h2>
        <MascotSays size={96}>{mascotTip(upcoming, shortlist, today)}</MascotSays>
      </div>

      <div className="home-grid">
        <article className="home-card home-card-upcoming">
          <h3><CalendarClock size={17} /> Coming up</h3>
          {upcoming.length === 0 ? (
            <p className="home-detail">
              Nothing coming up. Add a deadline to a club on your shortlist and it shows here.
            </p>
          ) : (
            <ul className="upcoming-list">
              {upcoming.map(({ date, event }) => (
                <li key={event.id} className="upcoming-item">
                  <span className={`date-badge event-${event.kind}`}>
                    <span className="date-badge-month">{formatShortDate(date).split(" ")[0]}</span>
                    <span className="date-badge-day">{Number(date.slice(8))}</span>
                  </span>
                  <span>
                    <span className="upcoming-title">{event.title}</span>
                    <span className="home-detail">
                      {relativeDay(date, today)}
                      {event.time && ` · ${event.time}`}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="btn btn-ghost home-link" onClick={onOpenSchedule}>
            Open schedule <ArrowRight size={15} />
          </button>
        </article>

        <article className="home-card home-card-shortlist">
          <h3><Star size={17} /> Your shortlist</h3>
          {shortlist.length === 0 ? (
            <p className="home-detail">Nothing starred yet. Shortlist clubs from your matches to track them here.</p>
          ) : (
            <>
              <div className="chip-row">
                {statusCounts.map(({ id, label, count }) => (
                  <span key={id} className={`status-pill status-${id}`}>{count} {label}</span>
                ))}
              </div>
              <ul className="shortlist-preview">
                {shortlistPreview.map(({ entry, rso }) => (
                  <li key={rso.id} className="shortlist-preview-item">
                    <ClubLogo rso={rso} size="small" />
                    <span className="org-name">{rso.name}</span>
                    <span className={`status-pill status-${entry.status}`}>{statusLabel(entry.status)}</span>
                  </li>
                ))}
              </ul>
              {shortlist.length > SHORTLIST_PREVIEW_COUNT && (
                <p className="home-detail">+ {shortlist.length - SHORTLIST_PREVIEW_COUNT} more</p>
              )}
            </>
          )}
          <button type="button" className="btn btn-ghost home-link" onClick={onOpenShortlist}>
            Open shortlist <ArrowRight size={15} />
          </button>
        </article>
      </div>

      <div className="home-matches">
        <h3><Sparkles size={17} /> Your top matches</h3>
        {!answers ? (
          <p className="home-detail">
            The quiz is new: pick your major and hobbies to get a career, a project, and a hobby pick from every club.
          </p>
        ) : (
          <TopPicks answers={answers} topPicks={topPicks} />
        )}
        <div className="home-actions">
          {answers ? (
            <>
              <button type="button" className="btn btn-primary" onClick={onSeeMatches}>
                See all matches <ArrowRight size={15} />
              </button>
              <button type="button" className="btn btn-secondary" onClick={onRetakeQuiz}>
                <RotateCcw size={15} /> Retake quiz
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary" onClick={onRetakeQuiz}>
              Take the quiz <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

/** The quiz's three picks, one per slot, with what they were based on. */
function TopPicks({ answers, topPicks }: { answers: QuizAnswers; topPicks: Match[] | null }) {
  const hobbies = [...answers.hobbies, ...(answers.otherHobbies ? [answers.otherHobbies] : [])];
  const commitment = COMMITMENT_OPTIONS.find(({ id }) => id === answers.commitment)?.label;
  return (
    <>
      <p className="home-detail">
        Based on {answers.major} · {hobbies.join(", ")} · {commitment}
      </p>
      {topPicks === null ? (
        <p className="home-detail">
          <Loader2 size={14} className="spin" /> Your matches aren't ready yet. Open them to finish finding them.
        </p>
      ) : topPicks.length === 0 ? (
        <p className="home-detail">No clubs matched your answers. Retake the quiz with different hobbies.</p>
      ) : (
        <ul className="home-match-row">
          {topPicks.map(({ rso, reason, kind }) => (
            <li key={rso.id} className="home-match">
              <ClubLogo rso={rso} size="small" />
              <div>
                {kind && <div className="org-category">{KIND_LABELS[kind]}</div>}
                <div className="org-name">{rso.name}</div>
                <div className="home-detail">{reason}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
