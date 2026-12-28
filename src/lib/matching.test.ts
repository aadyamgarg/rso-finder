import { describe, expect, test } from "vitest";
import { UNDECIDED_MAJOR } from "../data/quizOptions";
import { findRso } from "../data/rsos";
import {
  buildQuizResults,
  isQuizAnswers,
  MORE_MATCHES_MAX,
  parseTimeRange,
  quizTexts,
  type ClubSimilarity,
  type QuizAnswers,
} from "./matching";

describe("parseTimeRange", () => {
  test("converts PM times to 24-hour fractional hours", () => {
    expect(parseTimeRange("7:00 PM–8:30 PM")).toEqual({ start: 19, end: 20.5 });
  });

  test("handles noon correctly", () => {
    expect(parseTimeRange("10:00 AM–12:00 PM")).toEqual({ start: 10, end: 12 });
  });
});

const engineer: QuizAnswers = {
  major: "Mechanical Engineering",
  hobbies: ["Photography", "Hiking & outdoors"],
  otherHobbies: "",
  interests: [],
  commitment: "moderate",
};

// What the database might answer for that student, using hand-checked clubs so the test needs no internet.
const similarities: ClubSimilarity[] = [
  { slug: "swe", kind: "career", major: 0.5, hobby: 0.1 },
  { slug: "acm", kind: "career", major: 0.3, hobby: 0.1 },
  { slug: "solar", kind: "project", major: 0.45, hobby: 0.15 },
  { slug: "iris", kind: "project", major: 0.35, hobby: 0.1 },
  { slug: "photo", kind: "social", major: 0.05, hobby: 0.4 },
  { slug: "clubsoccer", kind: "social", major: 0.05, hobby: 0.2 },
];

describe("buildQuizResults", () => {
  test("picks the best club in each slot: career, project, then hobby & social", () => {
    const { picks } = buildQuizResults(similarities, engineer, findRso);
    expect(picks.map(({ rsoId, kind }) => [kind, rsoId])).toEqual([
      ["career", "swe"],
      ["project", "solar"],
      ["social", "photo"],
    ]);
  });

  test("the socializing-or-projects answer decides which slot comes first", () => {
    const social = buildQuizResults(similarities, { ...engineer, focus: "socializing" }, findRso);
    expect(social.picks.map((pick) => pick.kind)).toEqual(["social", "career", "project"]);
    const projects = buildQuizResults(similarities, { ...engineer, focus: "projects" }, findRso);
    expect(projects.picks.map((pick) => pick.kind)).toEqual(["project", "career", "social"]);
  });

  test("lists the other clubs under 'more', taking turns between slots, without repeating the picks", () => {
    const { more } = buildQuizResults(similarities, engineer, findRso);
    expect(more.map((match) => match.rsoId)).toEqual(["acm", "iris", "clubsoccer"]);
  });

  test("career clubs don't crowd out the rest of 'more', even when they all score higher", () => {
    const careerHeavy: ClubSimilarity[] = [
      ...["swe", "acm", "ibc", "ipo", "gmt"].map((slug, i) => ({ slug, kind: "career" as const, major: 0.9 - i / 100, hobby: 0 })),
      { slug: "solar", kind: "project", major: 0.2, hobby: 0.2 },
      { slug: "iris", kind: "project", major: 0.1, hobby: 0.1 },
      { slug: "photo", kind: "social", major: 0, hobby: 0.2 },
      { slug: "bhangra", kind: "social", major: 0, hobby: 0.1 },
    ];
    const { more } = buildQuizResults(careerHeavy, engineer, findRso);
    expect(more.map((match) => match.kind)).toEqual(["career", "project", "social", "career", "career", "career"]);
  });

  test("an interest the club shares can lift it above a slightly closer club", () => {
    // Neither club is "selective", so the commitment answer gives no bonus here.
    const close: ClubSimilarity[] = [
      { slug: "acm", kind: "career", major: 0.48, hobby: 0 }, // tagged tech
      { slug: "ibc", kind: "career", major: 0.5, hobby: 0 }, // tagged business
    ];
    const answers: QuizAnswers = { ...engineer, commitment: "serious" };
    expect(buildQuizResults(close, answers, findRso).picks[0].rsoId).toBe("ibc");
    expect(buildQuizResults(close, { ...answers, interests: ["tech"] }, findRso).picks[0].rsoId).toBe("acm");
  });

  test("each reason says why in the slot's words, naming the major or the matched hobby", () => {
    const { picks } = buildQuizResults(similarities, engineer, findRso);
    expect(picks[0].reason).toBe("Builds skills for your Mechanical Engineering major.");
    expect(picks[1].reason).toMatch(/^Members build something together: a hands-on fit for your Mechanical Engineering major/);
    expect(picks[2].reason).toBe("Matches your love of photography.");
  });

  test("skips clubs the app doesn't know and clubs without a slot, and caps the 'more' list", () => {
    const many: ClubSimilarity[] = [
      { slug: "not-a-club", kind: "career", major: 0.9, hobby: 0.9 },
      { slug: "acm", kind: null, major: 0.9, hobby: 0.9 },
      ...Array.from({ length: 60 }, (_, i) => ({ slug: `club-${i}`, kind: "social" as const, major: 0, hobby: i / 100 })),
    ];
    const lookup = (id: string) => (id.startsWith("club-") ? { ...findRso("photo")!, id } : findRso(id));
    const results = buildQuizResults(many, engineer, lookup);
    expect(results.picks.map((pick) => pick.rsoId)).toEqual(["club-59"]);
    expect(results.more).toHaveLength(MORE_MATCHES_MAX);
  });
});

describe("quizTexts", () => {
  test("describes the major and every hobby, including one typed in Other", () => {
    expect(quizTexts({ ...engineer, otherHobbies: "birdwatching" })).toEqual({
      majorText: "Major: Mechanical Engineering",
      hobbyText: "Hobbies: Photography, Hiking & outdoors, birdwatching",
    });
  });

  test("an undecided student is matched on their interests instead of a major", () => {
    const undecided = { ...engineer, major: UNDECIDED_MAJOR, interests: ["business", "arts"] } satisfies QuizAnswers;
    expect(quizTexts(undecided).majorText).toBe("Exploring: business & entrepreneurship, arts & performance");
  });
});

describe("isQuizAnswers", () => {
  test("accepts answers from the new quiz", () => {
    expect(isQuizAnswers(engineer)).toBe(true);
    expect(isQuizAnswers({ ...engineer, major: UNDECIDED_MAJOR, focus: "projects" })).toBe(true);
  });

  test("rejects answers saved by the old quiz, so the student takes the new one", () => {
    expect(isQuizAnswers({ interests: ["tech"], timePrefs: [], commitment: "moderate" })).toBe(false);
  });

  test("rejects a made-up major or hobby", () => {
    expect(isQuizAnswers({ ...engineer, major: "Wizardry" })).toBe(false);
    expect(isQuizAnswers({ ...engineer, hobbies: ["Napping"] })).toBe(false);
  });

  test("clubs from the profile's background lead the extra matches, without repeating a top pick", () => {
    const plain = buildQuizResults(similarities, engineer, findRso);
    const topPick = plain.picks[0].rsoId;
    const { picks, more } = buildQuizResults(similarities, engineer, findRso, [
      { rsoId: "isa", reason: "Connects with your South Asian background." },
      { rsoId: topPick, reason: "Already a top pick." },
    ]);
    expect(picks).toEqual(plain.picks);
    expect(more[0]).toMatchObject({ rsoId: "isa", reason: "Connects with your South Asian background." });
    expect(more.filter(({ rsoId }) => rsoId === "isa")).toHaveLength(1);
    expect(more.some(({ rsoId }) => rsoId === topPick)).toBe(false);
  });
});
