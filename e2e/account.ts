import { expect, test, type Page } from "@playwright/test";
import { connectToDatabase } from "../scripts/db-connection.ts";

/**
 * The simulated user signs in as a dedicated test account, since the whole site sits behind the
 * login page. Its email and password live in .env (never committed):
 *
 *   E2E_EMAIL=...
 *   E2E_PASSWORD=...
 *
 * See docs/development.md → Test and build for how to create the account.
 */
export function testAccount(): { email: string; password: string } {
  const email = process.env.E2E_EMAIL?.trim();
  const password = process.env.E2E_PASSWORD;
  test.skip(!email || !password, "Add E2E_EMAIL and E2E_PASSWORD to .env (see docs/development.md → Test and build).");
  return { email: email!, password: password! };
}

/**
 * Clears the test account's saved profile, shortlist, quiz, and classes, so every run starts as a
 * brand-new student. Its reviews and questions, if any, are left alone.
 */
export async function resetTestAccount(email: string): Promise<void> {
  const db = await connectToDatabase();
  try {
    const { rowCount } = await db.query(
      "delete from public.student_data where user_id = (select id from auth.users where lower(email) = lower($1))",
      [email],
    );
    const exists = await db.query("select 1 from auth.users where lower(email) = lower($1)", [email]);
    if (exists.rowCount === 0) throw new Error(`No account with E2E_EMAIL ${email}. See docs/development.md → Test and build.`);
    console.log(`Reset the test account (${rowCount ?? 0} saved items cleared).`);
  } finally {
    await db.end();
  }
}

/** Opens the site, signs in on the login page, and skips the new-account profile setup. */
export async function signIn(page: Page, account: { email: string; password: string }): Promise<void> {
  await page.goto("/");
  await page.getByRole("tab", { name: "Sign in" }).click();
  await page.getByLabel("Email", { exact: true }).fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).and(page.locator("[type=submit]")).click();
  // A freshly reset account gets the step-by-step profile setup first.
  await page.getByRole("button", { name: "Skip setup" }).click({ timeout: 20_000 });
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
}
