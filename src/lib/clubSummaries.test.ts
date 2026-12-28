import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

// data/club-summaries.json is written by hand; these are the limits the database enforces on it.
const { summaries } = JSON.parse(readFileSync("data/club-summaries.json", "utf8")) as {
  summaries: Record<string, { name: string; summary: string; sources: string[] }>;
};

describe("club summaries (data/club-summaries.json)", () => {
  test("each has text the database accepts and 1 to 6 web sources", () => {
    expect(Object.keys(summaries).length).toBeGreaterThan(0);
    for (const { name, summary, sources } of Object.values(summaries)) {
      expect(summary.trim().length, name).toBeGreaterThan(40);
      expect(summary.length, name).toBeLessThanOrEqual(1200);
      expect(sources.length, name).toBeGreaterThanOrEqual(1);
      expect(sources.length, name).toBeLessThanOrEqual(6);
      for (const url of sources) expect(url, name).toMatch(/^https:\/\//);
    }
  });
});
