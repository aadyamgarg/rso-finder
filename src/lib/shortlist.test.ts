import { describe, expect, test } from "vitest";
import { findRso } from "../data/rsos";
import {
  autoSaveDelay,
  availableStatuses,
  isDeadlinePassed,
  newShortlistEntry,
  NOTES_SAVE_DELAY_MS,
  parseShortlist,
  validateDraft,
} from "./shortlist";

const TODAY = "2026-10-06";

describe("validateDraft", () => {
  const saved = newShortlistEntry("solar");

  test("rejects a deadline in the past", () => {
    const errors = validateDraft({ ...saved, deadline: "2026-10-01" }, saved, TODAY);
    expect(errors.deadline).toMatch(/can't be in the past/);
  });

  test("accepts today and future deadlines", () => {
    expect(validateDraft({ ...saved, deadline: TODAY }, saved, TODAY)).toEqual({});
    expect(validateDraft({ ...saved, deadline: "2026-11-01" }, saved, TODAY)).toEqual({});
  });

  test("rejects an interview date in the past", () => {
    const errors = validateDraft({ ...saved, status: "interview", interviewDate: "2026-09-30" }, saved, TODAY);
    expect(errors.interviewDate).toMatch(/can't be in the past/);
  });

  test("a saved deadline that has since passed doesn't block saving other edits", () => {
    const savedLongAgo = { ...saved, deadline: "2026-09-01" };
    expect(validateDraft({ ...savedLongAgo, notes: "new note" }, savedLongAgo, TODAY)).toEqual({});
  });
});

describe("isDeadlinePassed", () => {
  test("is true only when the deadline is past and the user hasn't applied", () => {
    const entry = { ...newShortlistEntry("solar"), deadline: "2026-10-01" };
    expect(isDeadlinePassed(entry, TODAY)).toBe(true);
    expect(isDeadlinePassed({ ...entry, status: "applied" }, TODAY)).toBe(false);
    expect(isDeadlinePassed({ ...entry, deadline: "2026-10-20" }, TODAY)).toBe(false);
  });
});

describe("availableStatuses", () => {
  const ids = (rsoId: string, current: Parameters<typeof availableStatuses>[1]) =>
    availableStatuses(findRso(rsoId)!, current).map((status) => status.id);

  test("hides Interview until the application is in", () => {
    expect(ids("solar", "interested")).not.toContain("interview");
    expect(ids("solar", "applied")).toContain("interview");
  });

  test("never offers Interview for clubs without an interview round", () => {
    expect(ids("iris", "applied")).not.toContain("interview");
  });

  test("offers Interview for WCS, whose committee roles interview", () => {
    expect(ids("wcs", "applied")).toContain("interview");
  });
});

describe("parseShortlist", () => {
  test("upgrades entries saved before interview dates existed", () => {
    const old = [{ rsoId: "solar", status: "applied", deadline: "2026-10-15", notes: "hi" }];
    expect(parseShortlist(old)).toEqual([
      { ...old[0], interviewDate: "", interviewTime: "", interviewDone: false },
    ]);
  });

  test("keeps clubs that aren't in the catalog yet, so they survive until the database's clubs load", () => {
    // A database club: the page reads the shortlist before the 1,175 clubs arrive from Supabase.
    const saved = [
      { ...newShortlistEntry("chess-club"), status: "applied" },
      { ...newShortlistEntry("solar"), notes: "ask about the business subteam" },
    ];
    expect(parseShortlist(saved)).toEqual(saved);
  });

  test("rejects data that isn't a shortlist", () => {
    expect(parseShortlist([{ rsoId: "solar", status: "maybe" }])).toBeUndefined();
    expect(parseShortlist("solar")).toBeUndefined();
  });
});

describe("autoSaveDelay", () => {
  const saved = newShortlistEntry("wcs");
  const { rsoId: _rsoId, ...unchanged } = saved;

  test("a status or date saves right away", () => {
    expect(autoSaveDelay({ ...unchanged, status: "applied" }, saved, TODAY)).toBe(0);
    expect(autoSaveDelay({ ...unchanged, deadline: "2026-10-20", notes: "hi" }, saved, TODAY)).toBe(0);
  });

  test("notes alone wait for a pause in typing", () => {
    expect(autoSaveDelay({ ...unchanged, notes: "Info session" }, saved, TODAY)).toBe(NOTES_SAVE_DELAY_MS);
  });

  test("a date in the past doesn't save", () => {
    expect(autoSaveDelay({ ...unchanged, deadline: "2026-10-01" }, saved, TODAY)).toBeNull();
  });
});
