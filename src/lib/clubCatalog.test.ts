import { describe, expect, test } from "vitest";
import { clubToRso, interestsFromOneIllinoisTags } from "./clubCatalog";
import type { Club } from "./clubSearch";

const chessClub: Club = {
  slug: "chess-club",
  name: "Chess Club",
  description: "Casual and competitive chess every week.",
  descriptionSources: null,
  funFact: null,
  funFactSource: null,
  category: "Social & Leisure",
  tags: ["Social & Leisure", "Education", "Faith", "Something New"],
  links: { website: "https://one.illinois.edu/ChessClub/" },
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
 
};

describe("clubToRso", () => {
  test("turns OneIllinois categories into quiz interests, ignoring unknown ones", () => {
    expect(interestsFromOneIllinoisTags(chessClub.tags)).toEqual(["social", "academic", "cultural"]);
    expect(interestsFromOneIllinoisTags(["Performance Arts", "Media Arts"])).toEqual(["arts"]);
  });

  test("leaves details the listing doesn't give as unknown instead of making them up", () => {
    const rso = clubToRso(chessClub);
    expect(rso).toMatchObject({
      id: "chess-club",
      name: "Chess Club",
      blurb: chessClub.description,
      meetingDay: null,
      meetingTime: null,
      location: null,
      selectivity: null,
      hasInterview: null,
      funFact: null,
    });
    expect(rso.cost).toBe("See the club's OneIllinois page.");
  });
});
