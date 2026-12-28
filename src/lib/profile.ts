import {
  ETHNICITY_OPTIONS,
  GENDER_OPTIONS,
  POLITICAL_INTEREST_OPTIONS,
  POLITICAL_LEANING_OPTIONS,
  PREFER_NOT_TO_SAY,
  PRONOUN_OPTIONS,
  RELIGION_OPTIONS,
  labelsOf,
} from "../data/backgroundOptions";
import { ALL_MAJORS, HOBBIES, UNDECIDED_MAJOR } from "../data/quizOptions";
import { INTERESTS, type InterestTag } from "../data/rsos";

/**
 * Who the student is, saved to their account so the quiz and Home don't have to ask again. Every
 * field is optional. The background answers (gender through political leaning) are private to the
 * student's account and only move related clubs up in quiz results.
 */
export interface Profile {
  name: string;
  /** One of GENDER_OPTIONS, or "" when not given. Saved profiles from before call this "sex". */
  gender: string;
  /** One of PRONOUN_OPTIONS, or "". */
  pronouns: string;
  /** Labels from ETHNICITY_OPTIONS; "Prefer not to say" is only ever alone. */
  ethnicities: string[];
  /** One of RELIGION_OPTIONS, or "". */
  religion: string;
  /** One of POLITICAL_INTEREST_OPTIONS, or "". */
  politicalInterest: string;
  /** One of POLITICAL_LEANING_OPTIONS, or "". Cleared when not interested in politics. */
  politicalLeaning: string;
  /** A major from the quiz list, UNDECIDED_MAJOR, or "" when not given. */
  major: string;
  /** One of YEAR_OPTIONS, or "" when not given. */
  year: string;
  /** Labels from HOBBIES. */
  hobbies: string[];
  interests: InterestTag[];
  /** True once the student finished or skipped the setup shown after creating an account. */
  setupDone: boolean;
}

export const EMPTY_PROFILE: Profile = {
  name: "", gender: "", pronouns: "", ethnicities: [], religion: "", politicalInterest: "", politicalLeaning: "",
  major: "", year: "", hobbies: [], interests: [], setupDone: false,
};

export const NAME_MAX_LENGTH = 60;
export const YEAR_OPTIONS = ["Freshman", "Sophomore", "Junior", "Senior", "Fifth year or more"];

const MAJORS = new Set([UNDECIDED_MAJOR, ...ALL_MAJORS]);
const ETHNICITY_ORDER = labelsOf(ETHNICITY_OPTIONS);
const HOBBY_LABELS = new Set(HOBBIES.map(({ label }) => label));
const INTEREST_TAGS = new Set<string>(INTERESTS.map(({ tag }) => tag));

function pick(value: unknown, allowed: Set<string> | string[]): string {
  const options = Array.isArray(allowed) ? new Set(allowed) : allowed;
  return typeof value === "string" && options.has(value) ? value : "";
}

function pickAll(value: unknown, allowed: Set<string>): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && allowed.has(item)) : [];
}

/**
 * Reads a saved profile, keeping only values the app still offers (a renamed major or hobby is
 * dropped rather than shown wrong). Returns undefined for data that isn't a profile at all.
 */
export function parseProfile(saved: unknown): Profile | undefined {
  if (typeof saved !== "object" || saved === null) return undefined;
  const data = saved as Record<string, unknown>;
  return {
    name: typeof data.name === "string" ? data.name.trim().slice(0, NAME_MAX_LENGTH) : "",
    gender: pick(data.gender ?? data.sex, labelsOf(GENDER_OPTIONS)),
    pronouns: pick(data.pronouns, PRONOUN_OPTIONS),
    ethnicities: pickAll(data.ethnicities, new Set(ETHNICITY_ORDER)),
    religion: pick(data.religion, labelsOf(RELIGION_OPTIONS)),
    politicalInterest: pick(data.politicalInterest, labelsOf(POLITICAL_INTEREST_OPTIONS)),
    politicalLeaning: pick(data.politicalLeaning, labelsOf(POLITICAL_LEANING_OPTIONS)),
    major: pick(data.major, MAJORS),
    year: pick(data.year, YEAR_OPTIONS),
    hobbies: pickAll(data.hobbies, HOBBY_LABELS),
    interests: pickAll(data.interests, INTEREST_TAGS) as InterestTag[],
    setupDone: data.setupDone === true,
  };
}

/** Whether politics questions past "are you interested" apply. */
export function caresAboutPolitics(profile: Pick<Profile, "politicalInterest">): boolean {
  return profile.politicalInterest === "A little" || profile.politicalInterest === "Very interested";
}

/** Picking "Prefer not to say" clears the others, and picking another clears it. */
export function toggleEthnicity(current: string[], label: string): string[] {
  if (label === PREFER_NOT_TO_SAY) return current.includes(label) ? [] : [label];
  const others = current.filter((each) => each !== PREFER_NOT_TO_SAY);
  return others.includes(label) ? others.filter((each) => each !== label) : [...others, label];
}

/**
 * Shown after an account is created, until finished or skipped. The sign-up name alone doesn't
 * count as a filled-in profile, since it's copied in automatically.
 */
export function needsSetup(profile: Profile): boolean {
  return !profile.setupDone && isProfileEmpty({ ...profile, name: "" });
}

const HOBBY_ORDER = HOBBIES.map(({ label }) => label);
const INTEREST_ORDER = INTERESTS.map(({ tag }) => tag);

/** What gets saved: the name trimmed, and hobbies and interests in the order the page lists them. */
export function cleanProfile(profile: Profile): Profile {
  return {
    ...profile,
    name: profile.name.trim().slice(0, NAME_MAX_LENGTH),
    ethnicities: ETHNICITY_ORDER.filter((label) => profile.ethnicities.includes(label)),
    politicalLeaning: caresAboutPolitics(profile) ? profile.politicalLeaning : "",
    hobbies: HOBBY_ORDER.filter((label) => profile.hobbies.includes(label)),
    interests: INTEREST_ORDER.filter((tag) => profile.interests.includes(tag)),
  };
}

/** Nothing filled in. Whether setup was done doesn't count as something filled in. */
export function isProfileEmpty(profile: Profile): boolean {
  return JSON.stringify(cleanProfile({ ...profile, setupDone: false })) === JSON.stringify(EMPTY_PROFILE);
}

export function profilesEqual(a: Profile, b: Profile): boolean {
  return JSON.stringify(cleanProfile(a)) === JSON.stringify(cleanProfile(b));
}
