// Turns the many ways a club writes its Instagram or LinkedIn address into one standard form, or
// null when it isn't a link to an account (a post, a search page, a bare domain, or something else).

/** Instagram paths that aren't accounts. */
const INSTAGRAM_NON_ACCOUNTS = new Set(["p", "reel", "reels", "explore", "stories", "accounts", "tv", "direct", "web"]);

/**
 * "instagram.com/Club_Name?igsh=…" → "https://www.instagram.com/club_name/";
 * "linkedin.com/company/club-name/about" → "https://www.linkedin.com/company/club-name/".
 */
export function normalizeSocialLink(service: "instagram" | "linkedin", raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim().startsWith("http") ? raw.trim() : `https://${raw.trim()}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (service === "instagram") {
    if (host !== "instagram.com" || parts.length === 0) return null;
    const handle = parts[0].toLowerCase();
    if (INSTAGRAM_NON_ACCOUNTS.has(handle) || !/^[a-z0-9._]{1,30}$/.test(handle)) return null;
    return `https://www.instagram.com/${handle}/`;
  }

  if (!host.endsWith("linkedin.com") || parts.length < 2) return null;
  const [kind, name] = parts;
  if (!["company", "school", "in", "showcase"].includes(kind) || !/^[\w-]{2,100}$/.test(name)) return null;
  return `https://www.linkedin.com/${kind}/${name}/`;
}
