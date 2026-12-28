import { expect, test } from "@playwright/test";
import { resetTestAccount, signIn, testAccount } from "./account.ts";

/**
 * A student saves a full-length resume on the Profile tab, shortlists two clubs from Browse, and the
 * Shortlist rates each against the resume, using the real AI model and the live database. (A long
 * resume once took longer than Supabase allows, which only shows up with the live database.)
 */

const BULLETS = [
  "Built an autonomous rover with ROS and Python for a robotics competition",
  "Volunteered weekly at a local food pantry and organized a canned food drive",
  "Lead dancer in my school's Bollywood fusion team",
  "Managed a mock stock portfolio and pitched equities in investing club",
  "Wrote articles for the school newspaper about local politics",
];
const CLUBS = ["Illinois Robotics in Space", "Women in Computer Science (WCS)"];

test("a full-length resume rates each shortlisted club, quoting a resume line", async ({ page }) => {
  // About 60 lines: longer than most real resumes.
  const resume = Array.from({ length: 60 }, (_, i) => `${BULLETS[i % BULLETS.length]} (role ${i + 1})`).join("\n");
  const tab = (name: RegExp) => page.getByRole("navigation", { name: "Main" }).getByRole("button", { name });

  const account = testAccount();
  await resetTestAccount(account.email);
  await signIn(page, account);
  await expect(tab(/resume/i)).toHaveCount(0);

  await tab(/profile/i).click();
  await page.getByLabel(/paste your resume text/i).fill(resume);
  await page.getByRole("button", { name: "Save resume" }).click();
  // The first run downloads the AI model (about 23 MB), so give it time.
  await expect(page.getByText(/resume saved!/i)).toBeVisible({ timeout: 45_000 });

  await tab(/browse/i).click();
  for (const club of CLUBS) {
    await page.getByRole("searchbox", { name: /search clubs/i }).fill(club);
    await page.getByRole("button", { name: `Shortlist ${club}` }).click();
  }

  await tab(/shortlist/i).click();
  for (const club of CLUBS) {
    const card = page.getByRole("article", { name: club });
    await expect(card.getByText("Resume value")).toBeVisible({ timeout: 20_000 });
    await expect(card.getByText(/builds on: "/i)).toBeVisible();
  }
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.screenshot({ path: "e2e-screenshots/resume/shortlist-ratings.png", fullPage: true });
});
