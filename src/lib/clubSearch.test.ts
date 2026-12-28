import { describe, expect, test } from "vitest";
import { NO_FILTERS, activeFilterCount, searchClubs, type Club } from "./clubSearch";

function club(name: string, changes: Partial<Club> = {}): Club {
  return {
    slug: name.toLowerCase().replace(/\W+/g, "-"),
    name,
    description: "",
    descriptionSources: null,
    funFact: null,
    funFactSource: null,
    category: "Technology",
    tags: ["Technology"],
    links: { website: "https://example.com" },
    logoUrl: null,
    meetingDay: null,
    meetingTime: null,
    meetingLocation: null,
    recruitmentStatus: "unknown",
    timeCommitment: null,
    beginnerFriendly: null,
    selectivity: null,
    hasInterview: null,
    membershipFees: null,
    membershipRequirements: null,
    ...changes,
  };
}

const clubs = [
  club("Agentic AI @ UIUC", { description: "Build AI agents.", beginnerFriendly: true }),
  club("Machine Learning Club", { description: "Projects in machine learning.", recruitmentStatus: "closed" }),
  club("Maintenance Crew", { description: "We maintain bikes.", category: "Service", tags: ["Community Service & Philanthropy"] }),
  club("Robotics Team", { description: "Robots!", tags: ["Technology", "Engineering & Mathematics"], timeCommitment: "serious" }),
];

const names = (result: Club[]) => result.map((c) => c.name);

describe("searchClubs", () => {
  test("no search and no filters shows every club, A to Z", () => {
    expect(names(searchClubs(clubs, NO_FILTERS, "relevance"))).toEqual([
      "Agentic AI @ UIUC",
      "Machine Learning Club",
      "Maintenance Crew",
      "Robotics Team",
    ]);
  });

  test("'ai' matches the whole word and its synonyms, not 'maintain'", () => {
    expect(names(searchClubs(clubs, { ...NO_FILTERS, query: "AI" }, "relevance"))).toEqual([
      "Agentic AI @ UIUC",
      "Machine Learning Club",
    ]);
  });

  test("longer words match the start of a word, and every word must match", () => {
    expect(names(searchClubs(clubs, { ...NO_FILTERS, query: "robot" }, "relevance"))).toEqual(["Robotics Team"]);
    expect(searchClubs(clubs, { ...NO_FILTERS, query: "robot bikes" }, "relevance")).toEqual([]);
  });

  // Typing a club's full name, brackets and all, found nothing: "(wcs)" was looked for as a word.
  test("a club's exact name finds it, even with brackets or a trailing comma", () => {
    const wcs = club("Women in Computer Science (WCS)", { description: "Community for women in CS." });
    expect(names(searchClubs([...clubs, wcs], { ...NO_FILTERS, query: "Women in Computer Science (WCS)" }, "relevance")))
      .toEqual(["Women in Computer Science (WCS)"]);
    expect(names(searchClubs(clubs, { ...NO_FILTERS, query: "Robotics, team" }, "relevance"))).toEqual(["Robotics Team"]);
    expect(searchClubs(clubs, { ...NO_FILTERS, query: "( )" }, "relevance")).toHaveLength(clubs.length);
  });

  test("filters combine: AI clubs that are beginner-friendly and accepting members", () => {
    const filters = { ...NO_FILTERS, query: "ai", beginnerFriendlyOnly: true, acceptingMembersOnly: true };
    expect(names(searchClubs(clubs, filters, "relevance"))).toEqual(["Agentic AI @ UIUC"]);
    expect(names(searchClubs(clubs, { ...NO_FILTERS, query: "ai", acceptingMembersOnly: true }, "relevance"))).toEqual([
      "Agentic AI @ UIUC",
    ]);
  });

  test("category, tag, and time commitment filters", () => {
    expect(names(searchClubs(clubs, { ...NO_FILTERS, category: "Service" }, "relevance"))).toEqual(["Maintenance Crew"]);
    expect(names(searchClubs(clubs, { ...NO_FILTERS, tags: ["Engineering & Mathematics"] }, "relevance"))).toEqual([
      "Robotics Team",
    ]);
    expect(names(searchClubs(clubs, { ...NO_FILTERS, timeCommitments: ["serious"] }, "relevance"))).toEqual([
      "Robotics Team",
    ]);
  });

  test("sorts Z to A when asked", () => {
    expect(names(searchClubs(clubs, NO_FILTERS, "name-desc"))[0]).toBe("Robotics Team");
  });

  test("counts active filters for the Filters button", () => {
    expect(activeFilterCount(NO_FILTERS)).toBe(0);
    expect(activeFilterCount({ ...NO_FILTERS, query: "ai", tags: ["a", "b"], beginnerFriendlyOnly: true })).toBe(3);
  });
});
