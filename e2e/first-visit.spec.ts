import { rmSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { resetTestAccount, signIn, testAccount } from "./account.ts";

/**
 * A first-time classmate: signs in to a brand-new account, skips profile setup, picks "Start the quiz" on Home, takes it on Find (with the real AI model and database), shortlists
 * its career pick, finds WCS on Browse and shortlists it, sets an application deadline, follows the
 * reminder to the schedule, adds a class, and finds the clash with the club's meeting.
 *
 * Women in Computer Science (WCS) meets Wednesdays 6:30–7:30 PM, so a Wednesday 6:00–7:00 PM class
 * overlaps it.
 */

const CLUB = "Women in Computer Science (WCS)";
const CLASS_NAME = "CS 124 Lab";
const SCREENSHOT_DIR = "e2e-screenshots/first-visit";

// Start each run with an empty folder, so old screenshots never mix with new ones.
test.beforeAll(() => rmSync(SCREENSHOT_DIR, { recursive: true, force: true }));

let step = 0;
async function snap(page: Page, name: string) {
  step += 1;
  await page.screenshot({ path: `${SCREENSHOT_DIR}/${String(step).padStart(2, "0")}-${name}.png`, fullPage: true });
}

function tab(page: Page, name: RegExp) {
  return page.getByRole("navigation", { name: "Main" }).getByRole("button", { name });
}

/** A date `days` from today as YYYY-MM-DD, the format a date input takes. */
function dateFromToday(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

test("a first-time visitor finds a clash between a club meeting and their class", async ({ page }) => {
  step = 0;

  // 1. Sign in to a freshly reset account and arrive on Home as a brand-new student.
  const account = testAccount();
  await resetTestAccount(account.email);
  await signIn(page, account);
  await expect(page.getByRole("heading", { name: /find your people/i })).toBeVisible();
  await snap(page, "home-first-visit");

  // 2. Home offers three ways to start; take the quiz (the owner's example from its definition of done).
  await expect(page.getByRole("button", { name: /chat with scout/i }).first()).toBeVisible();
  await page.getByRole("button", { name: /start the quiz/i }).click();
  await page.getByLabel(/what's your major/i).selectOption("Mechanical Engineering");
  await page.getByRole("button", { name: /^hiking & outdoors$/i }).click();
  await page.getByRole("button", { name: /^photography$/i }).click();
  await page.getByRole("button", { name: /regularly involved/i }).click();
  await snap(page, "quiz-answered");
  await page.getByRole("button", { name: /find my rsos/i }).click();
  // The first run downloads the AI model (about 23 MB), so give it time.
  await expect(page.getByRole("heading", { name: /your top 3/i })).toBeVisible({ timeout: 45_000 });

  // 3. One career pick for the major, one hands-on team, and one for the hobbies.
  const picks = page.locator(".match-tiles-featured .match-tile");
  await expect(picks).toHaveCount(3);
  await expect(picks.nth(0)).toContainText(/career pick/i);
  await expect(picks.nth(0)).toContainText(/engineer/i);
  await expect(picks.nth(1)).toContainText(/project pick/i);
  await expect(picks.nth(2)).toContainText(/hobby & social pick/i);
  await expect(picks.nth(2)).toContainText(/photo|outdoor|adventure|hik|nature/i);
  await expect(page.getByRole("heading", { name: /more clubs you might like/i })).toBeVisible();
  await snap(page, "matches");

  // Shortlist the career pick, then find WCS on Browse (it lists a meeting time) and shortlist it too.
  await picks.nth(0).getByRole("button", { name: /^shortlist /i }).click();
  await expect(tab(page, /shortlist/i)).toContainText("1");
  await tab(page, /browse/i).click();
  await page.getByRole("searchbox", { name: /search clubs/i }).fill("Women in Computer Science");
  await page.getByRole("button", { name: `Shortlist ${CLUB}` }).click();
  await expect(tab(page, /shortlist/i)).toContainText("2");

  // 4. On the Shortlist, give WCS an application deadline three days away. It saves on its own.
  await tab(page, /shortlist/i).click();
  const card = page.getByRole("article", { name: CLUB });
  await card.getByLabel("Application deadline").fill(dateFromToday(3));
  await expect(card.getByText("Saved")).toBeVisible();
  await expect(card.getByText(/due/i).first()).toBeVisible();

  // 5. The reminder bar appears and points to the schedule.
  const reminders = page.getByRole("complementary", { name: /due in the next 7 days/i });
  await expect(reminders).toContainText(/wcs\) application due/i);
  await snap(page, "reminder-on-shortlist");
  await reminders.getByRole("button", { name: /open schedule/i }).click();
  await expect(tab(page, /schedule/i)).toHaveClass(/tab-active/);
  await expect(reminders).toBeHidden();

  // 6. Add a class that overlaps the WCS meeting.
  const form = page.getByRole("form", { name: "Add a class" });
  await form.getByLabel("Class name").fill(CLASS_NAME);
  await form.getByLabel("Starts").fill("18:00");
  await form.getByLabel("Ends").fill("19:00");
  await form.getByRole("button", { name: "Wed" }).click();
  await form.getByRole("button", { name: /add class/i }).click();
  await expect(page.getByRole("status").filter({ hasText: `Added ${CLASS_NAME}` })).toBeVisible();

  // 7. A summary above the calendar lists the clash.
  const summary = page.getByRole("region", { name: /clashes with your classes/i });
  await expect(summary).toContainText(`${CLASS_NAME} (Wed 6:00 PM–7:00 PM) overlaps the ${CLUB} meeting`);
  await expect(summary).toContainText("Shortlisted");
  await snap(page, "clash-summary");

  // 8. Shortlisted clubs are already on the calendar, so a Wednesday is marked as having a clash.
  const clashDay = page.getByRole("button", { name: /^Wednesday, .*has a clash$/ }).first();
  await expect(clashDay).toBeVisible();
  await snap(page, "calendar-with-clash");

  // 9. Clicking that day explains the clash on both sides.
  await clashDay.click();
  const agenda = page.locator(".day-agenda");
  await expect(agenda).toContainText(`Clashes with ${CLASS_NAME}`);
  await expect(agenda).toContainText(new RegExp(`Clashes with ${CLUB.replace(/[()]/g, "\\$&")}`));
  // No scrolling first: a full-page screenshot after a scroll pastes the sticky header mid-page.
  await snap(page, "clash-explained");
});
