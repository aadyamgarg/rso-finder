import { describe, expect, test } from "vitest";
import type { Rso } from "../data/rsos";
import { backgroundMatches, mentions } from "./backgroundMatch";
import { EMPTY_PROFILE, cleanProfile, parseProfile, toggleEthnicity } from "./profile";

const club = (id: string, name: string, blurb = "") => ({ id, name, blurb }) as Rso;
const CLUBS = [
  club("isa", "Indian Student Association", "Celebrating Indian culture on campus."),
  club("solar", "Illini Solar Car", "We race solar cars across Indiana."),
  club("wit", "Women in Tech"),
  club("hindu", "Hindu YUVA", "A Hindu student community."),
  club("chess", "Chess Club"),
];

describe("background matching", () => {
  test("keywords match whole words, or prefixes when they end in *", () => {
    expect(mentions("We race across Indiana", "indian")).toBe(false);
    expect(mentions("Indian Student Association", "indian")).toBe(true);
    expect(mentions("Christian Fellowship", "christ*")).toBe(true);
    expect(mentions("Illinois Women's Soccer", "men's")).toBe(false);
  });

  test("clubs tied to the student's answers come back with why, most specific answer first", () => {
    const profile = { ...EMPTY_PROFILE, gender: "Female", ethnicities: ["South Asian"], religion: "Hindu" };
    expect(backgroundMatches(profile, CLUBS)).toEqual([
      { rsoId: "isa", reason: "Connects with your South Asian background." },
      { rsoId: "hindu", reason: "A community for your faith or beliefs (Hindu)." },
      { rsoId: "wit", reason: "A community for women." },
    ]);
  });

  test("no answers, or Prefer not to say, moves nothing", () => {
    expect(backgroundMatches(EMPTY_PROFILE, CLUBS)).toEqual([]);
    expect(backgroundMatches({ ...EMPTY_PROFILE, ethnicities: ["Prefer not to say"] }, CLUBS)).toEqual([]);
  });
});

describe("background answers in the profile", () => {
  test("a profile saved before this change keeps its Sex answer as Gender", () => {
    expect(parseProfile({ name: "Sam", sex: "Female" })?.gender).toBe("Female");
  });

  test("Prefer not to say and the other ethnicities replace each other", () => {
    expect(toggleEthnicity(["East Asian"], "Prefer not to say")).toEqual(["Prefer not to say"]);
    expect(toggleEthnicity(["Prefer not to say"], "South Asian")).toEqual(["South Asian"]);
    expect(toggleEthnicity(["East Asian", "South Asian"], "East Asian")).toEqual(["South Asian"]);
  });

  test("a political leaning is dropped once the student isn't interested in politics", () => {
    const profile = { ...EMPTY_PROFILE, politicalInterest: "Not interested", politicalLeaning: "Moderate" };
    expect(cleanProfile(profile).politicalLeaning).toBe("");
  });
});
