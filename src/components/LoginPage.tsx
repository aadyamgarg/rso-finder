import { KeyRound, LogIn, UserPlus } from "lucide-react";
import { useState, type FormEvent, type ReactElement } from "react";
import {
  PASSWORD_MIN_LENGTH,
  UNIVERSITY_EMAIL_DOMAIN,
  hasSignedInBefore,
  requestPasswordReset,
  signIn,
  signUp,
  signUpProblems,
} from "../lib/auth";
import { NAME_MAX_LENGTH } from "../lib/profile";
import { MASCOT_NAME, MascotSays } from "./Mascot";

/** "reset" is the Forgot password form, reached from Sign in. */
type Mode = "sign-up" | "sign-in" | "reset";

const SCOUT_SAYS: Record<Mode, string> = {
  "sign-up": `Hi, I'm ${MASCOT_NAME}! Make an account and I'll help you find your clubs, and remember them on every device.`,
  "sign-in": "Welcome back! Sign in and I'll pull up your clubs.",
  reset: "No worries, it happens! I'll email you a link to pick a new password.",
};

interface LoginPageProps {
  /** Shown above the form, e.g. when a password reset link has expired. */
  notice?: string | null;
}

/** The first thing a signed-out visitor sees: create an account, sign in, or reset a password. */
export function LoginPage({ notice = null }: LoginPageProps) {
  const [mode, setMode] = useState<Mode>(() => (notice || hasSignedInBefore() ? "sign-in" : "sign-up"));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Field problems only show after the first attempt, so the form doesn't scold an empty page.
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** A message that replaces the form: check your inbox to confirm, or for the reset link. */
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  // The notice is about how the page was opened, so it goes once the student moves on.
  const [showNotice, setShowNotice] = useState(notice !== null);

  const problems = mode === "sign-up" ? signUpProblems({ name, email, password }) : {};
  const shown = tried ? problems : {};

  function switchTo(next: Mode) {
    setMode(next);
    setTried(false);
    setError(null);
    setSentMessage(null);
    setShowNotice(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    setError(null);
    if (mode === "sign-in" && (!email.trim() || !password)) {
      setError("Enter your email and password.");
      return;
    }
    if (mode === "reset" && !email.trim()) {
      setError("Enter the email you signed up with.");
      return;
    }
    if (Object.keys(problems).length > 0) return;
    setBusy(true);
    try {
      if (mode === "sign-up") {
        const signedIn = await signUp({ name, email, password });
        if (!signedIn) setSentMessage(`Almost done! Open the link we emailed to ${email.trim()}, then come back and sign in.`);
      } else if (mode === "sign-in") {
        await signIn(email, password);
      } else {
        await requestPasswordReset(email);
        // Supabase doesn't say whether the email has an account, so neither do we.
        setSentMessage(
          `If ${email.trim()} has an account, a reset link is on its way. Open it on this device to pick a new password. ` +
            "It can take a minute; check your spam folder too.",
        );
      }
      // Once signed in, the app opens on its own (see AuthGate).
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const isSignUp = mode === "sign-up";
  const isReset = mode === "reset";
  const submitLabel = {
    "sign-up": busy ? "Creating your account…" : "Create account",
    "sign-in": busy ? "Signing in…" : "Sign in",
    reset: busy ? "Sending…" : "Send reset link",
  }[mode];
  const SubmitIcon = { "sign-up": UserPlus, "sign-in": LogIn, reset: KeyRound }[mode];

  return (
    <main className="login-page">
      <div className="login-hero">
        <MascotSays size={96} mood="cheering">
          {SCOUT_SAYS[mode]}
        </MascotSays>
        <h1>
          <span className="brand-mark">RSO</span> Finder
        </h1>
      </div>

      <section className="login-card" aria-labelledby="login-heading">
        <div className="login-switch" role="tablist" aria-label="Account">
          <button type="button" role="tab" aria-selected={isSignUp} onClick={() => switchTo("sign-up")}>
            Create account
          </button>
          <button type="button" role="tab" aria-selected={!isSignUp} onClick={() => switchTo("sign-in")}>
            Sign in
          </button>
        </div>

        <h2 id="login-heading" className={isReset ? "login-subheading" : "visually-hidden"}>
          {{ "sign-up": "Create an account", "sign-in": "Sign in", reset: "Reset your password" }[mode]}
        </h2>

        {showNotice && notice && !sentMessage && (
          <p className="login-error" role="alert">
            {notice}
          </p>
        )}

        {sentMessage ? (
          <p className="login-notice" role="status">
            {sentMessage}
          </p>
        ) : (
          <form className="login-form" onSubmit={submit} noValidate>
            {isSignUp && (
              <LoginField label="Name" problem={shown.name}>
                <input
                  type="text"
                  value={name}
                  maxLength={NAME_MAX_LENGTH}
                  autoComplete="given-name"
                  onChange={(event) => setName(event.target.value)}
                />
              </LoginField>
            )}
            <LoginField label={isSignUp ? "Illinois email" : "Email"} problem={shown.email}>
              <input
                type="email"
                value={email}
                placeholder={`netid@${UNIVERSITY_EMAIL_DOMAIN}`}
                autoComplete="email"
                onChange={(event) => setEmail(event.target.value)}
              />
            </LoginField>
            {!isReset && (
              <LoginField
                label="Password"
                problem={shown.password}
                hint={isSignUp ? `At least ${PASSWORD_MIN_LENGTH} characters.` : undefined}
              >
                <input
                  type="password"
                  value={password}
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </LoginField>
            )}
            {mode === "sign-in" && (
              <button type="button" className="btn-link login-forgot" onClick={() => switchTo("reset")}>
                Forgot password?
              </button>
            )}

            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
              <SubmitIcon size={17} />
              {submitLabel}
            </button>
          </form>
        )}

        <p className="login-alt">
          {isReset ? "Remembered it? " : isSignUp ? "Already have an account? " : "New here? "}
          <button type="button" className="btn-link" onClick={() => switchTo(isSignUp || isReset ? "sign-in" : "sign-up")}>
            {isReset ? "Back to sign in" : isSignUp ? "Sign in" : "Create an account"}
          </button>
        </p>
      </section>
    </main>
  );
}

function LoginField({
  label,
  problem,
  hint,
  children,
}: {
  label: string;
  problem?: string;
  hint?: string;
  children: ReactElement;
}) {
  return (
    <label className={`profile-field login-field ${problem ? "login-field-problem" : ""}`}>
      <span>{label}</span>
      {children}
      {problem ? <span className="login-problem">{problem}</span> : hint && <span className="form-hint">{hint}</span>}
    </label>
  );
}
