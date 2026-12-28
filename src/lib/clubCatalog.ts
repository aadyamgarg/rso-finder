import type { InterestTag, Rso } from "../data/rsos";
import type { Club } from "./clubSearch";

/** Which quiz interests each OneIllinois category counts as. Categories not listed here count as none. */
const INTERESTS_BY_ONEILLINOIS_TAG: Record<string, InterestTag[]> = {
  Technology: ["tech"],
  "Information & Data Sciences": ["tech"],
  "Engineering & Mathematics": ["engineering"],
  "Affiliation: Grainger College of Engineering": ["engineering"],
  Business: ["business"],
  "Identity & Culture": ["cultural"],
  International: ["cultural"],
  Faith: ["cultural"],
  "Religion & Spirituality": ["cultural"],
  "Community Service & Philanthropy": ["service"],
  "Advocacy & Activism": ["service"],
  "Environmental & Sustainability": ["service"],
  "Media Arts": ["arts"],
  "Performance Arts": ["arts"],
  Education: ["academic"],
  Humanities: ["academic"],
  "Life & Physical Sciences": ["academic"],
  "Social & Behavioral Sciences": ["academic"],
  "Health & Human Sciences": ["academic"],
  Law: ["academic"],
  Honorary: ["academic"],
  "Pedagogy & Instruction": ["academic"],
  Agricultural: ["academic"],
  Veterinary: ["academic"],
  "Ideology & Politics": ["academic"],
  "Athletic & Recreation": ["sports"],
  "Club Sports": ["sports"],
  "Health & Wellness": ["sports"],
  Social: ["social"],
  "Social & Leisure": ["social"],
  "Social Fraternities & Sororities": ["social"],
};

export function interestsFromOneIllinoisTags(tags: string[]): InterestTag[] {
  return [...new Set(tags.flatMap((tag) => INTERESTS_BY_ONEILLINOIS_TAG[tag] ?? []))];
}

const SEE_LISTING = "See the club's OneIllinois page.";

/** A database club in the shape the rest of the app uses. Details the listing doesn't give stay null. */
export function clubToRso(club: Club): Rso {
  return {
    id: club.slug,
    name: club.name,
    category: club.category,
    tags: interestsFromOneIllinoisTags(club.tags),
    blurb: club.description,
    blurbSources: club.descriptionSources,
    cost: club.membershipFees ?? SEE_LISTING,
    joinProcess: club.membershipRequirements ?? SEE_LISTING,
    selectivity: club.selectivity,
    hasInterview: club.hasInterview,
    timeCommitment: club.timeCommitment,
    beginnerFriendly: club.beginnerFriendly,
    meetingDay: club.meetingDay,
    meetingTime: club.meetingTime,
    location: club.meetingLocation,
    building: null,
    logoUrl: club.logoUrl,
    links: club.links,
    funFact: club.funFact,
    funFactSource: club.funFactSource,
  };
}
