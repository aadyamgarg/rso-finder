import { describe, expect, test } from "vitest";
import { badgeColor, clubInitials } from "./clubInitials";

describe("clubInitials", () => {
  test.each([
    ["Cosmetic Chemistry Club", "CCC"],
    ["Recreational Volleyball", "RV"],
    ["Film Score Orchestra (FSO)", "FSO"],
    ["Phi Mu Alpha Sinfonia Fraternity", "ΦΜΑ"],
    ["Gamma Phi Beta Sorority", "ΓΦΒ"],
    ["JET - Jewish Education Team", "JET"],
    ["Pre-Optometry Club", "POC"],
    ["IlliniThon", "IT"],
    ["Cards4Kids", "C4K"],
    ["TAMID", "TAMID"],
    ["Illinois Robotics in Space", "IRS"],
    ["Naginata Club at the University of Illinois Urbana-Champaign", "NC"],
    ["American Society for Biochemistry and Molecular Biology Student Chapter at UIUC", "ASBM"],
    ["Outlaw", "O"],
  ])("%s → %s", (name, initials) => {
    expect(clubInitials(name)).toBe(initials);
  });

  test("never more than four letters, and never empty", () => {
    expect(clubInitials("The Very Long Name Of A Brand New Student Club").length).toBeLessThanOrEqual(4);
    expect(clubInitials("   ")).not.toBe("");
  });

  test("the same club always gets the same colour", () => {
    expect(badgeColor("Cosmetic Chemistry Club", 6)).toBe(badgeColor("Cosmetic Chemistry Club", 6));
    expect(badgeColor("Cosmetic Chemistry Club", 6)).toBeLessThan(6);
  });
});
