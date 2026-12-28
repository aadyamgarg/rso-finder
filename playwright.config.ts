import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// The tests sign in as a test account (E2E_EMAIL, E2E_PASSWORD) and reset it through the database
// (DATABASE_URL), all read from .env. See docs/development.md → Test and build.
if (existsSync(".env")) process.loadEnvFile(".env");

// Simulated users: scripts that drive the real app in a browser, the way a classmate would.
// `npm run simulate` starts the dev server, runs every script in e2e/, and saves screenshots
// of each step to e2e-screenshots/.
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:5173",
    // A laptop-sized window, so screenshots look like what a classmate sees.
    viewport: { width: 1280, height: 900 },
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev -- --port 5173 --strictPort",
    url: "http://localhost:5173",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
