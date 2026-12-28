import { expect, test } from "vitest";
import { joinWithAnd } from "./lists";

test("joinWithAnd reads like a sentence for one, two, or three items", () => {
  expect(joinWithAnd(["your major"])).toBe("your major");
  expect(joinWithAnd(["your major", "a hobby"])).toBe("your major and a hobby");
  expect(joinWithAnd(["your major", "a hobby", "how involved you want to be"])).toBe(
    "your major, a hobby, and how involved you want to be",
  );
});
