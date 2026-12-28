# RSO Finder

A personal hub for UIUC Registered Student Organizations (RSOs) and, later, career tracking. It started as a quiz that matches you to RSOs by interests, free time, and commitment, with a weekly schedule and .ics export. Long term: shortlist RSOs by resume value and interest, track RSO and internship applications, and log projects for the resume. Built mainly for the owner's own use, and hosted so anyone can open it from a link.

## Platform and stack

- **Web app:** React + TypeScript + Vite.
- **Data and accounts:** Supabase (sign-in with email and password; each user's data lives in one `student_data` table and follows them across devices). Schema and functions are in `supabase/`.
- **Hosting:** Vercel, uploading only the built `dist/` folder (see `docs/development.md` → Deploy).
- **Secrets:** in `.env`, which git ignores. Never commit it.

## Commands

See `docs/development.md` for full setup. The common ones:

- `npm install` — install dependencies
- `npm run dev` — run locally
- `npm run build` — type-check and build to `dist/`
- `npm run lint` — oxlint
- `npm test` — unit tests (Vitest)
- `npm run simulate` — simulated-user end-to-end tests (Playwright)
- `npm run test:db` — database checks (needs `.env`)
- `npm run db:seed:build`, `npm run db:push`, `npm run db:embed` — rebuild and push club data and AI fingerprints (needs `.env`)

## Current milestone

None chosen yet; see **Next** in `PLAN.md`. The major-and-hobbies quiz, club links, and the Resume tab cover every club, and users sign in so their data follows them across devices.

## Keeping PLAN.md

`PLAN.md` is the project's running plan and history, and you keep it. Read it at the start of every session. Update it whenever something below changes, and always before committing at the end of a session, so a reader who never saw the conversation can follow the project from it.

- **The app:** what it does, who it is for, and why the owner wants it.
- **Done:** features that work, newest last, one line each.
- **Next:** what the owner wants to build next, in order.
- **Decisions:** each significant choice (platform, framework, data storage, a design change, a feature dropped) with the reason and the alternatives considered. Record the owner's reasoning in their terms, not only yours.
- **Problems:** bugs or obstacles that took real effort, what caused them, and how they were resolved.

Keep entries short and dated. Do not invent progress or reasons the owner did not give; if a reason is unclear, ask.

## Preferences

- **Collaboration style:** Explained: Claude writes the code and explains what it is doing and why as it goes.
- **Standing corrections:**
  - (2026-10-13) When starting a feature, ask what the app should do when it works (the outcome), not for the steps to build or test it. The owner describes the outcome; Claude owns the steps.
  - (2026-10-13) The owner will say what done looks like before asking for a change. If a request arrives without it, ask what done looks like before building.

## Working together

- **Starting a feature:** Before building, ask how the owner will know it works: what they will do in the app and what they expect to see. Ask for the outcome and anything that must not change, and own the steps yourself.
- **Finishing a feature:** Do not end with "that should work now." Check what you can yourself, then name one quick action to take in the running app and ask the owner to come back and say what happened. A feature is not done, in `PLAN.md` or in a commit message, until they have tried it, unless they say to skip it.
- **When something is wrong:** If the owner reports a cause ("the save button is broken"), first ask what they saw: what they did, what they expected, and what happened instead. Test their diagnosis against that rather than chasing it.
- **When they disagree:** When you make a choice they did not ask for, say so in a sentence so they can overrule it. When they correct you, take the correction and move on, and offer to record lasting ones under **Standing corrections**.

## Committing and pushing

- **Commit when something works:** a change that builds, passes its tests, and the owner has tried. Then push right away, so GitHub always has the latest working version.
- **Save at the end of every session**, or whenever the owner says they are stopping: update `PLAN.md`, commit, and push, even if something is unfinished. Say what is unfinished in the commit message and under **Next** in `PLAN.md`. Check that `git status` says the branch is up to date with `origin`.
- **If a push fails**, explain why in plain words and fix it together. Do not leave work unpushed.
- **Never** force-push, rewrite history, or delete branches, and never commit secrets (`.env` files, keys, tokens) or build output.
- Before each commit, briefly summarize what changed and why.

## Code quality

- **Formatting:** standard TypeScript style; no trailing whitespace; organized imports.
- **Linting:** treat compiler and oxlint warnings as bugs. Fix the root cause rather than suppressing; if a warning really is a false positive, add a comment explaining why.
- **Naming:** descriptive names that reveal intent (`fetchRecipes()`, not `getData()`; `RecipeDetail`, not `Screen2`).
- **Dead code:** remove unused imports, commented-out code, unreachable branches, and `TODO`s that will not get done.
- **Small, meaningful commits:** one logical change each, with messages that explain _why_. Build successfully before committing, except for the end-of-session save.
- **DRY basics:** extract a helper when the same five or more lines repeat; three similar lines are fine.

## Testing

- After implementing a feature, suggest at least one test that checks user-facing behavior (does search return results, does the form reject bad input, does saving survive a restart). No tests that assert nothing.
- Build and run the tests before committing (the end-of-session save is the exception). If the build breaks, fix it before adding features.
- When fixing a bug, add a regression test that would have caught it.

## Usability

- **Think like a first-time user:** someone opening a screen with no context should know what to do. Point out missing labels, confusing layouts, or hidden actions.
- **Handle every state:** loading, empty, populated, and error.
- **Visible feedback for every action:** saving shows a confirmation, loading shows progress, errors say what went wrong and what to try.
- **Consistency:** same navigation patterns and error placement throughout.
- **Readable and reachable:** comfortable text size, easy-to-hit controls, works at the screen sizes people actually use.

## Security basics

- No hardcoded secrets: keep keys and tokens in `.env` or Vercel's configuration, and flag any you spot in source.
- Validate input: non-empty strings, numbers in range, well-formed URLs.
- HTTPS for all network requests.
- Don't log passwords, tokens, or personal information.

## Process

- One feature at a time: interface, logic, tested, committed, before starting the next.
- After each change, build and run the app and check that existing features still work.
- If the build fails or the app crashes, stop and fix it. If you get stuck, say so plainly with what you tried and the errors, and break the problem into smaller pieces.
- Before stopping, get the build and tests passing if you can; otherwise say what is broken in `PLAN.md`.
