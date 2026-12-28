# Developing RSO Finder

Everything needed to run, test, deploy, and look after RSO Finder. For what the app is, see the
[README](../README.md).

## Run it locally



You need [Node.js](https://nodejs.org/) 22.18 or newer (the scripts in `scripts/` are TypeScript that Node runs directly).

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

## Test and build

```bash
npm test        # run the tests once
npm run simulate  # a simulated first-time user signs in and clicks through the app in Chrome;
                  # screenshots land in e2e-screenshots/ (first time: npx playwright install chromium).
                  # Needs a test account in .env: see "Simulated user account" below.
npm run test:db # reviews, Q&A, reports, moderation, and deleting an account against the real
                # database, as throwaway students and a signed-out visitor; everything is rolled
                # back (needs .env). To try a new migration first, add its path after `--`.
npm run lint    # check for code problems
npm run build   # type-check and build the site into dist/
```

### Simulated user account

`npm run simulate` signs in as a dedicated test account and clears that account's saved profile,
shortlist, quiz, and classes before each run, so never point it at a real student's account. To set
it up once:

1. In Supabase, open **Authentication → Users → Add user → Create new user**. Use an email nobody
   reads, such as `rso-finder-test@example.com`, pick a password, and tick **Auto Confirm User**.
2. Add both to `.env` as `E2E_EMAIL=` and `E2E_PASSWORD=` (see `.env.example`).

Without them, the simulated-user tests are skipped with a message saying so.

## Database

The club data and student accounts live in a Supabase (PostgreSQL) database.

- `supabase/migrations/` holds the tables, security rules, and search indexes, one file per change.
- `supabase/seed.sql` fills in every UIUC club from OneIllinois (`data/clubs.json`) plus the
  hand-checked details in `src/data/rsos.ts`. Rebuild it with `npm run db:seed:build`.
- `data/social-links.json` holds the Instagram and LinkedIn accounts clubs listed on OneIllinois.
  Refresh it with `npm run collect:links` (about 2 minutes), then rebuild the seed.

To set up or update the database:

1. Copy `.env.example` to `.env`.
2. In Supabase, click **Connect** → **Session pooler**, copy the connection string, replace
   `[YOUR-PASSWORD]` with the database password, and paste it after `DATABASE_URL=`.
3. In Supabase, open **Project Settings → Database → SSL Configuration**, click **Download
   certificate**, and save it as `supabase/prod-ca-2021.crt`. It's public, so it's committed; this
   step is only needed if it's missing.
4. Run `npm run db:push`. It applies new migrations, then the seed. Running it again is safe.
5. Run `npm run db:embed` (about a minute). It gives every club an AI "fingerprint" of its
   description and a quiz slot (career, project, or hobby/social), which the quiz needs. Run it again
   whenever clubs are added or their descriptions change.

### Password reset email

The Reset Password email template is set by a script, because the Supabase dashboard wouldn't save
it. Its link waits for a Continue button, so school email scanners can't use it up. To set it again
(only needed on a new project or after changing the template in `scripts/set-reset-email.ts`):

1. Create a short-lived personal access token at https://supabase.com/dashboard/account/tokens
   (Full access, shortest expiry) and paste it after `SUPABASE_ACCESS_TOKEN=` in `.env`.
2. Run `npm run auth:reset-email`. It should print "Reset email template saved: yes".
3. Delete the token in Supabase and clear it from `.env`.

### Moderators

Moderators see a **Moderation** tab listing reported reviews, questions, and answers, where they can
hide a post or dismiss its reports. To make an account a moderator, open Supabase's **SQL Editor**
and run (with that account's email):

```sql
insert into public.moderators (user_id)
select id from auth.users where email = 'someone@illinois.edu';
```

## Deploy

The live site is **https://rso-finder-three.vercel.app**, hosted on Vercel's free Hobby plan.
Only the built files in `dist/` are uploaded, never the source folder.

To publish an update from this computer (it builds the site and the Scout chat's server function,
`api/scout-chat.ts`, then uploads both):

```bash
npx vercel build --prod
```

```bash
npx vercel deploy --prebuilt --prod --yes
```

`.vercel/` links the upload to the existing `rso-finder` project. It is ignored by git, so on a
new computer run `npx vercel login`, then `npx vercel link` (choose the `rso-finder` project) and
`npx vercel pull --yes --environment=production` once before deploying. `vercel.json` tells Vercel
it's a Vite site.

The Scout chat needs these in Vercel's production environment (already set; `npx vercel env ls`
lists them): `GOOGLE_GENERATIVE_AI_API_KEY` (a free key from https://aistudio.google.com/apikey,
stored as a secret), `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (to check who's signed
in). For `npm run dev`, put the Gemini key in `.env` too; the dev server runs the function locally.

Visitors create an account (an @illinois.edu email) and their data syncs to it, so it follows them to any device.

## License

RSO Finder's own code is released under the [MIT License](../LICENSE): anyone may use, change, and
share it, including at other universities, as long as they keep the copyright and license notice.

That covers only what was made for this project. Everything that came from elsewhere keeps its own
terms. That includes the club names, descriptions and logos (from OneIllinois and the clubs
themselves), the fun facts' sources, the OpenStreetMap map data, the Fredoka font (SIL Open Font
License), the npm packages (each under its own license; react-leaflet's is the Hippocratic License
2.1), and the AI models.

## Credits

The app's footer links to a Credits page with the same list (`src/data/credits.ts`).

- **Club information:** names, descriptions, categories, and many Instagram and LinkedIn links come
  from the [OneIllinois club directory](https://one.illinois.edu/club_signup). Club logos belong to
  their clubs. Fun facts and fuller descriptions were written for RSO Finder from cited sources (The
  Daily Illini, the University Library, club websites), and each fun fact links its source.
- **Map:** tiles and campus building outlines © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
  under the Open Database License.
- **AI:** [Google Gemini](https://ai.google.dev) writes Scout's chat answers;
  [all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2), run with Transformers.js by
  Hugging Face, does the club matching in the browser.
- **Look and feel:** the [Fredoka](https://fontsource.org/fonts/fredoka) font (SIL Open Font License)
  and [Lucide](https://lucide.dev) icons (ISC). Scout the white squirrel was drawn for RSO Finder.
- **Built with:** React, Supabase, Leaflet and React Leaflet (Hippocratic License 2.1), PDF.js, Vite,
  and Vercel. Every npm package keeps its own license; see `package.json`.
