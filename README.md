# RSO Finder

RSO Finder helps students at the University of Illinois Urbana-Champaign find Registered Student Organizations (RSOs) that fit their major, hobbies, and free time. It then keeps track of the clubs they apply to, all in one place. I built it for myself as a student choosing clubs, and any UIUC student can use it.

![RSO Finder's Home page: Scout the squirrel, cards for upcoming deadlines and the shortlist, and three top club matches from the quiz](docs/screenshot.png)

## Try it

Open **https://rso-finder-three.vercel.app** and create an account. You need an `@illinois.edu` email address to sign up.

Once you're in, you can:

- **Find clubs:** take a short quiz (major, hobbies, how involved you want to be) and get matched clubs with the reason for each, or ask Scout, the app's squirrel mascot, in the chat.
- **Browse:** search and filter every UIUC club. Each club's details show its links, reviews, questions from other students, and a fun fact where one is known.
- **Keep a shortlist:** track each club's application status, deadlines, interview dates, and notes.
- **Plan your week:** see club meetings, deadlines, interviews, and your own classes on one calendar, with a warning when two clash.
- **Find your way:** use the campus map to see which building a club meets in.

Your data is saved to your account, so it follows you to any device.

## Run it from the code

You need [Node.js](https://nodejs.org/) 22.18 or newer.

```bash
npm install
npm test
```

The app needs a Supabase database for clubs and accounts. To run it against your own:

1. Set up the database as described in [docs/development.md](docs/development.md#database).
2. Copy `.env.example` to `.env` and fill in the values it lists.
3. Start the app:

   ```bash
   npm run dev
   ```

4. Open http://localhost:5173.

[docs/development.md](docs/development.md) also covers the other tests, deploying, and looking after the database.

## Built with

- **App:** React, TypeScript, and Vite.
- **Accounts and club data:** Supabase (PostgreSQL).
- **Map:** Leaflet with OpenStreetMap.
- **Club matching:** an AI model that runs in your browser (Transformers.js).
- **Scout's chat:** Google Gemini.
- **Hosting:** Vercel.

## How it was made

I built RSO Finder by directing [Claude Code](https://claude.com/claude-code). I decided what the app should do and tested each feature, and Claude wrote the code. The [ai-logs](ai-logs/) folder holds the transcript of every session, cleaned of private details, as the record of how it was built.

## License

The code is under the [MIT License](LICENSE). Club information, logos, map data, fonts, and libraries keep their own terms; see [Credits](docs/development.md#credits).
