const NEW_THIS_VISIT_KEY = "rso-finder:new-this-visit";

/**
 * Whether this student started this visit as brand new (no quiz answers or shortlist yet), so Home
 * can say "Hi" instead of "Welcome back" right after their first quiz. It's kept for this browser
 * tab only, so a refresh still counts as the same visit, and closing the tab ends it. `who` keeps
 * one student's first visit from carrying over to another account signed in on the same tab.
 */
export function startedNewThisVisit(who: string, isNewNow: boolean): boolean {
  try {
    if (isNewNow) sessionStorage.setItem(NEW_THIS_VISIT_KEY, who);
    return sessionStorage.getItem(NEW_THIS_VISIT_KEY) === who;
  } catch {
    // Storage can be blocked (some private modes); then only what we see now can tell.
    return isNewNow;
  }
}
