import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { MascotSays } from "./Mascot";

/**
 * Where a password reset link lands. Nothing happens until the student presses Continue: email
 * scanners open every link to check it, and would otherwise use up the one-time link first.
 */
export function ResetLinkPage({ onContinue }: { onContinue: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <main className="login-page">
      <div className="login-hero">
        <MascotSays size={96} mood="happy">
          Let's get you a new password!
        </MascotSays>
      </div>
      <section className="login-card login-continue" aria-labelledby="reset-link-heading">
        <h2 id="reset-link-heading" className="login-subheading">
          Reset your password
        </h2>
        <p>Press Continue to pick a new password for your RSO Finder account.</p>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void onContinue().finally(() => setBusy(false));
          }}
        >
          {busy ? "Checking your link…" : "Continue"} <ArrowRight size={17} />
        </button>
      </section>
    </main>
  );
}
