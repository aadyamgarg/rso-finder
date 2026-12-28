import { BackButton } from "./BackButton";

/**
 * What RSO Finder saves about a student, where it goes, and who can see it, in plain words. Opened from the
 * footer. Keep it in step with what the code actually stores (src/lib/accountSync.ts, the Supabase
 * migrations, and api/scout-chat.ts) whenever that changes.
 */
export function PrivacyPage({ onBack }: { onBack: () => void }) {
  return (
    <section className="form privacy-page">
      <div className="section-head">
        <h2>Privacy</h2>
        <BackButton onBack={onBack} />
      </div>
      <p className="field-sub">
        RSO Finder is a student project made by Aadya for CS 124 at Illinois. This page says what it saves about
        you, where, and who can see it. Last updated December 6, 2026.
      </p>

      <h3 className="results-subhead">Saved to your account</h3>
      <ul className="privacy-list">
        <li>Your email and name. Your password is stored scrambled by Supabase, so nobody can read it.</li>
        <li>
          Your profile: major, year, hobbies, and interests, plus any background questions you chose to answer
          (gender, pronouns, race or ethnicity, religion, politics). Those are all optional, and they only move
          related clubs up the list; they never hide any.
        </li>
        <li>Your quiz answers and results, your shortlist with its statuses, dates, and notes, and your classes.</li>
        <li>
          If you add a resume: up to 80 of its lines and the AI's fingerprint of each, used to rate shortlisted
          clubs. A PDF is read in your browser and never uploaded. You can remove your resume any time in Profile.
        </li>
      </ul>
      <p className="privacy-note">
        The database only lets you read and change your own data. Aadya, who runs the site, can also see it through
        the database's dashboard.
      </p>

      <h3 className="results-subhead">What other students can see</h3>
      <p className="privacy-note">
        Reviews, questions, and answers you post are shown to signed-in students. They say "Anonymous student"
        unless you choose to show your name, and moderators see them the same way. If someone reports a post,
        moderators review it and can hide it.
      </p>

      <h3 className="results-subhead">Saved in this browser</h3>
      <p className="privacy-note">
        A copy of your account data, so pages load fast, plus your light or dark mode choice and whether you've
        signed in here before. Signing out removes the copy of your account data from this browser.
      </p>

      <h3 className="results-subhead">Sent to other services</h3>
      <ul className="privacy-list">
        <li>
          <strong>Scout chat:</strong> your last few messages and a list of possible clubs go to Google's Gemini AI
          to write Scout's answer. Your profile and resume are not sent. Google may use what's sent through its free
          service to improve its products, so please don't type personal details into the chat.
        </li>
        <li>
          <strong>Club matching:</strong> the AI that matches clubs to your quiz and resume runs in your browser,
          after downloading from Hugging Face.
        </li>
        <li>
          <strong>Map:</strong> map images load from OpenStreetMap.
        </li>
        <li>
          <strong>Hosting:</strong> Vercel hosts the site, and Supabase holds accounts and saved data.
        </li>
      </ul>
      <p className="privacy-note">
        Like any website, these services see your internet address when your browser contacts them. RSO Finder has
        no ads and no analytics or tracking, and it never sells your data or shares it beyond the services above.
      </p>

      <h3 className="results-subhead">Removing your data</h3>
      <p className="privacy-note">
        You can change or clear anything in Profile, remove your resume, and delete your own posts. To delete your
        whole account and everything in it, including your posts, use Delete account at the bottom of Profile.
      </p>

      <div className="footer-page-back">
        <BackButton onBack={onBack} />
      </div>
    </section>
  );
}
