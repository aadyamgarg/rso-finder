import { describe, expect, test, vi } from "vitest";
import { MAX_SAVED_LINES, parseSavedResume, prepareResume, starsFromPercentile } from "./resume";

vi.mock("./textModel", () => ({
  MODEL_ID: "test-model",
  embedTexts: async (texts: string[]) => texts.map(() => Array.from({ length: 384 }, () => 0.123456789)),
}));

describe("starsFromPercentile", () => {
  test.each([
    [1, 5], [0.95, 5], [0.94, 4], [0.85, 4], [0.84, 3], [0.65, 3], [0.64, 2], [0.35, 2], [0.34, 1], [0, 1],
  ])("a club ranked at %s among all clubs gets %s stars", (percentile, stars) => {
    expect(starsFromPercentile(percentile)).toBe(stars);
  });
});

describe("prepareResume", () => {
  test("keeps the experience lines, one fingerprint each, rounded to save space", async () => {
    const saved = await prepareResume("Work Experience\nBuilt a website for a local bakery\nGPA: 3.9", () => {});
    expect(saved?.lines).toEqual(["Built a website for a local bakery"]);
    expect(saved?.vectors[0]).toHaveLength(384);
    expect(saved?.vectors[0][0]).toBe(0.1235);
  });

  test(`saves at most ${MAX_SAVED_LINES} lines`, async () => {
    const text = Array.from({ length: 100 }, (_, i) => `Organized community event number ${i}`).join("\n");
    expect((await prepareResume(text, () => {}))?.lines).toHaveLength(MAX_SAVED_LINES);
  });

  test("a resume with nothing about experience isn't saved", async () => {
    expect(await prepareResume("Skills: Python, Java", () => {})).toBeNull();
  });
});

describe("parseSavedResume", () => {
  const vector = Array.from({ length: 384 }, () => 0);
  const good = { lines: ["Built a robot"], vectors: [vector], savedAt: "2026-11-28T12:00:00Z" };

  test("reads a saved resume back", () => {
    expect(parseSavedResume(good)).toEqual(good);
  });

  test("ignores damaged data instead of crashing", () => {
    expect(parseSavedResume(null)).toBeNull();
    expect(parseSavedResume({ ...good, vectors: [] })).toBeNull();
    expect(parseSavedResume({ ...good, vectors: [[1, 2, 3]] })).toBeNull();
    expect(parseSavedResume({ ...good, savedAt: 5 })).toBeNull();
  });
});
