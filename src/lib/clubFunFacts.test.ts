import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { clubToRso } from "./clubCatalog";
import type { Club } from "./clubSearch";

// data/club-fun-facts.json is written by hand; every fact needs a real source.
const { facts } = JSON.parse(readFileSync("data/club-fun-facts.json", "utf8")) as {
  facts: Record<string, { name: string; fact: string; source: string }>;
};

describe("club fun facts (data/club-fun-facts.json)", () => {
  test("each is a full sentence with a web source", () => {
    expect(Object.keys(facts).length).toBeGreaterThan(0);
    for (const { name, fact, source } of Object.values(facts)) {
      expect(fact.length, name).toBeGreaterThan(30);
      expect(fact.length, name).toBeLessThanOrEqual(400);
      expect(fact, name).toMatch(/\.$/);
      expect(source, name).toMatch(/^https:\/\//);
    }
  });

  test("a database club's fun fact and source reach the details pop-up", () => {
    const club = {
      slug: "illini-run-club", name: "Illini Run Club", description: "Runs.", descriptionSources: null,
      funFact: "Every Sunday at 10 a.m., the club meets on the Main Quad.", funFactSource: "https://example.org/run",
      category: "Sports", tags: [], links: { website: "https://example.org" }, logoUrl: null, meetingDay: null,
      meetingTime: null, meetingLocation: null, recruitmentStatus: "unknown", timeCommitment: null, beginnerFriendly: null,
      selectivity: null, hasInterview: null, membershipFees: null, membershipRequirements: null,
    } satisfies Club;
    const rso = clubToRso(club);
    expect(rso.funFact).toBe(club.funFact);
    expect(rso.funFactSource).toBe(club.funFactSource);
  });
});
