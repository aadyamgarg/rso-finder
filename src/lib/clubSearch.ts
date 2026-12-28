import type { ClubLinks, Commitment, Selectivity, Weekday } from "../data/rsos";

/** A club from the database, in the shape the Browse tab uses. */
export interface Club {
  slug: string;
  name: string;
  description: string;
  /** Set when `description` is a summary written from these pages, not the club's own words. */
  descriptionSources: string[] | null;
  /** One true, sourced fact about the club, or null. */
  funFact: string | null;
  funFactSource: string | null;
  category: string;
  tags: string[];
  links: ClubLinks;
  logoUrl: string | null;
  meetingDay: Weekday | null;
  /** e.g. "6:00 PM–7:00 PM", or null when unknown. */
  meetingTime: string | null;
  meetingLocation: string | null;
  recruitmentStatus: "open" | "rolling" | "closed" | "unknown";
  timeCommitment: Commitment | null;
  beginnerFriendly: boolean | null;
  selectivity: Selectivity | null;
  hasInterview: boolean | null;
  membershipFees: string | null;
  membershipRequirements: string | null;
}

export interface ClubFilters {
  query: string;
  /** null means every category. */
  category: string | null;
  /** A club matches if it has any of these. Empty means every tag. */
  tags: string[];
  /** Hide clubs whose membership is listed as closed. */
  acceptingMembersOnly: boolean;
  /** A club matches if its time commitment is any of these. Empty means any. */
  timeCommitments: Commitment[];
  beginnerFriendlyOnly: boolean;
}

export const NO_FILTERS: ClubFilters = {
  query: "",
  category: null,
  tags: [],
  acceptingMembersOnly: false,
  timeCommitments: [],
  beginnerFriendlyOnly: false,
};

export type SortOrder = "relevance" | "name-asc" | "name-desc";

/** Searching for the key also finds clubs that only use one of these phrases. */
const SYNONYMS: Record<string, string[]> = {
  ai: ["artificial intelligence", "machine learning"],
  ml: ["machine learning"],
  cs: ["computer science"],
  premed: ["pre-med", "medical", "medicine"],
  "pre-med": ["premed", "medical", "medicine"],
};

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * How to recognize one search word. Short words must match a whole word, so "ai" doesn't match
 * "maintain"; longer words may start a word, so "robot" matches "robotics".
 */
function termPattern(term: string): RegExp {
  const alternatives = [term, ...(SYNONYMS[term] ?? [])].map((phrase) => {
    const escaped = escapeRegExp(phrase);
    return phrase.length <= 3 ? `\\b${escaped}\\b` : `\\b${escaped}`;
  });
  return new RegExp(alternatives.join("|"), "i");
}

/** 0 if the club doesn't match every word; otherwise higher when words appear in the name or tags. */
function relevance(club: Club, patterns: RegExp[]): number {
  let score = 0;
  for (const pattern of patterns) {
    if (pattern.test(club.name)) score += 3;
    else if (club.tags.some((tag) => pattern.test(tag))) score += 2;
    else if (pattern.test(club.description)) score += 1;
    else return 0;
  }
  return score;
}

/** Whether a club passes every filter except the search words. */
export function passesFilters(club: Club, filters: ClubFilters): boolean {
  if (filters.category && club.category !== filters.category) return false;
  if (filters.tags.length > 0 && !filters.tags.some((tag) => club.tags.includes(tag))) return false;
  if (filters.acceptingMembersOnly && club.recruitmentStatus === "closed") return false;
  if (
    filters.timeCommitments.length > 0 &&
    !(club.timeCommitment && filters.timeCommitments.includes(club.timeCommitment))
  ) {
    return false;
  }
  if (filters.beginnerFriendlyOnly && club.beginnerFriendly !== true) return false;
  return true;
}

/** The clubs that match the search words and every filter, in the chosen order. */
export function searchClubs(clubs: Club[], filters: ClubFilters, sort: SortOrder): Club[] {
  // Punctuation at the edges of a word ("(WCS)", "Club,") would stop it matching; inside a word it stays ("pre-med").
  const terms = filters.query
    .toLowerCase()
    .split(/\s+/)
    .map((term) => term.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter(Boolean);
  const patterns = terms.map(termPattern);
  const scored = clubs
    .filter((club) => passesFilters(club, filters))
    .map((club) => ({ club, score: patterns.length > 0 ? relevance(club, patterns) : 1 }))
    .filter(({ score }) => score > 0);

  const byName = (a: Club, b: Club) => a.name.localeCompare(b.name);
  scored.sort((a, b) => {
    if (sort === "name-desc") return byName(b.club, a.club);
    if (sort === "relevance" && b.score !== a.score) return b.score - a.score;
    return byName(a.club, b.club);
  });
  return scored.map(({ club }) => club);
}

/** How many filters are switched on, for the "Filters (3)" button. */
export function activeFilterCount(filters: ClubFilters): number {
  return (
    (filters.category ? 1 : 0) +
    filters.tags.length +
    (filters.acceptingMembersOnly ? 1 : 0) +
    filters.timeCommitments.length +
    (filters.beginnerFriendlyOnly ? 1 : 0)
  );
}

/** Each value's number of clubs, most common first. */
export function countValues(values: string[]): { value: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}
