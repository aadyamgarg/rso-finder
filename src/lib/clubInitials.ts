// Initials badges for clubs without a logo: "CCC" for Cosmetic Chemistry Club, "ΦΜΑ" for Phi Mu Alpha.

const GREEK: Record<string, string> = {
  alpha: "Α", beta: "Β", gamma: "Γ", delta: "Δ", epsilon: "Ε", zeta: "Ζ", eta: "Η", theta: "Θ",
  iota: "Ι", kappa: "Κ", lambda: "Λ", mu: "Μ", nu: "Ν", xi: "Ξ", omicron: "Ο", pi: "Π", rho: "Ρ",
  sigma: "Σ", tau: "Τ", upsilon: "Υ", phi: "Φ", chi: "Χ", psi: "Ψ", omega: "Ω",
};

/** Words that don't make it into initials. */
const SKIPPED = new Set(["of", "the", "and", "at", "for", "in", "on", "to", "a", "an", "&", "-", "+", "@", "uiuc", "illinois", "urbana", "champaign", "urbana-champaign", "university", "inc", "inc."]);

/** "...at the University of Illinois at Urbana-Champaign" and similar campus tags add nothing. */
const CAMPUS_SUFFIX = /\s+(at|@|of)\s+(the\s+)?(university\s+of\s+illinois|uiuc|illinois|u\s*of\s*i)\b.*$/i;

const MAX_LETTERS = 4;

/**
 * Up to four letters standing for a club's name (five when the name is itself an acronym, like TAMID). A short acronym the club gives in brackets wins
 * ("Film Score Orchestra (FSO)" → FSO); a name starting with Greek letters uses them
 * ("Phi Mu Alpha Sinfonia" → ΦΜΑ); otherwise the first letter of each main word.
 */
export function clubInitials(name: string): string {
  const bracketed = name.match(/\(([A-Za-z0-9&]{2,4})\)/)?.[1];
  if (bracketed && bracketed !== "UIUC") return bracketed.toUpperCase();
  // "JET - Jewish Education Team": the acronym the club leads with.
  const leading = name.match(/^([A-Z0-9]{2,4}) - /)?.[1];
  if (leading) return leading;

  const words = name.trim().split(/\s+/);
  const greek: string[] = [];
  for (const word of words) {
    const letter = GREEK[word.toLowerCase().replace(/[^a-z]/g, "")];
    if (!letter) break;
    greek.push(letter);
  }
  if (greek.length >= 2) return greek.slice(0, 3).join("");

  const main = name
    .replace(/\(.*?\)/g, " ")
    .replace(CAMPUS_SUFFIX, "")
    // "Pre-Optometry" and "Life-Line" are two words; "LCMS-U" and "Urbana-Champaign" aren't.
    .replace(/\b([A-Z][a-z]+)-([A-Z][a-z]+)\b/g, "$1 $2")
    .split(/[\s/]+/)
    .map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    // "Illinois" and "UIUC" say nothing, except as the first word ("Illinois Robotics in Space").
    .filter((word, index) => word && (index === 0 ? !/^(the|a|an)$/i.test(word) : !SKIPPED.has(word.toLowerCase())));
  if (main.length === 1) {
    const only = main[0].split("@")[0];
    // Already an acronym ("TAMID", "ACM@UIUC" → ACM).
    if (only === only.toUpperCase()) return only.slice(0, MAX_LETTERS + 1);
    // Joined-up words: a letter for each capital or number ("IlliniThon" → IT, "Cards4Kids" → C4K).
    const parts = only.match(/[\p{Lu}][\p{Ll}]*|\d+|^[\p{Ll}]+/gu) ?? [only];
    return parts.map((part) => part[0].toUpperCase()).join("").slice(0, MAX_LETTERS);
  }
  const letters = main.map((word) => word[0].toUpperCase()).join("");
  return letters.slice(0, MAX_LETTERS) || name.trim()[0]?.toUpperCase() || "?";
}

/** One of the badge colours, always the same for the same club. */
export function badgeColor(name: string, colors: number): number {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % colors;
}
