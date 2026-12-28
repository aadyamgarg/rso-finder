import {
  ETHNICITY_OPTIONS,
  GENDER_OPTIONS,
  POLITICAL_INTEREST_OPTIONS,
  POLITICAL_LEANING_OPTIONS,
  RELIGION_OPTIONS,
  type BackgroundOption,
} from "../data/backgroundOptions";
import type { Rso } from "../data/rsos";
import { caresAboutPolitics, type Profile } from "./profile";

/** How many background clubs go at the front of "more matches", so they don't crowd out the rest. */
export const BACKGROUND_MATCHES_MAX = 6;

export interface BackgroundMatch {
  rsoId: string;
  reason: string;
}

interface Answer {
  keywords: string[];
  reason: string;
}

const find = (options: BackgroundOption[], label: string) => options.find((option) => option.label === label);

const GENDER_REASONS: Record<string, string> = {
  Female: "A community for women.",
  Male: "A community for men.",
};

/** The profile's background answers that point to clubs, most specific first: heritage, faith, politics, gender. */
function answersFrom(profile: Profile): Answer[] {
  const answers: Answer[] = [];
  const add = (option: BackgroundOption | undefined, reason: string) => {
    if (option && option.keywords.length > 0) answers.push({ keywords: option.keywords, reason });
  };
  for (const label of profile.ethnicities) add(find(ETHNICITY_OPTIONS, label), `Connects with your ${label} background.`);
  add(find(RELIGION_OPTIONS, profile.religion), `A community for your faith or beliefs (${profile.religion}).`);
  if (caresAboutPolitics(profile)) {
    add(find(POLITICAL_LEANING_OPTIONS, profile.politicalLeaning), `Fits your political views (${profile.politicalLeaning}).`);
    add(find(POLITICAL_INTEREST_OPTIONS, profile.politicalInterest), "For your interest in politics.");
  }
  add(find(GENDER_OPTIONS, profile.gender), GENDER_REASONS[profile.gender] ?? "An LGBTQ+ and gender-inclusive community.");
  return answers;
}

/** Whole words only, unless the keyword ends in * ("christ*" matches "Christian"). */
export function mentions(text: string, keyword: string): boolean {
  const prefix = keyword.endsWith("*");
  const escaped = keyword.replace(/\*$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\w'])${escaped}${prefix ? "" : "(?![\\w'])"}`, "i").test(text);
}

/**
 * Clubs tied to the student's background answers, with why, for the front of the quiz's "more
 * matches". Clubs that fit more answers come first. Nothing is ever left out because of an answer.
 */
export function backgroundMatches(profile: Profile, clubs: Rso[]): BackgroundMatch[] {
  const answers = answersFrom(profile);
  if (answers.length === 0) return [];
  return clubs
    .flatMap((club) => {
      const text = `${club.name} ${club.blurb}`;
      const fits = answers.flatMap((answer, index) =>
        answer.keywords.some((keyword) => mentions(text, keyword)) ? [{ ...answer, index }] : []);
      if (fits.length === 0) return [];
      return [{ rsoId: club.id, reason: fits[0].reason, first: fits[0].index, fits: fits.length, name: club.name }];
    })
    // The most specific answer a club fits comes first (heritage before gender), then how many it fits.
    .sort((a, b) => a.first - b.first || b.fits - a.fits || a.name.localeCompare(b.name))
    .slice(0, BACKGROUND_MATCHES_MAX)
    .map(({ rsoId, reason }) => ({ rsoId, reason }));
}
