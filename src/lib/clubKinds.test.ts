import { describe, expect, test } from "vitest";
import { classifyClub, type ClubKind } from "./clubKinds";

// Tiny stand-ins for the model's vectors: each slot's examples point along their own axis.
const examples: Record<ClubKind, number[][]> = {
  career: [[1, 0, 0]],
  project: [[0, 1, 0]],
  social: [[0, 0, 1]],
};

describe("classifyClub", () => {
  test("picks the slot whose examples the description is closest to", () => {
    expect(classifyClub([0.2, 0.9, 0.1], examples, [])).toBe("project");
    expect(classifyClub([0.9, 0.2, 0.1], examples, ["Business"])).toBe("career");
  });

  test("a social category outweighs a description that sounds slightly more like a career club", () => {
    // A cultural group whose description mentions professional development.
    const vector = [0.55, 0.1, 0.5];
    expect(classifyClub(vector, examples, [])).toBe("career");
    expect(classifyClub(vector, examples, ["Identity & Culture"])).toBe("social");
  });

  test("a clearly career-focused description stays career even with a social category", () => {
    expect(classifyClub([0.9, 0.1, 0.3], examples, ["Social & Leisure"])).toBe("career");
  });
});
