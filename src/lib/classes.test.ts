import { describe, expect, test } from "vitest";
import { EMPTY_CLASS, classFromDraft, parseClasses, validateClass } from "./classes";

describe("validateClass", () => {
  test("an empty form asks for a name, a day, and times", () => {
    expect(validateClass(EMPTY_CLASS)).toEqual({
      name: expect.any(String),
      days: expect.any(String),
      time: expect.any(String),
    });
  });

  test("a class must end after it starts", () => {
    const draft = { name: "CS 124", days: ["Monday" as const], start: "10:00", end: "09:30" };
    expect(validateClass(draft).time).toMatch(/end after it starts/i);
    expect(validateClass({ ...draft, end: "10:50" })).toEqual({});
  });
});

describe("classFromDraft", () => {
  test("trims the name and puts the days in week order", () => {
    const saved = classFromDraft({ name: "  MATH 241 ", days: ["Friday", "Monday"], start: "09:00", end: "09:50" }, "a");
    expect(saved).toEqual({ id: "a", name: "MATH 241", days: ["Monday", "Friday"], start: "09:00", end: "09:50" });
  });
});

describe("parseClasses", () => {
  test("keeps good saved classes and skips damaged ones", () => {
    const good = { id: "a", name: "CS 124", days: ["Tuesday"], start: "13:00", end: "14:15" };
    expect(parseClasses([good, { id: "b", name: "", days: [], start: "x", end: "y" }])).toEqual([good]);
    expect(parseClasses("not a list")).toBeUndefined();
  });
});
