import { describe, expect, test } from "vitest";
import { isNonExperienceLine, resumeLines } from "./resumeMatch";

describe("resumeLines", () => {
  test("splits bullets and lines, and drops headings too short to match on", () => {
    const text = "EXPERIENCE\n• Built a Python web scraper for course data\n- Treasurer of the robotics team\nSkills\n";
    expect(resumeLines(text)).toEqual(["Built a Python web scraper for course data", "Treasurer of the robotics team"]);
  });

  test("an empty resume has no lines", () => {
    expect(resumeLines("   \n  ")).toEqual([]);
  });
});

describe("isNonExperienceLine", () => {
  // Lines like the ones a real resume was matched on, each of which brought up a club that didn't fit.
  test("skips school, coursework, activity lists, and section headings", () => {
    expect(isNonExperienceLine("University of Illinois at Urbana-Champaign Expected May 2028")).toBe(true);
    expect(isNonExperienceLine("Activities: Chess Club, Habitat for Humanity Volunteer")).toBe(true);
    expect(isNonExperienceLine("Research and Publications")).toBe(true);
    expect(isNonExperienceLine("Relevant Coursework: Data Structures, Linear Algebra, Physics")).toBe(true);
  });

  test("skips contact details and GPA", () => {
    expect(isNonExperienceLine("Champaign, IL | student@illinois.edu | (217) 555-0100")).toBe(true);
    expect(isNonExperienceLine("Cumulative GPA: 3.9 / 4.0")).toBe(true);
    expect(isNonExperienceLine("Technical Skills: Python, Java, Arduino")).toBe(true);
  });

  test("keeps lines about what the student did", () => {
    expect(isNonExperienceLine("Programmed a Raspberry Pi to log readings from a weather station")).toBe(false);
    expect(isNonExperienceLine("Built a Python model to predict bike-share demand from weather data")).toBe(false);
    expect(isNonExperienceLine("Volunteered at the University of Illinois hospital every week")).toBe(false);
    expect(isNonExperienceLine("Led a team of 4 students to build a Java app")).toBe(false);
  });
});
