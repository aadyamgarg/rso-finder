import { Check } from "lucide-react";
import { useState, type FormEvent } from "react";
import { PASSWORD_MIN_LENGTH, newPasswordProblems, updatePassword } from "../lib/auth";
import { MascotSays } from "./Mascot";

interface NewPasswordPageProps {
  email: string;
  /** Called once the new password is saved; the app then opens on Home. */
  onSaved: () => void;
}

/** Where a password reset link lands: pick a new password, then the app opens. */
export function NewPasswordPage({ email, onSaved }: NewPasswordPageProps) {
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const problems = newPasswordProblems(password, repeat);
  const shown = tried ? problems : {};

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    setError(null);
    if (Object.keys(problems).length > 0) return;
    setBusy(true);
    try {
      await updatePassword(password);
      onSaved();
    } catch (caught) {
      setError((caught as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-hero">
        <MascotSays size={96} mood="happy">
          You're back! Pick a new password and I'll take you to your clubs.
        </MascotSays>
      </div>
      <section className="login-card" aria-labelledby="new-password-heading">
        <h2 id="new-password-heading" className="login-subheading">
          New password for {email}
        </h2>
        <form className="login-form" onSubmit={submit} noValidate>
          <label className={`profile-field login-field ${shown.password ? "login-field-problem" : ""}`}>
            <span>New password</span>
            <input
              type="password"
              value={password}
              autoComplete="new-password"
              onChange={(event) => setPassword(event.target.value)}
            />
            {shown.password ? (
              <span className="login-problem">{shown.password}</span>
            ) : (
              <span className="form-hint">At least {PASSWORD_MIN_LENGTH} characters.</span>
            )}
          </label>
          <label className={`profile-field login-field ${shown.repeat ? "login-field-problem" : ""}`}>
            <span>Type it again</span>
            <input
              type="password"
              value={repeat}
              autoComplete="new-password"
              onChange={(event) => setRepeat(event.target.value)}
            />
            {shown.repeat && <span className="login-problem">{shown.repeat}</span>}
          </label>
          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
            <Check size={17} /> {busy ? "Saving…" : "Save new password"}
          </button>
        </form>
      </section>
    </main>
  );
}
