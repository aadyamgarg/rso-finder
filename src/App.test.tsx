import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import App, { type Account } from "./App";
import { todayAsDateString } from "./lib/dates";
import { addToCatalog, findRso } from "./data/rsos";
import { newShortlistEntry } from "./lib/shortlist";

// The quiz's AI matching needs a 23 MB model and the live database, so the tests stand in for both:
// the model returns blank vectors, and the database answers with the 20 hand-checked clubs.
// A fingerprint the size the real model makes, one per text.
vi.mock("./lib/textModel", () => ({
  MODEL_ID: "test-model",
  embedTexts: async (texts: string[]) => texts.map(() => Array.from({ length: 384 }, () => 0.01)),
}));
vi.mock("./lib/clubsApi", async (importOriginal) => {
  const career = { acm: 0.6, wcs: 0.55, swe: 0.5, ibc: 0.4, ipo: 0.35, munuiuc: 0.3, gmt: 0.25 };
  const project = { solar: 0.6, iris: 0.5, pottedmeat: 0.2 };
  const social = {
    photo: 0.5, bhangra: 0.45, isa: 0.4, csa: 0.35, circlek: 0.3, iub: 0.3, clubvb: 0.25, clubsoccer: 0.2,
    forensics: 0.2, quiz: 0.15,
  };
  const similarities = [
    ...Object.entries(career).map(([slug, major]) => ({ slug, kind: "career", major, hobby: 0.1 })),
    ...Object.entries(project).map(([slug, major]) => ({ slug, kind: "project", major, hobby: 0.2 })),
    ...Object.entries(social).map(([slug, hobby]) => ({ slug, kind: "social", major: 0.1, hobby })),
  ];
  return {
    ...(await importOriginal<typeof import("./lib/clubsApi")>()),
    useClubs: () => ({ status: "ready", clubs: [], retry: () => {} }),
    fetchQuizSimilarities: async () => similarities,
    // Line 0 is about robotics, line 1 about dance: IRIS is a top fit for the first, Bhangra an average one.
    fetchResumeValue: async (_vectors: number[][], slugs: string[]) =>
      slugs.map((slug) => (slug === "iris"
        ? { slug, lineIndex: 0, percentile: 0.97 }
        : { slug, lineIndex: 1, percentile: 0.5 })),
  };
});

/** A signed-in account for App, with sign-out and delete doing nothing unless a test passes its own. */
function signedIn(email: string, overrides: Partial<Account> = {}): Account {
  return { email, onSignOut: async () => {}, onDeleteAccount: async () => {}, ...overrides };
}

function openTab(name: RegExp) {
  return within(screen.getByRole("navigation", { name: "Main" })).getByRole("button", { name });
}

function shortlistTab() {
  return openTab(/shortlist/i);
}

/** Answers the required questions (and any extra ones in `more`), submits, and waits for the matches. */
async function answerQuiz(user: ReturnType<typeof userEvent.setup>, more: () => Promise<void> = async () => {}) {
  await user.selectOptions(screen.getByLabelText(/what's your major/i), "Computer Science");
  await user.click(screen.getByRole("button", { name: /^photography$/i }));
  await user.click(screen.getByRole("button", { name: /regularly involved/i }));
  await more();
  await user.click(screen.getByRole("button", { name: /find my rsos/i }));
  await screen.findByRole("heading", { name: /your top 3/i });
}

async function takeQuiz(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /start the quiz/i }));
  await answerQuiz(user);
}

describe("RSO Finder", () => {
  test("a saved profile survives a refresh, fills in the quiz, and greets you by name", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await user.click(openTab(/profile/i));
    await user.click(screen.getByRole("button", { name: /add your details/i }));
    await user.type(screen.getByLabelText(/^name$/i), "  Jordan ");
    await user.selectOptions(screen.getByLabelText(/^major$/i), "Computer Science");
    await user.selectOptions(screen.getByLabelText(/^year$/i), "Freshman");
    await user.click(screen.getByRole("button", { name: /^photography$/i }));
    await user.click(screen.getByRole("button", { name: /save profile/i }));
    expect(screen.getByText(/^profile saved\.$/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Jordan's profile" })).toBeInTheDocument();

    unmount();
    render(<App />);
    await user.click(openTab(/profile/i));
    expect(screen.getByText("Freshman")).toBeInTheDocument();
    expect(screen.getByText("Photography")).toBeInTheDocument();

    await user.click(openTab(/home/i));
    await user.click(screen.getByRole("button", { name: /start the quiz/i }));
    expect(screen.getByLabelText(/what's your major/i)).toHaveValue("Computer Science");
    expect(screen.getByRole("button", { name: /^photography$/i })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: /regularly involved/i }));
    await user.click(screen.getByRole("button", { name: /find my rsos/i }));
    await screen.findByRole("heading", { name: /your top 3/i });
    await user.click(openTab(/home/i));
    // Still the visit they started as a new student, so it's "Hi", not "Welcome back".
    expect(screen.getByRole("heading", { name: "Hi, Jordan!" })).toBeInTheDocument();

    // Closing the tab and coming back later is a new visit.
    unmount();
    sessionStorage.clear();
    render(<App />);
    expect(screen.getByRole("heading", { name: "Welcome back, Jordan!" })).toBeInTheDocument();
  });

  test("leaving the Profile tab with unsaved edits asks first: keep editing, save, or discard", async () => {
    const user = userEvent.setup();
    localStorage.setItem("rso-finder:profile", JSON.stringify({ name: "Sam", major: "Finance", hobbies: [], interests: [] }));
    render(<App />);
    await user.click(openTab(/profile/i));
    await user.click(screen.getByRole("button", { name: /edit profile/i }));
    await user.clear(screen.getByLabelText(/^name$/i));
    await user.type(screen.getByLabelText(/^name$/i), "Alex");

    // Keep editing: stays on the form with the edit still there.
    await user.click(openTab(/schedule/i));
    const dialog = screen.getByRole("dialog", { name: /unsaved profile changes/i });
    await user.click(within(dialog).getByRole("button", { name: /keep editing/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^name$/i)).toHaveValue("Alex");

    // Discard: leaves, and the saved name is unchanged.
    await user.click(openTab(/schedule/i));
    await user.click(screen.getByRole("button", { name: /discard changes/i }));
    await user.click(openTab(/profile/i));
    expect(screen.getByRole("heading", { name: "Sam's profile" })).toBeInTheDocument();

    // Save: leaves, and the new name is kept.
    await user.click(screen.getByRole("button", { name: /edit profile/i }));
    await user.clear(screen.getByLabelText(/^name$/i));
    await user.type(screen.getByLabelText(/^name$/i), "Alex");
    await user.click(openTab(/schedule/i));
    await user.click(screen.getByRole("button", { name: /save changes/i }));
    await user.click(openTab(/profile/i));
    expect(screen.getByRole("heading", { name: "Alex's profile" })).toBeInTheDocument();
  });

  test("an edit that's undone doesn't trigger the warning", async () => {
    const user = userEvent.setup();
    localStorage.setItem("rso-finder:profile", JSON.stringify({ name: "Sam", hobbies: [], interests: [] }));
    render(<App />);
    await user.click(openTab(/profile/i));
    await user.click(screen.getByRole("button", { name: /edit profile/i }));
    await user.click(screen.getByRole("button", { name: /^photography$/i }));
    await user.click(screen.getByRole("button", { name: /^photography$/i }));
    await user.click(openTab(/schedule/i));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("the footer's Credits link opens the Credits page, and the phone menu says you're on it", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(within(screen.getByRole("contentinfo")).getByRole("button", { name: "Credits" }));
    expect(screen.getByRole("heading", { name: "Credits" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /oneillinois club directory/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^menu/i })).toHaveTextContent("Credits");
  });

  test("Privacy opens from the footer, and Back still returns to the page before Credits and Privacy", async () => {
    const user = userEvent.setup();
    render(<App />);
    const footer = () => within(screen.getByRole("contentinfo"));
    await user.click(openTab(/schedule/i));
    await user.click(footer().getByRole("button", { name: "Credits" }));
    await user.click(footer().getByRole("button", { name: "Privacy" }));
    expect(screen.getByRole("heading", { name: "Privacy" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^menu/i })).toHaveTextContent("Privacy");
    await user.click(screen.getAllByRole("button", { name: "Back" })[0]);
    expect(openTab(/schedule/i)).toHaveClass("tab-active");
  });

  test("Back on the Credits page returns to the page you were on", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(openTab(/schedule/i));
    await user.click(within(screen.getByRole("contentinfo")).getByRole("button", { name: "Credits" }));
    await user.click(screen.getAllByRole("button", { name: "Back" })[0]);
    expect(screen.queryByRole("heading", { name: "Credits" })).not.toBeInTheDocument();
    expect(openTab(/schedule/i)).toHaveClass("tab-active");
  });

  test("the phone menu lists every page with its name and closes after picking one", async () => {
    const user = userEvent.setup();
    render(<App />);
    const menuButton = screen.getByRole("button", { name: /^menu/i });
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    await user.click(menuButton);
    const menu = screen.getByRole("navigation", { name: "Menu" });
    expect(within(menu).getAllByRole("button")).toHaveLength(7);
    expect(within(menu).queryByRole("button", { name: /^resume/i })).not.toBeInTheDocument();
    expect(within(menu).getByRole("button", { name: /schedule.*deadlines, interviews, and classes/i })).toBeInTheDocument();
    await user.click(within(menu).getByRole("button", { name: /^profile/i }));
    expect(screen.queryByRole("navigation", { name: "Menu" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Your profile" })).toBeInTheDocument();
  });

  test("an empty profile shows the resume with Add your details, and the form has a single Save button", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(openTab(/profile/i));
    expect(screen.getByRole("heading", { name: "Resume" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save resume" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /add your details/i }));
    // While editing, the resume is out of the way, so "Save profile" is the only Save.
    expect(screen.queryByRole("heading", { name: "Resume" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^save/i }).map((button) => button.textContent?.trim())).toEqual(["Save profile"]);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { name: "Resume" })).toBeInTheDocument();
  });

  test("editing a profile and cancelling keeps what was saved", async () => {
    const user = userEvent.setup();
    localStorage.setItem("rso-finder:profile", JSON.stringify({ name: "Sam", major: "Finance", hobbies: [], interests: [] }));
    render(<App />);
    await user.click(openTab(/profile/i));
    await user.click(screen.getByRole("button", { name: /edit profile/i }));
    expect(screen.getByRole("button", { name: /save profile/i })).toBeDisabled();
    await user.clear(screen.getByLabelText(/^name$/i));
    await user.type(screen.getByLabelText(/^name$/i), "Alex");
    await user.click(screen.getByRole("button", { name: /cancel/i }));
    expect(screen.getByRole("heading", { name: "Sam's profile" })).toBeInTheDocument();
    expect(screen.getByText("Finance")).toBeInTheDocument();
  });

  test("the quiz gives a career, a project, and a hobby pick from the major and hobbies, each with a reason", async () => {
    const user = userEvent.setup();
    render(<App />);
    await takeQuiz(user);

    const [career, project, social] = screen.getAllByRole("article").slice(0, 3);
    expect(career).toHaveAccessibleName("ACM@UIUC");
    expect(career).toHaveTextContent(/career pick.*builds skills for your computer science major/i);
    expect(project).toHaveAccessibleName("Illini Solar Car");
    expect(project).toHaveTextContent(/project pick.*members build something together/i);
    expect(social).toHaveAccessibleName("Flashpoint Photography Club");
    expect(social).toHaveTextContent(/hobby & social pick.*matches your love of photography/i);
    expect(screen.getByRole("heading", { name: /more clubs you might like/i })).toBeInTheDocument();
  });

  test("answering 'working on projects' puts the project pick first", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /start the quiz/i }));
    await answerQuiz(user, () => user.click(screen.getByRole("button", { name: /working on projects/i })));
    expect(screen.getAllByRole("article")[0]).toHaveAccessibleName("Illini Solar Car");
  });

  test("Show more adds more clubs to the list", async () => {
    const user = userEvent.setup();
    render(<App />);
    await takeQuiz(user);
    const before = screen.getAllByRole("article").length;
    await user.click(screen.getByRole("button", { name: /show more/i }));
    expect(screen.getAllByRole("article").length).toBeGreaterThan(before);
  });

  test("the Find button stays disabled until a major, a hobby, and a commitment are picked", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /start the quiz/i }));
    const findButton = screen.getByRole("button", { name: /find my rsos/i });
    expect(findButton).toBeDisabled();
    expect(screen.getByText(/to continue, pick your major, at least one hobby, and how involved/i)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/what's your major/i), "Finance");
    await user.type(screen.getByLabelText(/other hobbies/i), "birdwatching");
    expect(findButton).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /just exploring/i }));
    expect(findButton).toBeEnabled();
  });

  test("shortlist 5 clubs, set a status, and it survives a refresh", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await takeQuiz(user);

    const shortlistButtons = screen.getAllByRole("button", { name: /^shortlist /i });
    expect(shortlistButtons.length).toBeGreaterThanOrEqual(5);
    for (const button of shortlistButtons.slice(0, 5)) {
      await user.click(button);
    }

    await user.click(shortlistTab());
    const cards = screen.getAllByRole("article");
    expect(cards).toHaveLength(5);

    const firstCard = cards[0];
    const clubName = within(firstCard).getByRole("heading").textContent!;
    await user.click(within(firstCard).getByText(/how to apply/i));
    expect(within(firstCard).getAllByText(/open|application|interview|audition/i, { selector: ".selectivity-badge" })[0]).toBeVisible();
    await user.selectOptions(within(firstCard).getByLabelText(/status/i), "applied");
    await user.type(within(firstCard).getByLabelText(/notes/i), "Submitted Oct 6");
    // No Save button: notes save once typing pauses.
    expect(within(firstCard).queryByRole("button", { name: /^save$/i })).not.toBeInTheDocument();
    expect(await within(firstCard).findByText("Saved", {}, { timeout: 3000 })).toBeInTheDocument();

    // Simulate refreshing the page: throw the app away and start a new one.
    unmount();
    render(<App />);
    await user.click(shortlistTab());

    const savedCard = screen.getByRole("article", { name: clubName });
    expect(within(savedCard).getByLabelText(/status/i)).toHaveValue("applied");
    expect(within(savedCard).getByLabelText(/notes/i)).toHaveValue("Submitted Oct 6");
    expect(screen.getAllByRole("article")).toHaveLength(5);
  });

  test("removing a club asks first and then takes it off the shortlist", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<App />);
    await takeQuiz(user);
    await user.click(screen.getAllByRole("button", { name: /^shortlist /i })[0]);
    await user.click(shortlistTab());

    await user.click(screen.getByRole("button", { name: /remove/i }));
    expect(confirmSpy).toHaveBeenCalled();
    expect(screen.getByText(/no clubs on your shortlist yet/i)).toBeInTheDocument();
    confirmSpy.mockRestore();
  });

  test("the shortlist shows a helpful empty state", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(shortlistTab());
    expect(screen.getByText(/no clubs on your shortlist yet/i)).toBeInTheDocument();
  });

  test("a new status saves right away and survives a refresh", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await takeQuiz(user);
    await user.click(screen.getByRole("button", { name: /shortlist women in computer science/i }));
    await user.click(shortlistTab());
    await user.selectOptions(screen.getByLabelText(/status/i), "joined");
    expect(await screen.findByText("Saved")).toBeInTheDocument();

    unmount();
    render(<App />);
    await user.click(shortlistTab());
    expect(screen.getByLabelText(/status/i)).toHaveValue("joined");
  });

  test("notes save after a pause in typing, even when you switch tabs right away", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await takeQuiz(user);
    await user.click(screen.getByRole("button", { name: /shortlist women in computer science/i }));
    await user.click(shortlistTab());
    await user.type(screen.getByLabelText(/notes/i), "Info session Thursday");
    expect(screen.getByText("Saving…")).toBeInTheDocument();
    await user.click(openTab(/home/i));
    await waitFor(() => expect(localStorage.getItem("rso-finder:shortlist")).toContain("Info session Thursday"), { timeout: 3000 });

    unmount();
    render(<App />);
    await user.click(shortlistTab());
    expect(screen.getByLabelText(/notes/i)).toHaveValue("Info session Thursday");
  });

  test("Undo changes puts back a date that couldn't be saved", async () => {
    const user = userEvent.setup();
    render(<App />);
    await takeQuiz(user);
    await user.click(screen.getByRole("button", { name: /shortlist women in computer science/i }));
    await user.click(shortlistTab());
    fireEvent.change(screen.getByLabelText(/application deadline/i), { target: { value: "2020-01-01" } });
    await user.click(screen.getByRole("button", { name: /undo changes/i }));
    expect(screen.getByLabelText(/application deadline/i)).toHaveValue("");
    expect(screen.queryByText(/deadline can't be in the past/i)).not.toBeInTheDocument();
  });

  test("checking an application task marks the club Applied, and un-checking undoes it", async () => {
    const user = userEvent.setup();
    render(<App />);
    await takeQuiz(user);
    // WCS needs an application; ACM is open to join, so it should get no task.
    await user.click(screen.getByRole("button", { name: /shortlist women in computer science/i }));
    await user.click(screen.getByRole("button", { name: /shortlist acm/i }));

    await user.click(openTab(/schedule/i));
    expect(screen.queryByText(/apply to acm/i)).not.toBeInTheDocument();
    const task = screen.getByRole("checkbox", { name: /apply to women in computer science/i });
    expect(task).not.toBeChecked();
    await user.click(task);
    expect(task).toBeChecked();

    await user.click(shortlistTab());
    const card = screen.getByRole("article", { name: /women in computer science/i });
    expect(within(card).getByLabelText(/status/i)).toHaveValue("applied");

    await user.click(openTab(/schedule/i));
    await user.click(screen.getByRole("checkbox", { name: /apply to women in computer science/i }));
    await user.click(shortlistTab());
    expect(within(screen.getByRole("article", { name: /women in computer science/i })).getByLabelText(/status/i)).toHaveValue("interested");
  });

  test("a past deadline shows an error and isn't saved", async () => {
    const user = userEvent.setup();
    render(<App />);
    await takeQuiz(user);
    await user.click(screen.getByRole("button", { name: /shortlist women in computer science/i }));
    await user.click(shortlistTab());

    fireEvent.change(screen.getByLabelText(/application deadline/i), { target: { value: "2020-01-01" } });
    expect(screen.getByText(/deadline can't be in the past/i)).toBeInTheDocument();
    expect(screen.getByText(/not saved: fix the date/i)).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(localStorage.getItem("rso-finder:shortlist")).not.toContain("2020-01-01");
  });

  test("Scout cheers you on through the quiz, changing what it says as you answer", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /start the quiz/i }));
    expect(screen.getByText(/start by telling me your major/i)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/what's your major/i), "Computer Science");
    expect(screen.getByText(/ooh, computer science! now, what do you do for fun\?/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^photography$/i }));
    expect(screen.getByText(/last one: how involved/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /regularly involved/i }));
    expect(screen.getByText(/all set!/i)).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: /scout the white squirrel, cheering/i }).length).toBeGreaterThan(0);
  });

  test("Scout pops up to celebrate shortlisting a club, and again when you join it", async () => {
    const user = userEvent.setup();
    render(<App />);
    await takeQuiz(user);
    await user.click(screen.getByRole("button", { name: /shortlist women in computer science/i }));
    expect(screen.getByText(/nice pick! women in computer science \(wcs\) is on your shortlist/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText(/nice pick!/i)).not.toBeInTheDocument();

    await user.click(shortlistTab());
    await user.selectOptions(screen.getByLabelText(/status/i), "joined");
    expect(await screen.findByText(/you joined women in computer science \(wcs\)!/i)).toBeInTheDocument();
  });

  test("the interview date only appears once the status is Interview", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      "rso-finder:shortlist",
      JSON.stringify([{ rsoId: "solar", status: "interested", deadline: "", interviewDate: "", notes: "" }]),
    );
    render(<App />);
    await user.click(shortlistTab());

    const status = screen.getByLabelText(/status/i);
    expect(within(status).queryByRole("option", { name: "Interview" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/interview date/i)).not.toBeInTheDocument();

    await user.selectOptions(status, "applied");
    await user.selectOptions(status, "interview");
    expect(screen.getByLabelText(/interview date/i)).toBeInTheDocument();
  });

  test("an interview shows up as a task, and checking it off asks for the result", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      "rso-finder:shortlist",
      JSON.stringify([{ rsoId: "wcs", status: "applied", deadline: "", notes: "" }]),
    );
    render(<App />);
    await user.click(shortlistTab());

    await user.selectOptions(screen.getByLabelText(/status/i), "interview");
    fireEvent.change(screen.getByLabelText(/interview date/i), { target: { value: "2099-03-04" } });
    fireEvent.change(screen.getByLabelText(/interview time/i), { target: { value: "16:30" } });
    await screen.findByText("Saved");

    await user.click(openTab(/schedule/i));
    const task = screen.getByRole("checkbox", { name: /interview with women in computer science/i });
    expect(screen.getByText(/4:30 PM/)).toBeInTheDocument();
    await user.click(task);
    expect(task).toBeChecked();

    await user.click(shortlistTab());
    expect(screen.getByText(/interview done: set the status to joined or rejected/i)).toBeInTheDocument();
  });

  test("shortlisted clubs' meetings show on the calendar right away, clubs without a time are named, and months flip", async () => {
    const user = userEvent.setup();
    // Most database clubs don't list a meeting time.
    addToCatalog([{ ...findRso("solar")!, id: "chess-club", name: "Chess Club", meetingDay: null, meetingTime: null }]);
    localStorage.setItem("rso-finder:shortlist", JSON.stringify([newShortlistEntry("solar"), newShortlistEntry("chess-club")]));
    render(<App />);
    await user.click(openTab(/schedule/i));

    // Solar Car is only shortlisted (not joined), and its meetings show, faded, with no switch to find.
    expect(screen.queryByRole("button", { name: "Potential" })).not.toBeInTheDocument();
    const meetings = screen.getAllByText("Illini Solar Car", { selector: ".event-label" });
    expect(meetings.length).toBeGreaterThanOrEqual(4);
    expect(meetings[0].closest(".event")).toHaveClass("event-tentative");
    expect(screen.getByText(/1 club on your shortlist doesn't list a meeting time.*: chess club\./i)).toBeInTheDocument();

    const title = screen.getByRole("heading", { level: 3, name: /\d{4}/ });
    const before = title.textContent;
    await user.click(screen.getByRole("button", { name: /next month/i }));
    expect(title.textContent).not.toBe(before);
    await user.click(screen.getByRole("button", { name: /today/i }));
    expect(title.textContent).toBe(before);
  });

  test("adding a class that overlaps a joined club's meeting marks a clash, and the class survives a refresh", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      "rso-finder:shortlist",
      JSON.stringify([{ rsoId: "solar", status: "joined", deadline: "", notes: "" }]),
    );
    const { unmount } = render(<App />);
    await user.click(openTab(/schedule/i));

    await user.click(screen.getByRole("button", { name: /add class/i }));
    expect(screen.getByText(/give the class a name/i)).toBeInTheDocument();
    expect(screen.getByText(/pick at least one day/i)).toBeInTheDocument();

    // Solar Car meets Thursdays 7:00–9:00 PM.
    await user.type(screen.getByLabelText(/class name/i), "CHEM 102");
    fireEvent.change(screen.getByLabelText(/starts/i), { target: { value: "18:30" } });
    fireEvent.change(screen.getByLabelText(/ends/i), { target: { value: "19:30" } });
    await user.click(screen.getByRole("button", { name: "Thu" }));
    await user.click(screen.getByRole("button", { name: /add class/i }));

    expect(screen.getByText(/added chem 102/i)).toHaveAttribute("role", "status");
    expect(screen.getAllByRole("button", { name: /has a clash/i }).length).toBeGreaterThanOrEqual(4);
    await user.click(screen.getAllByRole("button", { name: /has a clash/i })[0]);
    expect(screen.getByText(/clashes with illini solar car meeting/i)).toBeInTheDocument();
    expect(screen.getByText(/clashes with chem 102/i)).toBeInTheDocument();

    unmount();
    render(<App />);
    await user.click(openTab(/schedule/i));
    expect(screen.getByText("CHEM 102", { selector: ".class-name" })).toBeInTheDocument();
  });

  test("a clash with a shortlisted club is listed above the calendar and marked on it", async () => {
    const user = userEvent.setup();
    localStorage.setItem("rso-finder:shortlist", JSON.stringify([newShortlistEntry("solar")]));
    localStorage.setItem(
      "rso-finder:classes",
      JSON.stringify([{ id: "chem", name: "CHEM 102", days: ["Thursday"], start: "18:30", end: "19:30" }]),
    );
    render(<App />);
    await user.click(openTab(/schedule/i));

    const summary = screen.getByRole("region", { name: /clashes with your classes/i });
    expect(summary).toHaveTextContent(/1 clash with your classes/i);
    expect(summary).toHaveTextContent(/chem 102 \(thu 6:30 pm–7:30 pm\) overlaps the illini solar car meeting/i);
    expect(within(summary).getByText("Shortlisted")).toBeInTheDocument();

    expect(screen.getAllByRole("button", { name: /has a clash/i }).length).toBeGreaterThanOrEqual(4);
    expect(within(summary).queryByRole("button")).not.toBeInTheDocument();
  });

  test("with classes but no clashes, the calendar says so", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      "rso-finder:classes",
      JSON.stringify([{ id: "chem", name: "CHEM 102", days: ["Thursday"], start: "09:00", end: "09:50" }]),
    );
    render(<App />);
    await user.click(openTab(/schedule/i));
    expect(screen.getByText(/no clashes: none of your clubs' meetings overlap your classes/i)).toBeInTheDocument();
  });

  test("Show on map opens the Map tab with that club's building", async () => {
    const user = userEvent.setup();
    const siebel = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { name: "Siebel Center for Computer Science" },
          geometry: {
            type: "Polygon",
            coordinates: [[[-88.2275, 40.1138], [-88.2265, 40.1138], [-88.2265, 40.1132], [-88.2275, 40.1138]]],
          },
        },
      ],
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(siebel))));
    render(<App />);
    await takeQuiz(user);

    await user.click(screen.getByRole("heading", { name: "ACM@UIUC" }));
    const acmDetails = screen.getByRole("dialog", { name: "ACM@UIUC" });
    await user.click(within(acmDetails).getByRole("button", { name: /show on map/i }));

    expect(openTab(/map/i)).toHaveClass("tab-active");
    expect(screen.getByRole("button", { name: /ACM@UIUC/, pressed: true })).toBeInTheDocument();
    expect(await screen.findByText(/meets at Siebel Center 1404/i)).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  test("results stay short until a club is clicked, then a pop-up shows its details", async () => {
    const user = userEvent.setup();
    render(<App />);
    await takeQuiz(user);
    expect(screen.queryByRole("button", { name: /fun fact/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("heading", { name: "ACM@UIUC" }));
    const details = screen.getByRole("dialog", { name: "ACM@UIUC" });
    expect(within(details).getByRole("button", { name: /fun fact/i })).toBeInTheDocument();
    expect(within(details).getByRole("link", { name: /website/i })).toHaveAttribute("href", "https://acm.illinois.edu/");

    await user.click(within(details).getByRole("button", { name: /close/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("the theme starts from the computer's setting", () => {
    const prefersDark = (query: string) =>
      ({ matches: query.includes("dark"), addEventListener: vi.fn(), removeEventListener: vi.fn() }) as unknown as MediaQueryList;
    vi.stubGlobal("matchMedia", vi.fn(prefersDark));
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByRole("button", { name: /switch to light mode/i })).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  test("the sun/moon button switches the theme for this visit only", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    expect(document.documentElement.dataset.theme).toBe("light");

    await user.click(screen.getByRole("button", { name: /switch to dark mode/i }));
    expect(document.documentElement.dataset.theme).toBe("dark");

    unmount();
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  test("changing the device's setting switches the theme, even after using the button", async () => {
    let deviceDark = false;
    const listeners = new Set<() => void>();
    const device = {
      get matches() {
        return deviceDark;
      },
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    } as unknown as MediaQueryList;
    vi.stubGlobal("matchMedia", vi.fn(() => device));
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: /switch to dark mode/i }));
    expect(document.documentElement.dataset.theme).toBe("dark");

    deviceDark = true;
    act(() => listeners.forEach((listener) => listener()));
    deviceDark = false;
    act(() => listeners.forEach((listener) => listener()));
    expect(document.documentElement.dataset.theme).toBe("light");
    vi.unstubAllGlobals();
  });

  test("a resume added in Profile rates each shortlisted club, quoting the line it builds on", async () => {
    localStorage.setItem("rso-finder:shortlist", JSON.stringify([newShortlistEntry("iris"), newShortlistEntry("bhangra")]));
    const user = userEvent.setup();
    render(<App />);

    await user.click(shortlistTab());
    expect(screen.getByText(/add your resume to see how well each club builds/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /add resume in profile/i }));
    await user.type(
      screen.getByLabelText(/paste your resume text/i),
      "Built an autonomous rover for a robotics competition\nLead dancer in a bhangra team",
    );
    await user.click(screen.getByRole("button", { name: "Save resume" }));
    expect(await screen.findByText(/resume saved!/i)).toBeInTheDocument();

    await user.click(shortlistTab());
    const iris = screen.getByRole("article", { name: "Illinois Robotics in Space" });
    expect(await within(iris).findByRole("img", { name: "5 out of 5 stars" })).toBeInTheDocument();
    expect(within(iris).getByText(/builds on: "built an autonomous rover for a robotics competition"/i)).toBeInTheDocument();
    const bhangra = screen.getByRole("article", { name: "Illini Bhangra" });
    expect(within(bhangra).getByRole("img", { name: "2 out of 5 stars" })).toBeInTheDocument();
    expect(screen.queryByText(/add your resume to see/i)).not.toBeInTheDocument();
  });

  test("the quiz goes straight to the full matches, and Home shows the saved results after a refresh", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await takeQuiz(user);
    expect(screen.getByRole("heading", { name: /your matches/i })).toBeInTheDocument();

    // A refresh is still the first visit: Scout says hi rather than welcoming them back.
    unmount();
    render(<App />);
    expect(screen.getByRole("heading", { name: "Hi there!" })).toBeInTheDocument();
    expect(screen.getByText(/based on computer science · photography/i)).toBeInTheDocument();
    expect(screen.getByText("Career pick")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /see all matches/i }));
    // Saved results show right away, without matching again.
    expect(screen.getByRole("heading", { name: /your top 3/i })).toBeInTheDocument();
  });

  test("a first-time visitor's Home offers the quiz or browsing, and each opens its page", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole("heading", { name: /find your people/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /how do you want to start/i })).toBeInTheDocument();
    // The quiz itself lives only on Find, not on Home.
    expect(screen.queryByRole("heading", { name: /your matches/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /browse clubs/i }));
    expect(await screen.findByRole("heading", { name: /browse all clubs/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Home" }));
    await user.click(screen.getByRole("button", { name: /start the quiz/i }));
    await answerQuiz(user);
    expect(screen.getByRole("heading", { name: /your matches/i })).toBeInTheDocument();
  });

  test("a returning visitor with answers from the old quiz still sees their shortlist and deadlines on Home", () => {
    const inThreeDays = new Date();
    inThreeDays.setDate(inThreeDays.getDate() + 3);
    const deadline = todayAsDateString(inThreeDays);
    localStorage.setItem(
      "rso-finder:answers",
      JSON.stringify({ interests: ["tech"], timePrefs: [], commitment: "moderate" }),
    );
    localStorage.setItem(
      "rso-finder:shortlist",
      JSON.stringify([{ ...newShortlistEntry("wcs"), deadline }, { ...newShortlistEntry("solar"), status: "applied" }]),
    );
    render(<App />);

    expect(screen.getByText(/heads up: women in computer science \(wcs\) application due in 3 days/i)).toBeInTheDocument();
    const shortlistCard = screen.getByRole("heading", { name: /your shortlist/i }).closest("article")!;
    expect(within(shortlistCard).getByText("Illini Solar Car")).toBeInTheDocument();
    expect(within(shortlistCard).getByText("Applied")).toBeInTheDocument();
    const comingUp = screen.getByRole("heading", { name: /coming up/i }).closest("article")!;
    expect(within(comingUp).getByText(/wcs\) application due/i)).toBeInTheDocument();
    // Old answers can't be used by the new quiz, so Home invites them to take it.
    expect(screen.getByRole("button", { name: /take the quiz/i })).toBeInTheDocument();
  });

  test("a deadline this week shows as a reminder on other tabs, and Open schedule goes to the calendar", async () => {
    const user = userEvent.setup();
    const inTwoDays = new Date();
    inTwoDays.setDate(inTwoDays.getDate() + 2);
    localStorage.setItem(
      "rso-finder:shortlist",
      JSON.stringify([
        { ...newShortlistEntry("wcs"), deadline: todayAsDateString(inTwoDays) },
        { ...newShortlistEntry("solar"), status: "applied", deadline: todayAsDateString(inTwoDays) },
      ]),
    );
    render(<App />);
    await user.click(openTab(/shortlist/i));

    const reminders = screen.getByRole("complementary", { name: /due in the next 7 days/i });
    expect(within(reminders).getByText(/wcs\) application due/i)).toBeInTheDocument();
    expect(within(reminders).queryByText(/solar car/i)).not.toBeInTheDocument();

    await user.click(within(reminders).getByRole("button", { name: /open schedule/i }));
    expect(openTab(/schedule/i)).toHaveClass("tab-active");
    expect(screen.queryByRole("complementary", { name: /due in the next 7 days/i })).not.toBeInTheDocument();
  });

  test("no reminder bar when nothing is due this week", () => {
    render(<App />);
    expect(screen.queryByRole("complementary", { name: /due in the next/i })).not.toBeInTheDocument();
  });

  test("a signed-in student can sign out from the top bar or their profile", async () => {
    localStorage.setItem("rso-finder:profile", JSON.stringify({ name: "Jordan", setupDone: true }));
    const user = userEvent.setup();
    const onSignOut = vi.fn(async () => {});
    render(<App account={signedIn("jordan@illinois.edu", { onSignOut })} />);

    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledTimes(1);

    await user.click(openTab(/profile/i));
    expect(screen.getByText("jordan@illinois.edu")).toBeInTheDocument();
    const accountArea = screen.getByText(/signed in as/i).parentElement as HTMLElement;
    await user.click(within(accountArea).getByRole("button", { name: /sign out/i }));
    expect(onSignOut).toHaveBeenCalledTimes(2);
  });

  test("a new account is walked through its profile, then lands on Home with it saved", async () => {
    localStorage.setItem("rso-finder:profile", JSON.stringify({ name: "Jordan Lee" }));
    const user = userEvent.setup();
    render(<App account={signedIn("jordan@illinois.edu")} />);

    expect(screen.getByRole("heading", { name: "About you" })).toBeInTheDocument();
    expect(screen.getByText(/Hi Jordan!/)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Year"), "Sophomore");
    await user.selectOptions(screen.getByLabelText("Pronouns"), "she/her");
    await user.click(screen.getByRole("button", { name: /next/i }));
    await user.selectOptions(screen.getByLabelText("Major"), "Computer Science");
    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(screen.getByText(/only you can see these/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "South Asian" }));
    await user.selectOptions(screen.getByLabelText("Religion or faith"), "Hindu");
    await user.click(screen.getByRole("button", { name: /next/i }));
    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(screen.getByRole("heading", { name: "Your resume (optional)" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /finish/i }));

    expect(screen.queryByRole("heading", { name: "About you" })).not.toBeInTheDocument();
    const saved = JSON.parse(localStorage.getItem("rso-finder:profile")!);
    expect(saved).toMatchObject({
      name: "Jordan Lee", year: "Sophomore", pronouns: "she/her", major: "Computer Science",
      ethnicities: ["South Asian"], religion: "Hindu", setupDone: true,
    });
    await user.click(openTab(/profile/i));
    expect(screen.getByText("South Asian")).toBeInTheDocument();
  });

  test("skipping setup doesn't show it again", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App account={signedIn("sam@illinois.edu")} />);
    await user.click(screen.getByRole("button", { name: "Skip setup" }));
    expect(screen.queryByText(/step 1 of 4/i)).not.toBeInTheDocument();
    unmount();
    render(<App account={signedIn("sam@illinois.edu")} />);
    expect(screen.queryByText(/step 1 of 4/i)).not.toBeInTheDocument();
  });

  test("Delete account in Profile warns first, Keep my account cancels, and Delete everything deletes", async () => {
    localStorage.setItem("rso-finder:profile", JSON.stringify({ name: "Jordan", setupDone: true }));
    const user = userEvent.setup();
    const onDeleteAccount = vi.fn(async () => {});
    render(<App account={signedIn("jordan@illinois.edu", { onDeleteAccount })} />);
    await user.click(openTab(/profile/i));

    await user.click(screen.getByRole("button", { name: /delete account/i }));
    const warning = screen.getByRole("alertdialog", { name: /delete your account/i });
    expect(within(warning).getByText(/every review, question, and answer you posted/i)).toBeInTheDocument();
    await user.click(within(warning).getByRole("button", { name: /keep my account/i }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(onDeleteAccount).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /delete account/i }));
    await user.click(screen.getByRole("button", { name: /delete everything/i }));
    expect(onDeleteAccount).toHaveBeenCalledTimes(1);
  });

  test("if deleting the account fails, Profile says why and the warning stays open to try again", async () => {
    localStorage.setItem("rso-finder:profile", JSON.stringify({ name: "Jordan", setupDone: true }));
    const user = userEvent.setup();
    const onDeleteAccount = vi.fn(async () => {
      throw new Error("Your account couldn't be deleted. Check your internet connection and try again.");
    });
    render(<App account={signedIn("jordan@illinois.edu", { onDeleteAccount })} />);
    await user.click(openTab(/profile/i));
    await user.click(screen.getByRole("button", { name: /delete account/i }));
    await user.click(screen.getByRole("button", { name: /delete everything/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't be deleted/i);
    expect(screen.getByRole("button", { name: /delete everything/i })).toBeEnabled();
  });

  test("without an account there's no sign-out button", () => {
    render(<App />);
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
  });
});
