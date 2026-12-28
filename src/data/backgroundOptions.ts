/**
 * The optional background questions in the profile, and the words in a club's name or description
 * that tie it to each answer. They only move matching clubs up in quiz results; they never hide one.
 * Keywords match whole words ("indian" doesn't match "Indiana"); one ending in * matches any word
 * starting with it ("christ*" matches "Christian").
 */

export interface BackgroundOption {
  label: string;
  keywords: string[];
}

export const PREFER_NOT_TO_SAY = "Prefer not to say";

export const GENDER_OPTIONS: BackgroundOption[] = [
  { label: "Female", keywords: ["women", "women's", "woman", "female", "sorority", "sororities", "sisterhood", "girls who"] },
  { label: "Male", keywords: ["fraternity", "fraternities", "brotherhood", "men's"] },
  { label: "Non-binary", keywords: ["lgbt*", "queer", "transgender", "nonbinary", "non-binary", "gender-inclusive"] },
  { label: "Another gender", keywords: ["lgbt*", "queer", "transgender", "gender-inclusive"] },
  { label: PREFER_NOT_TO_SAY, keywords: [] },
];

export const PRONOUN_OPTIONS = ["she/her", "he/him", "they/them", "she/they", "he/they", "Any pronouns", PREFER_NOT_TO_SAY];

/** Select all that apply. */
export const ETHNICITY_OPTIONS: BackgroundOption[] = [
  { label: "East Asian", keywords: ["chinese", "korean", "japanese", "taiwanese", "hong kong", "east asian", "asian american*"] },
  {
    label: "South Asian",
    keywords: ["indian", "pakistani", "bangladeshi", "sri lanka*", "nepal*", "desi", "south asian", "punjabi", "bhangra",
      "telugu", "tamil", "gujarati", "bengali", "malayali", "garba"],
  },
  {
    label: "Southeast Asian",
    keywords: ["filipino", "vietnamese", "thai", "cambodian", "hmong", "indonesian", "malaysian", "singapore*", "lao",
      "southeast asian"],
  },
  {
    label: "Black or African American",
    keywords: ["black student*", "black women", "black men", "black business", "black cultur*", "black engineer*",
      "black journalist*", "black association", "black muslim*", "black queer", "african*", "caribbean", "nigerian", "ghanaian", "ethiopian", "haitian", "naacp", "nsbe"],
  },
  {
    label: "Hispanic or Latino/a/x",
    keywords: ["latino", "latina", "latinx", "hispanic", "mexican", "puerto ric*", "colombian", "cuban", "shpe"],
  },
  {
    label: "Middle Eastern or North African",
    keywords: ["arab", "middle east", "persian", "iranian", "turkish", "lebanese", "egyptian", "palestinian", "kurdish"],
  },
  { label: "Native American or Indigenous", keywords: ["native american*", "indigenous", "american indian", "aises"] },
  { label: "Pacific Islander", keywords: ["pacific islander*", "asian pacific", "hawaiian", "polynesian", "samoan"] },
  { label: "White or European", keywords: ["european", "italian", "polish", "irish", "ukrainian", "german club"] },
  { label: "Multiracial", keywords: ["multiracial", "biracial", "mixed race"] },
  { label: PREFER_NOT_TO_SAY, keywords: [] },
];

export const RELIGION_OPTIONS: BackgroundOption[] = [
  {
    label: "Christian",
    keywords: ["christ*", "catholic*", "bible", "church", "gospel", "intervarsity", "cru", "chi alpha", "newman", "ministry",
      "ministries"],
  },
  { label: "Muslim", keywords: ["muslim*", "islam*", "msa", "ramadan"] },
  { label: "Jewish", keywords: ["jewish", "hillel", "chabad", "israel*", "judaism", "lgbtjew"] },
  { label: "Hindu", keywords: ["hindu*", "vedic", "bhakti"] },
  { label: "Buddhist", keywords: ["buddhis*", "dharma", "meditation"] },
  { label: "Sikh", keywords: ["sikh*"] },
  { label: "Latter-day Saint", keywords: ["latter-day", "lds"] },
  { label: "Spiritual, not religious", keywords: ["spirituality", "meditation", "mindfulness"] },
  { label: "Agnostic or atheist", keywords: ["atheist*", "agnostic*", "freethought", "humanist", "humanists"] },
  { label: "Another religion", keywords: ["interfaith"] },
  { label: PREFER_NOT_TO_SAY, keywords: [] },
];

const POLITICS_KEYWORDS = ["politic*", "debate", "advocacy", "student government", "public policy", "model united nations",
  "civic*", "election*", "voter*", "democrat*", "republican*"];

export const POLITICAL_INTEREST_OPTIONS: BackgroundOption[] = [
  { label: "Not interested", keywords: [] },
  { label: "A little", keywords: POLITICS_KEYWORDS },
  { label: "Very interested", keywords: POLITICS_KEYWORDS },
  { label: PREFER_NOT_TO_SAY, keywords: [] },
];

/** Only asked when the student is at least a little interested in politics. */
export const POLITICAL_LEANING_OPTIONS: BackgroundOption[] = [
  { label: "Progressive or liberal", keywords: ["democrats", "democratic socialis*", "left wing", "progressive politic*"] },
  { label: "Moderate", keywords: ["bipartisan", "nonpartisan", "public policy"] },
  { label: "Conservative", keywords: ["republican*", "conservative*", "turning point"] },
  { label: "Libertarian", keywords: ["libertarian*", "young americans for liberty"] },
  { label: PREFER_NOT_TO_SAY, keywords: [] },
];

export const labelsOf = (options: BackgroundOption[]) => options.map(({ label }) => label);
