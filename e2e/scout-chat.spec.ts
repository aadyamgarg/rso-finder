import { expect, test } from "@playwright/test";
import { resetTestAccount, signIn, testAccount } from "./account.ts";

/**
 * A student opens Scout's chat bubble, asks for chill coding clubs, and gets club cards they can
 * shortlist, using the real in-browser AI model, the live database, and Gemini (through
 * api/scout-chat.ts, so GOOGLE_GENERATIVE_AI_API_KEY must be in .env).
 */
test("Scout's chat suggests clubs that can be shortlisted", async ({ page }) => {
  const account = testAccount();
  await resetTestAccount(account.email);
  await signIn(page, account);
  const shots = "e2e-screenshots/scout-chat";

  await page.getByRole("button", { name: "Ask Scout" }).click();
  const chat = page.getByRole("dialog", { name: "Chat with Scout" });
  await chat.getByRole("textbox", { name: "Message to Scout" }).fill("I like coding and want something chill, about 2 hours a week");
  await page.screenshot({ path: `${shots}/1-question.png` });
  await chat.getByRole("textbox", { name: "Message to Scout" }).press("Enter");

  // The first run downloads the in-browser AI model (about 23 MB), then Gemini answers.
  const firstShortlist = chat.getByRole("button", { name: /^Shortlist / }).first();
  await expect(firstShortlist).toBeVisible({ timeout: 45_000 });
  const cards = chat.locator(".match-tile");
  expect(await cards.count()).toBeGreaterThanOrEqual(1);
  expect(await cards.count()).toBeLessThanOrEqual(3);
  await page.screenshot({ path: `${shots}/2-answer.png` });

  const clubName = ((await firstShortlist.getAttribute("aria-label")) ?? "").replace(/^Shortlist /, "");
  await firstShortlist.click();
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /shortlist/i })).toContainText("1");
  await expect(chat.getByRole("button", { name: /Shortlisted/ }).first()).toBeVisible();
  await page.screenshot({ path: `${shots}/3-shortlisted.png` });
  console.log(`Scout suggested ${await cards.count()} club(s); shortlisted ${clubName}.`);
  for (const text of await chat.locator(".scout-chat-from-scout, .match-tile").allInnerTexts()) console.log("  ·", text.replace(/\s+/g, " "));
});

/**
 * A student asks Scout about one club. Women in Computer Science's listing says it's beginner
 * friendly, so Scout's answer should name the club and say so, not guess or say the opposite.
 */
test("Scout answers whether WCS is beginner friendly from the club's listing", async ({ page }) => {
  const account = testAccount();
  await resetTestAccount(account.email);
  await signIn(page, account);

  await page.getByRole("button", { name: "Ask Scout" }).click();
  const chat = page.getByRole("dialog", { name: "Chat with Scout" });
  await chat.getByRole("textbox", { name: "Message to Scout" }).fill("Is Women in Computer Science beginner friendly?");
  await chat.getByRole("textbox", { name: "Message to Scout" }).press("Enter");

  // Scout's answers sit in the conversation; its greeting and "thinking…" bubble don't.
  const answer = chat.locator(".scout-chat-entry .scout-chat-from-scout").first();
  await expect(answer).toBeVisible({ timeout: 45_000 });
  await page.screenshot({ path: "e2e-screenshots/scout-chat/4-wcs-answer.png" });
  const text = await answer.innerText();
  console.log(`Scout: ${text}`);

  expect(text).toMatch(/WCS|Women in Computer Science/i);
  expect(text).toMatch(/\byes\b|beginner[- ]friendly|beginners|no experience|welcom/i);
  expect(text).not.toMatch(/\bnot (?:very |really )?beginner|isn't beginner|is not beginner|unknown|not listed/i);
});
