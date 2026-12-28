import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { disconnectAccount } from "./accountSync";
import {
  openedFromSupabaseResetLink,
  resetCodeFromLink,
  supabase,
  supabaseResetLinkFailed,
} from "./supabaseClient";

export const PASSWORD_MIN_LENGTH = 8;
export const UNIVERSITY_EMAIL_DOMAIN = "illinois.edu";

/** Remembers that this browser has signed in before, so the login page opens on "Sign in". */
const SIGNED_IN_BEFORE_KEY = "rso-finder:signed-in-before";

export interface SignUpDetails {
  name: string;
  email: string;
  password: string;
}

/** What's wrong with the sign-up form, field by field. Empty when it can be sent. */
export function signUpProblems({ name, email, password }: SignUpDetails): Partial<Record<keyof SignUpDetails, string>> {
  const problems: Partial<Record<keyof SignUpDetails, string>> = {};
  if (!name.trim()) problems.name = "Enter your name.";
  if (!email.trim()) problems.email = "Enter your Illinois email.";
  else if (!isUniversityEmail(email)) problems.email = `Use your @${UNIVERSITY_EMAIL_DOMAIN} email.`;
  if (password.length < PASSWORD_MIN_LENGTH) {
    problems.password = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  return problems;
}

/** What's wrong with a new password and its repeat. Empty when it can be saved. */
export function newPasswordProblems(password: string, repeat: string): { password?: string; repeat?: string } {
  if (password.length < PASSWORD_MIN_LENGTH) return { password: `Use at least ${PASSWORD_MIN_LENGTH} characters.` };
  if (password !== repeat) return { repeat: "The two passwords don't match." };
  return {};
}

export function isUniversityEmail(email: string): boolean {
  return new RegExp(`^[^\\s@]+@${UNIVERSITY_EMAIL_DOMAIN.replace(".", "\\.")}$`, "i").test(email.trim());
}

/** Supabase's error messages, reworded for students. */
function friendlyError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("invalid login credentials")) {
    return "That email and password don't match an account. Check them, or create an account.";
  }
  if (text.includes("already registered") || text.includes("already exists")) {
    return "There's already an account with that email. Sign in instead.";
  }
  if (text.includes("email not confirmed")) return "Confirm your email first, using the link sent to your inbox.";
  if (text.includes("should be different")) return "That's your current password. Pick a new one.";
  if (text.includes("rate limit")) return "Too many tries in a row. Wait a few minutes, then try again.";
  if (text.includes("fetch") || text.includes("network")) {
    return "Couldn't reach the server. Check your internet connection and try again.";
  }
  return message;
}

function requireClient() {
  if (!supabase) throw new Error("Sign-in isn't set up: the Supabase settings are missing from .env.");
  return supabase;
}

/**
 * Creates the account. Returns true when the student is signed in right away, false when Supabase
 * is set to email a confirmation link first.
 */
export async function signUp({ name, email, password }: SignUpDetails): Promise<boolean> {
  const { data, error } = await requireClient().auth.signUp({
    email: email.trim(),
    password,
    options: { data: { name: name.trim() } },
  });
  if (error) throw new Error(friendlyError(error.message));
  // With "Confirm email" off, an email that already has an account comes back with no identities.
  if (data.user && data.user.identities?.length === 0) throw new Error(friendlyError("already registered"));
  return data.session !== null;
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await requireClient().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(friendlyError(error.message));
}

/**
 * Emails a link that opens this site signed in, ready to pick a new password. Says nothing about
 * whether the email has an account, so nobody can use it to check who has signed up.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await requireClient().auth.resetPasswordForEmail(email.trim(), {
    redirectTo: window.location.origin,
  });
  if (error) throw new Error(friendlyError(error.message));
}

/** Saves a new password for the signed-in student (after opening a reset link). */
export async function updatePassword(password: string): Promise<void> {
  const { error } = await requireClient().auth.updateUser({ password });
  if (error) throw new Error(friendlyError(error.message));
}

export const RESET_LINK_PROBLEM =
  "That reset link has expired or was already used. Use Forgot password to get a new one.";

export interface PasswordRecovery {
  /** A reset link was opened and is waiting for the student to press Continue. */
  linkWaiting: boolean;
  /** The link worked: the student is signed in and must pick a new password. */
  choosingPassword: boolean;
  /** Why the link didn't work, for the login page. */
  linkProblem: string | null;
  /** Uses the link's code to sign in. Called by the Continue button, never on its own. */
  continueWithLink: () => Promise<void>;
  /** Called once the new password is saved, to open the app. */
  finish: () => void;
}

/**
 * Walks a reset link through Continue → pick a new password → the app. Also handles Supabase's
 * own link style, which skips Continue, in case the email template is ever reset to the default.
 */
export function usePasswordRecovery(): PasswordRecovery {
  const [code, setCode] = useState(resetCodeFromLink);
  const [choosingPassword, setChoosingPassword] = useState(openedFromSupabaseResetLink);
  const [linkProblem, setLinkProblem] = useState(supabaseResetLinkFailed ? RESET_LINK_PROBLEM : null);

  // Supabase's own reset link signs in on arrival; still ask for the new password before the app.
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setChoosingPassword(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function continueWithLink() {
    const client = requireClient();
    if (!code) return;
    // If someone else is signed in on this browser, sign them out first so their saved clubs
    // can't end up in this account.
    const { data } = await client.auth.getSession();
    if (data.session) {
      await disconnectAccount();
      await client.auth.signOut();
    }
    const { error } = await client.auth.verifyOtp({ token_hash: code, type: "recovery" });
    setCode(null);
    if (error) setLinkProblem(RESET_LINK_PROBLEM);
    else setChoosingPassword(true);
  }

  return {
    linkWaiting: code !== null,
    choosingPassword,
    linkProblem,
    continueWithLink,
    finish: () => setChoosingPassword(false),
  };
}

export async function signOut(): Promise<void> {
  await requireClient().auth.signOut();
}

/**
 * Deletes the signed-in student's account and everything in it, including their posts (the database's
 * delete_my_account function), then ends the session in this browser. The account no longer exists, so
 * only this browser's session is cleared.
 */
export async function deleteMyAccount(): Promise<void> {
  const client = requireClient();
  const { error } = await client.rpc("delete_my_account");
  if (error) throw new Error("Your account couldn't be deleted. Check your internet connection and try again.");
  await client.auth.signOut({ scope: "local" });
}

export function hasSignedInBefore(): boolean {
  try {
    return localStorage.getItem(SIGNED_IN_BEFORE_KEY) === "true";
  } catch {
    return false;
  }
}

function rememberSignedIn() {
  try {
    localStorage.setItem(SIGNED_IN_BEFORE_KEY, "true");
  } catch {
    // Only decides which form the login page opens on.
  }
}

export type AuthState = { status: "loading" } | { status: "signed-out" } | { status: "signed-in"; session: Session };

/**
 * The current sign-in, kept up to date. Supabase remembers it in the browser, so a returning
 * student starts signed in.
 */
export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>(supabase ? { status: "loading" } : { status: "signed-out" });

  useEffect(() => {
    if (!supabase) return;
    const show = (session: Session | null) => {
      if (session) rememberSignedIn();
      // Keep the same object while the same student stays signed in (token refreshes), so the app
      // doesn't reload their data every hour.
      setState((current) =>
        session
          ? current.status === "signed-in" && current.session.user.id === session.user.id
            ? current
            : { status: "signed-in", session }
          : { status: "signed-out" },
      );
    };
    void supabase.auth.getSession().then(({ data }) => show(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => show(session));
    return () => data.subscription.unsubscribe();
  }, []);

  return state;
}
