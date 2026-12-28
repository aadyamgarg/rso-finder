import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import App from "./App";
import { LoginPage } from "./components/LoginPage";
import { NewPasswordPage } from "./components/NewPasswordPage";
import { ResetLinkPage } from "./components/ResetLinkPage";
import { MascotSays } from "./components/Mascot";
import { connectAccount, disconnectAccount, forgetAccount, pullLatest, uploadNow } from "./lib/accountSync";
import { deleteMyAccount, signOut, useAuth, usePasswordRecovery } from "./lib/auth";
import { studentDataStore } from "./lib/studentData";
import { useTheme } from "./lib/theme";
import { supabase } from "./lib/supabaseClient";

/**
 * How loading the account went for one sign-in. Until there's one for the current sign-in and
 * attempt, it's loading. A new sign-in is a new session, so it always loads afresh.
 */
type AccountLoad = { session: Session; attempt: number; status: "ready" | "error" };

/**
 * Shows the login page until a student signs in, then loads their account into the browser and
 * opens the app. Without Supabase settings (a fresh clone with no .env) the app opens as it did
 * before accounts, saving only in the browser.
 */
export function AuthGate() {
  const auth = useAuth();
  // The login and loading screens follow the device's light/dark setting too. Once the app opens,
  // its own useTheme adds the sun/moon button.
  useTheme();
  const recovery = usePasswordRecovery();
  const [load, setLoad] = useState<AccountLoad | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** Shown on the login page right after a student deletes their account. */
  const [deletedNotice, setDeletedNotice] = useState<string | null>(null);
  const session = auth.status === "signed-in" ? auth.session : null;

  useEffect(() => {
    if (!supabase || !session) return;
    let cancelled = false;
    const name = (session.user.user_metadata as { name?: string }).name ?? "";
    connectAccount(studentDataStore(supabase, session.user.id), name).then(
      () => !cancelled && setLoad({ session, attempt, status: "ready" }),
      () => !cancelled && setLoad({ session, attempt, status: "error" }),
    );
    return () => {
      cancelled = true;
    };
  }, [session, attempt]);

  // Picks up changes from other devices when the student comes back to this tab, and sends
  // waiting changes when they leave it (closing a phone tab doesn't wait for the usual delay).
  const current = session && load?.session === session && load.attempt === attempt ? load : null;
  const ready = current?.status === "ready";
  useEffect(() => {
    if (!ready) return;
    const onVisibilityChange = () => void (document.hidden ? uploadNow() : pullLatest());
    const onFocus = () => void pullLatest();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onFocus);
    };
  }, [ready]);

  const handleSignOut = useCallback(async () => {
    await disconnectAccount();
    await signOut();
    setLoad(null);
  }, []);

  const handleDeleteAccount = useCallback(async () => {
    await deleteMyAccount();
    forgetAccount();
    setLoad(null);
    setDeletedNotice("Your account and everything in it, including your posts, were deleted.");
  }, []);

  if (!supabase) return <App />;
  // A reset link waits for Continue, so an email scanner opening it doesn't use it up.
  if (recovery.linkWaiting) return <ResetLinkPage onContinue={recovery.continueWithLink} />;
  if (auth.status === "loading") return <GateMessage>Getting things ready…</GateMessage>;
  if (!session) return <LoginPage notice={recovery.linkProblem ?? deletedNotice} />;
  // A password reset link signs the student in; they pick a new password before the app opens.
  if (recovery.choosingPassword) {
    return <NewPasswordPage email={session.user.email ?? "your account"} onSaved={recovery.finish} />;
  }

  if (current?.status === "error") {
    return (
      <GateMessage>
        I couldn't load your saved clubs. Check your internet connection and try again.
        <span className="gate-actions">
          <button type="button" className="btn btn-primary" onClick={() => setAttempt((count) => count + 1)}>
            Try again
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => void handleSignOut()}>
            Sign out
          </button>
        </span>
      </GateMessage>
    );
  }
  if (!ready) return <GateMessage>Loading your clubs…</GateMessage>;

  // Keyed by student, so a different account never sees the previous one's state.
  return <App key={session.user.id} account={{ email: session.user.email ?? "", onSignOut: handleSignOut, onDeleteAccount: handleDeleteAccount }} />;
}

function GateMessage({ children }: { children: ReactNode }) {
  return (
    <main className="gate-message" role="status">
      <MascotSays size={88} mood="thinking">
        {children}
      </MascotSays>
    </main>
  );
}
