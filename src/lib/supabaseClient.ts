import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/**
 * The code from a password reset link (?token_hash=…&type=recovery), or null. It's only used when
 * the student presses Continue, because email scanners open links on their own and would use it
 * up. It's taken out of the address right away so a refresh or a shared link doesn't carry it.
 */
function takeResetCode(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const code = params.get("type") === "recovery" ? params.get("token_hash") : null;
  if (code) window.history.replaceState(null, "", window.location.pathname);
  return code;
}
export const resetCodeFromLink = takeResetCode();

/**
 * Supabase's own reset link (the default email template) signs in before the page opens and
 * arrives as #…type=recovery, or #…error_code=… when it had expired. Read before Supabase clears it.
 */
const openingHash = new URLSearchParams(typeof window === "undefined" ? "" : window.location.hash.slice(1));
export const openedFromSupabaseResetLink = openingHash.get("type") === "recovery";
export const supabaseResetLinkFailed = openingHash.has("error_code");
if (supabaseResetLinkFailed) window.history.replaceState(null, "", window.location.pathname);

/**
 * The app's one connection to Supabase, used for clubs and for student accounts. It remembers the
 * sign-in in the browser, so returning students stay signed in. Row level security decides what it
 * can read: clubs for everyone, and a signed-in student's own saved data. Null when .env doesn't
 * have the Supabase settings.
 */
export const supabase = url && publishableKey ? createClient(url, publishableKey) : null;
