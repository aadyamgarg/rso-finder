import { LogOut, Moon, Sun } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import { AppNav, type Page } from "./components/AppNav";
import { BrowsePage } from "./components/browse/BrowsePage";
import { CampusMap } from "./components/CampusMap";
import { HomePage } from "./components/HomePage";
import { Mascot } from "./components/Mascot";
import { ClassSchedule } from "./components/ClassSchedule";
import { CreditsPage } from "./components/CreditsPage";
import { PrivacyPage } from "./components/PrivacyPage";
import { ProfilePage } from "./components/ProfilePage";
import { ModerationPage } from "./components/ModerationPage";
import { ProfileSetup } from "./components/ProfileSetup";
import { MonthCalendar } from "./components/MonthCalendar";
import { Quiz } from "./components/Quiz";
import { QuizResultsView } from "./components/QuizResultsView";
import { ReminderBar } from "./components/ReminderBar";
import { ScoutChat } from "./components/ScoutChat";
import { ScoutCheer, type Cheer } from "./components/ScoutCheer";
import { SyncNotice } from "./components/SyncNotice";
import { ShortlistView } from "./components/ShortlistView";
import { TaskList, type Task } from "./components/TaskList";
import { UnsavedProfileDialog } from "./components/UnsavedProfileDialog";
import { findRso } from "./data/rsos";
import { parseClasses, type ClassEntry } from "./lib/classes";
import { FOOTER_PAGES } from "./lib/footerPages";
import { todayAsDateString } from "./lib/dates";
import { NO_FILTERS, type ClubFilters, type SortOrder } from "./lib/clubSearch";
import { useClubs } from "./lib/clubsApi";
import { isQuizAnswers, isQuizResults, type Match, type QuizAnswers, type QuizResults } from "./lib/matching";
import {
  autoSaveDelay,
  draftMatchesEntry,
  mayInterview,
  parseShortlist,
  needsApplication,
  newShortlistEntry,
  type ShortlistDraft,
  type ShortlistEntry,
} from "./lib/shortlist";
import { EMPTY_PROFILE, cleanProfile, needsSetup, parseProfile, profilesEqual, type Profile } from "./lib/profile";
import { supabaseModerationApi } from "./lib/moderation";
import { supabase } from "./lib/supabaseClient";
import { parseSavedResume, type SavedResume } from "./lib/resume";
import { useTheme } from "./lib/theme";
import { startedNewThisVisit } from "./lib/firstVisit";
import { useStoredState } from "./lib/useStoredState";

function parseAnswers(value: unknown): QuizAnswers | null | undefined {
  return value === null || isQuizAnswers(value) ? value : undefined;
}

function parseQuizResults(value: unknown): QuizResults | null | undefined {
  return value === null || isQuizResults(value) ? value : undefined;
}

const moderationApi = supabase ? supabaseModerationApi(supabase) : null;

/** Whether the signed-in student is a moderator, which adds the Moderation tab. */
function useIsModerator(accountEmail: string | undefined): boolean {
  const [moderatorEmail, setModeratorEmail] = useState<string | null>(null);
  useEffect(() => {
    if (!accountEmail || !moderationApi) return;
    let cancelled = false;
    void moderationApi.isModerator().then((yes) => !cancelled && setModeratorEmail(yes ? accountEmail : null));
    return () => {
      cancelled = true;
    };
  }, [accountEmail]);
  return accountEmail !== undefined && moderatorEmail === accountEmail;
}

/** The signed-in student, when there is one (see AuthGate). */
export interface Account {
  email: string;
  onSignOut: () => Promise<void>;
  /** Deletes the account and everything in it; throws with a message to show if it fails. */
  onDeleteAccount: () => Promise<void>;
}

export default function App({ account }: { account?: Account }) {
  const [page, setPage] = useState<Page>("home");
  /** Where Back on a footer page (Credits, Privacy) returns to: the last page that isn't one. */
  const [pageBeforeFooter, setPageBeforeFooter] = useState<Page>("home");
  const [mapRsoId, setMapRsoId] = useState<string | null>(null);
  const { theme, toggleTheme } = useTheme();
  // Starts loading every database club right away, so shortlisted ones show up wherever they're used.
  const catalog = useClubs();
  // The resume's lines and AI fingerprints, saved to the account to rate shortlisted clubs.
  const [resume, setResume] = useStoredState<SavedResume | null>("rso-finder:resume", null, parseSavedResume);
  // Kept here so the search and filters are still set after visiting another tab.
  const [browseFilters, setBrowseFilters] = useState<ClubFilters>(NO_FILTERS);
  const [browseSort, setBrowseSort] = useState<SortOrder>("relevance");
  const [answers, setAnswers] = useStoredState<QuizAnswers | null>(
    "rso-finder:answers",
    null,
    parseAnswers,
  );
  // Saved so the matches show right away after a refresh, without running the AI again.
  const [quizResults, setQuizResults] = useStoredState<QuizResults | null>(
    "rso-finder:quiz-results",
    null,
    parseQuizResults,
  );
  // Stable, because matching restarts whenever the function it reports to changes.
  const saveQuizResults = useCallback((results: QuizResults) => setQuizResults(results), [setQuizResults]);
  const [shortlist, setShortlist] = useStoredState<ShortlistEntry[]>(
    "rso-finder:shortlist",
    [],
    parseShortlist,
  );
  // Decided once when the app opens: a student with no quiz or shortlist yet is greeted with "Hi", not "Welcome back".
  const [newThisVisit] = useState(() => startedNewThisVisit(account?.email ?? "", !answers && shortlist.length === 0));
  const [profile, setProfile] = useStoredState<Profile>("rso-finder:profile", EMPTY_PROFILE, parseProfile);
  // Profile edits not yet saved (null when not editing), and the page to open once the student
  // decides what to do with them.
  const [profileDraft, setProfileDraft] = useState<Profile | null>(null);
  const [pendingPage, setPendingPage] = useState<Page | null>(null);
  const isModerator = useIsModerator(account?.email);
  const [classes, setClasses] = useStoredState<ClassEntry[]>("rso-finder:classes", [], parseClasses);
  // Edits per club that haven't saved yet (notes mid-typing, or a date that needs fixing), kept here
  // so switching tabs doesn't lose them. They save on their own; see the effect below.
  const [drafts, setDrafts] = useState<Record<string, ShortlistDraft>>({});
  // When each club last saved, so its card can say "Saved".
  const [savedAt, setSavedAt] = useState<Record<string, number>>({});
  // Whether Scout's chat panel is open; Home's "Ask Scout" opens it too.
  const [chatOpen, setChatOpen] = useState(false);
  // Scout's pop-up when a club is shortlisted or joined.
  const [cheer, setCheer] = useState<Cheer | null>(null);
  const dismissCheer = useCallback(() => setCheer(null), []);

  function celebrate(message: string) {
    setCheer((current) => ({ id: (current?.id ?? 0) + 1, message }));
  }

  function clubName(rsoId: string) {
    return findRso(rsoId)?.name ?? "That club";
  }
  const hasUnsavedProfile = profileDraft !== null && !profilesEqual(profileDraft, profile);
  const hasUnsavedChanges = Object.keys(drafts).length > 0 || hasUnsavedProfile;

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    // Makes the browser ask "Leave site?" before a refresh or close loses unsaved edits.
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [hasUnsavedChanges]);

  const topPicks: Match[] | null = quizResults
    ? quizResults.picks.flatMap(({ rsoId, kind, reason }) => {
        const rso = findRso(rsoId);
        return rso ? [{ rso, kind, reason, score: 0 }] : [];
      })
    : null;
  const tasks: Task[] = shortlist.flatMap((entry) => {
    const rso = findRso(entry.rsoId);
    if (!rso) return [];
    const clubTasks: Task[] = [];
    if (needsApplication(rso)) clubTasks.push({ kind: "apply", rso, entry });
    if (mayInterview(rso) && (entry.status === "interview" || entry.interviewDone)) {
      clubTasks.push({ kind: "interview", rso, entry });
    }
    return clubTasks;
  });

  function isShortlisted(rsoId: string) {
    return shortlist.some((entry) => entry.rsoId === rsoId);
  }

  function addToShortlist(rsoId: string) {
    if (!isShortlisted(rsoId)) celebrate(`Nice pick! ${clubName(rsoId)} is on your shortlist.`);
    setShortlist((current) =>
      current.some((entry) => entry.rsoId === rsoId) ? current : [...current, newShortlistEntry(rsoId)],
    );
  }

  function updateEntry(rsoId: string, changes: Partial<ShortlistEntry>) {
    const before = shortlist.find((entry) => entry.rsoId === rsoId);
    if (changes.status === "joined" && before && before.status !== "joined") {
      celebrate(`You joined ${clubName(rsoId)}! Scout is so proud of you.`);
    }
    setShortlist((current) =>
      current.map((entry) => (entry.rsoId === rsoId ? { ...entry, ...changes } : entry)),
    );
  }

  function removeEntry(rsoId: string) {
    setShortlist((current) => current.filter((entry) => entry.rsoId !== rsoId));
    discardDraft(rsoId);
  }

  /** Applies `changes` to a club's draft, dropping the draft if it ends up matching what is saved. */
  function editDraft(rsoId: string, changes: Partial<ShortlistDraft>) {
    const entry = shortlist.find((e) => e.rsoId === rsoId);
    if (!entry) return;
    setDrafts((current) => {
      const { [rsoId]: existing, ...others } = current;
      const draft = { ...(existing ?? entry), ...changes };
      return draftMatchesEntry(draft, entry) ? others : { ...others, [rsoId]: draft };
    });
  }

  function saveDraft(rsoId: string) {
    const draft = drafts[rsoId];
    if (!draft) return;
    updateEntry(rsoId, draft);
    discardDraft(rsoId);
    setSavedAt((current) => ({ ...current, [rsoId]: Date.now() }));
  }

  // Shortlist edits save on their own: a status or date right away, notes once typing pauses, and
  // a date that fails validation not at all until it's fixed. The timer reads the newest saveDraft
  // through a ref, so other re-renders don't restart it.
  const latestSaveDraft = useRef(saveDraft);
  useEffect(() => {
    latestSaveDraft.current = saveDraft;
  });
  useEffect(() => {
    const today = todayAsDateString();
    const due = Object.entries(drafts).flatMap(([rsoId, draft]) => {
      const entry = shortlist.find((e) => e.rsoId === rsoId);
      const delay = entry ? autoSaveDelay(draft, entry, today) : null;
      return delay === null ? [] : [{ rsoId, delay }];
    });
    if (due.length === 0) return;
    const timer = setTimeout(
      () => due.forEach(({ rsoId }) => latestSaveDraft.current(rsoId)),
      Math.max(...due.map(({ delay }) => delay)),
    );
    return () => clearTimeout(timer);
  }, [drafts, shortlist]);

  function discardDraft(rsoId: string) {
    setDrafts((current) => {
      const { [rsoId]: _discarded, ...others } = current;
      return others;
    });
  }

  /**
   * Checking an application task marks the club Applied (un-checking: Interested).
   * Checking an interview task marks the interview done.
   */
  function toggleTask({ kind, rso }: Task, done: boolean) {
    const changes: Partial<ShortlistDraft> =
      kind === "apply" ? { status: done ? "applied" : "interested" } : { interviewDone: done };
    updateEntry(rso.id, changes);
    // Keep any unsaved draft in step, so saving it later doesn't undo the check.
    if (drafts[rso.id]) {
      setDrafts((current) => ({ ...current, [rso.id]: { ...current[rso.id], ...changes } }));
    }
  }

  /** Switches tabs, first asking about unsaved profile edits so they aren't lost by accident. */
  function openPage(target: Page) {
    if (target === page) return;
    if (page === "profile" && hasUnsavedProfile) {
      setPendingPage(target);
      return;
    }
    setProfileDraft(null);
    if (FOOTER_PAGES[target] && !FOOTER_PAGES[page]) setPageBeforeFooter(page);
    setPage(target);
  }

  function leaveProfile(saveFirst: boolean) {
    if (saveFirst && profileDraft) {
      setProfile(cleanProfile(profileDraft));
      celebrate("Profile saved!");
    }
    setProfileDraft(null);
    if (pendingPage && FOOTER_PAGES[pendingPage]) setPageBeforeFooter("profile");
    if (pendingPage) setPage(pendingPage);
    setPendingPage(null);
  }

  async function requestSignOut() {
    if (!account) return;
    if (hasUnsavedChanges && !window.confirm("You have unsaved changes. Sign out anyway and lose them?")) return;
    await account.onSignOut();
  }

  function showOnMap(rsoId: string) {
    setMapRsoId(rsoId);
    setPage("map");
  }

  /** Finishing the quiz always lands on the full results, wherever it was taken. */
  function submitQuiz(quizAnswers: QuizAnswers) {
    setAnswers(quizAnswers);
    setQuizResults(null);
    setPage("find");
  }

  function retakeQuiz() {
    setAnswers(null);
    setQuizResults(null);
    setPage("find");
  }

  // Right after creating an account, walk the student through their profile before anything else.
  if (account && needsSetup(profile)) {
    return (
      <ProfileSetup
        profile={profile}
        resume={resume}
        onResumeChange={setResume}
        onFinish={(finished) => {
          setProfile(finished);
          setPage("home");
          celebrate(finished.name ? `Welcome, ${finished.name.split(" ")[0]}!` : "Welcome to RSO Finder!");
        }}
      />
    );
  }

  return (
    <div className="rso-app">
      <header className="top-bar">
        <div className="brand">
          <Mascot size={34} />
          <span className="brand-mark">RSO</span>
          <span className="brand-word">Finder</span>
        </div>
        <div className="top-actions">
          <AppNav page={page} shortlistCount={shortlist.length} onSelect={openPage} showModeration={isModerator} />
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          {account && (
            <button
              type="button"
              className="theme-toggle"
              onClick={() => void requestSignOut()}
              aria-label="Sign out"
              title={`Sign out of ${account.email}`}
            >
              <LogOut size={18} />
            </button>
          )}
        </div>
      </header>

      <ScoutCheer cheer={cheer} onDone={dismissCheer} />
      {account && (
        <ScoutChat
          open={chatOpen}
          onOpenChange={setChatOpen}
          catalogReady={catalog.status === "ready"}
          isShortlisted={isShortlisted}
          onShortlist={addToShortlist}
          onViewShortlist={() => openPage("shortlist")}
          onShowOnMap={showOnMap}
        />
      )}
      {account && <SyncNotice />}
      {pendingPage && (
        <UnsavedProfileDialog
          onSave={() => leaveProfile(true)}
          onDiscard={() => leaveProfile(false)}
          onKeepEditing={() => setPendingPage(null)}
        />
      )}
      {page !== "schedule" && <ReminderBar shortlist={shortlist} onOpenSchedule={() => openPage("schedule")} />}

      <main>
        {page === "home" && (
          <HomePage
            answers={answers}
            profile={profile}
            topPicks={topPicks}
            shortlist={shortlist}
            newThisVisit={newThisVisit}
            onTakeQuiz={() => openPage("find")}
            onBrowse={() => openPage("browse")}
            onAskScout={account ? () => setChatOpen(true) : undefined}
            onRetakeQuiz={retakeQuiz}
            onSeeMatches={() => openPage("find")}
            onOpenShortlist={() => openPage("shortlist")}
            onOpenSchedule={() => openPage("schedule")}
          />
        )}

        {page === "find" && !answers && <Quiz onSubmit={submitQuiz} profile={profile} />}

        {page === "find" && answers && (
          <QuizResultsView
            answers={answers}
            profile={profile}
            results={quizResults}
            onResults={saveQuizResults}
            catalogStatus={catalog.status}
            onRetryCatalog={catalog.retry}
            onRetake={retakeQuiz}
            isShortlisted={isShortlisted}
            onShortlist={addToShortlist}
            onViewShortlist={() => openPage("shortlist")}
            onShowOnMap={showOnMap}
          />
        )}

        {page === "browse" && (
          <BrowsePage
            filters={browseFilters}
            onFiltersChange={setBrowseFilters}
            sort={browseSort}
            onSortChange={setBrowseSort}
            shortlist={{ isShortlisted, onShortlist: addToShortlist, onViewShortlist: () => openPage("shortlist") }}
          />
        )}

        {page === "shortlist" && (
          <ShortlistView
            entries={shortlist}
            drafts={drafts}
            onEdit={editDraft}
            savedAt={savedAt}
            onDiscard={discardDraft}
            onRemove={removeEntry}
            onShowOnMap={showOnMap}
            onFindRsos={() => openPage("find")}
            catalogStatus={catalog.status}
            onRetryCatalog={catalog.retry}
            resume={resume}
            onAddResume={() => openPage("profile")}
          />
        )}

        {page === "schedule" && (
          <section className="results schedule-page">
            <TaskList tasks={tasks} onToggle={toggleTask} />
            <ClassSchedule classes={classes} onChange={setClasses} />
            <MonthCalendar entries={shortlist} classes={classes} />
          </section>
        )}
        {page === "profile" && (
          <ProfilePage
            profile={profile}
            draft={profileDraft}
            onDraftChange={setProfileDraft}
            onSave={setProfile}
            accountEmail={account?.email}
            onSignOut={account ? () => void requestSignOut() : undefined}
            onDeleteAccount={account?.onDeleteAccount}
            resume={resume}
            onResumeChange={setResume}
          />
        )}
        {page === "moderation" && isModerator && moderationApi && <ModerationPage api={moderationApi} />}
        {page === "map" && (
          <CampusMap selectedRsoId={mapRsoId} onSelect={setMapRsoId} shortlist={shortlist} />
        )}
        {page === "credits" && <CreditsPage onBack={() => openPage(pageBeforeFooter)} />}
        {page === "privacy" && <PrivacyPage onBack={() => openPage(pageBeforeFooter)} />}
      </main>

      <footer className="app-footer">
        <button type="button" className="btn-link" onClick={() => openPage("credits")}>
          Credits
        </button>
        <button type="button" className="btn-link" onClick={() => openPage("privacy")}>
          Privacy
        </button>
        <span aria-hidden="true">·</span>
        <span>Club info from OneIllinois · Map © OpenStreetMap contributors</span>
      </footer>
    </div>
  );
}
