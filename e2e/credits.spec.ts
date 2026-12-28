import { expect, test } from "@playwright/test";
import { resetTestAccount, signIn, testAccount } from "./account.ts";

/**
 * A signed-in student on Browse finds the Credits link in the footer, opens the Credits page, and uses
 * Back to return to Browse, then does the same with Privacy, on a laptop and a phone.
 */

for (const [device, viewport] of [["laptop", { width: 1280, height: 900 }], ["phone", { width: 390, height: 844 }]] as const) {
  test(`the footer's Credits link opens the Credits page, and so does Privacy, and Back returns to Browse, on a ${device}`, async ({ page }) => {
    const account = testAccount();
    await resetTestAccount(account.email);
    // signIn checks for the laptop tabs, which phones swap for a Menu button, so resize after.
    await signIn(page, account);
    await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /browse/i }).click();
    await page.setViewportSize(viewport);

    const footer = page.getByRole("contentinfo");
    await footer.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `e2e-screenshots/credits/${device}-1-footer.png`, fullPage: true });
    await footer.getByRole("button", { name: "Credits" }).click();

    await expect(page.getByRole("heading", { name: "Credits" })).toBeVisible();
    await expect(page.getByRole("link", { name: /oneillinois club directory/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /openstreetmap contributors/i })).toBeVisible();
    await page.screenshot({ path: `e2e-screenshots/credits/${device}-2-page.png`, fullPage: true });

    await page.getByRole("button", { name: "Back" }).last().click();
    await expect(page.getByRole("heading", { name: "Credits" })).toHaveCount(0);
    await expect(page.getByRole("searchbox", { name: /search clubs/i })).toBeVisible();
    await page.screenshot({ path: `e2e-screenshots/credits/${device}-3-back.png` });

    await footer.getByRole("button", { name: "Privacy" }).click();
    await expect(page.getByRole("heading", { name: "Privacy" })).toBeVisible();
    await expect(page.getByText(/your profile and resume are not sent/i)).toBeVisible();
    await page.screenshot({ path: `e2e-screenshots/credits/${device}-4-privacy.png`, fullPage: true });
    await page.getByRole("button", { name: "Back" }).last().click();
    await expect(page.getByRole("searchbox", { name: /search clubs/i })).toBeVisible();
  });
}
