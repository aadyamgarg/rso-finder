import { describe, expect, test } from "vitest";
import { isGraduateOnly } from "./graduateClubs";

// Real club names and descriptions from OneIllinois, checked by hand on 2026-11-15.
describe("isGraduateOnly", () => {
  test("graduate student associations and law, medical, and vet school clubs are graduate-only", () => {
    expect(isGraduateOnly("History Graduate Student Association", "")).toBe(true);
    expect(isGraduateOnly("Statistics Doctoral Student Association", "")).toBe(true);
    expect(isGraduateOnly("Black Law Students Association", "")).toBe(true);
    expect(isGraduateOnly("Student National Medical Association (SNMA)", "")).toBe(true);
    expect(isGraduateOnly("Space Law Society", "The University of Illinois College of Law student organization…")).toBe(true);
    expect(isGraduateOnly("Animal Welfare Club", "Designed for veterinary students, the club provides…")).toBe(true);
    expect(isGraduateOnly("Climate and Meteorological Association of Students", "…a thriving graduate student community…")).toBe(true);
    expect(isGraduateOnly("Lacuna", "")).toBe(true);
  });

  test("undergrad clubs that prepare for grad, law, or med school are not", () => {
    expect(isGraduateOnly("Phi Alpha Delta - Pre-Law Undergraduate Chapter", "")).toBe(false);
    expect(isGraduateOnly("Undergraduate Pre-PhD Society", "")).toBe(false);
    expect(isGraduateOnly("Pre-Medical Asian Pacific American Medical Student Association", "")).toBe(false);
    expect(isGraduateOnly("Minority Association for Future Attorneys", "…to assist minority pre-law students…")).toBe(false);
  });

  test("clubs that also welcome graduate students are not", () => {
    expect(isGraduateOnly("Society for the Advancement of Material and Process Engineering UIUC Chapter",
      "…establishing undergraduate/graduate student community…")).toBe(false);
    expect(isGraduateOnly("Neuroscience Student Organization", "Open to undergraduate and graduate students.")).toBe(false);
  });
});
