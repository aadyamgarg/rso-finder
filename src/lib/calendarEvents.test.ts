import { describe, expect, test } from "vitest";
import { addToCatalog, findRso } from "../data/rsos";
import { buildMonth, clubsWithoutMeetingTime, dueSoon, leadingBlankDays, upcomingEvents, weeklyClashes } from "./calendarEvents";
import type { ClassEntry } from "./classes";
import { newShortlistEntry, type ShortlistEntry } from "./shortlist";

// October 2026: the 1st is a Thursday. WCS meets Wednesdays, Solar Car Thursdays.
const YEAR = 2026;
const OCTOBER = 9;

function entry(rsoId: string, changes: Partial<ShortlistEntry> = {}): ShortlistEntry {
  return { ...newShortlistEntry(rsoId), ...changes };
}

function eventIdsOn(date: string, entries: ShortlistEntry[]) {
  const day = buildMonth(YEAR, OCTOBER, entries).find((d) => d.date === date)!;
  return day.events.map((event) => event.id);
}

// Illini Solar Car meets Thursdays 7:00 PM–9:00 PM.
function thursdayClass(start: string, end: string): ClassEntry {
  return { id: "chem", name: "CHEM 102", days: ["Tuesday", "Thursday"], start, end };
}

describe("classes on the calendar", () => {
  const solarJoined = [entry("solar", { status: "joined" })];

  test("a class shows on each of its days, with its time range", () => {
    const month = buildMonth(YEAR, OCTOBER, [], [thursdayClass("09:00", "09:50")]);
    const tuesday = month.find((d) => d.date === "2026-10-13")!;
    expect(tuesday.classes.map((c) => c.time)).toEqual(["9:00 AM–9:50 AM"]);
    expect(month.find((d) => d.date === "2026-10-14")!.classes).toEqual([]); // a Wednesday
  });

  test("a meeting that overlaps a class is a clash on both", () => {
    const thursday = buildMonth(YEAR, OCTOBER, solarJoined, [thursdayClass("18:30", "19:30")])
      .find((d) => d.date === "2026-10-15")!;
    expect(thursday.events[0].conflictsWith).toEqual(["CHEM 102"]);
    expect(thursday.classes[0].conflictsWith).toEqual(["Illini Solar Car"]);
  });

  test("a class ending right as the meeting starts is not a clash", () => {
    const thursday = buildMonth(YEAR, OCTOBER, solarJoined, [thursdayClass("18:00", "19:00")])
      .find((d) => d.date === "2026-10-15")!;
    expect(thursday.events[0].conflictsWith).toEqual([]);
    expect(thursday.classes[0].conflictsWith).toEqual([]);
  });

  test("a clash with a club that's only shortlisted shows too", () => {
    const shortlisted = [entry("solar", { status: "applied" })];
    const thursday = buildMonth(YEAR, OCTOBER, shortlisted, [thursdayClass("18:30", "19:30")])
      .find((d) => d.date === "2026-10-15")!;
    expect(thursday.classes[0].conflictsWith).toEqual(["Illini Solar Car"]);
  });
});

describe("weeklyClashes", () => {
  const evening = [thursdayClass("18:30", "19:30")];

  test("lists a clash with a shortlisted club, not only a joined one", () => {
    const clashes = weeklyClashes([entry("solar", { status: "applied" }), entry("wcs", { status: "joined" })], evening);
    expect(clashes.map((c) => [c.rso.id, c.classEntry.name, c.day, c.joined])).toEqual([
      ["solar", "CHEM 102", "Thursday", false],
    ]);
  });

  test("a joined club's clash is marked joined", () => {
    expect(weeklyClashes([entry("solar", { status: "joined" })], evening)[0].joined).toBe(true);
  });

  test("skips rejected clubs, touching times, and other days", () => {
    expect(weeklyClashes([entry("solar", { status: "rejected" })], evening)).toEqual([]);
    expect(weeklyClashes([entry("solar")], [thursdayClass("18:00", "19:00")])).toEqual([]);
    expect(weeklyClashes([entry("wcs")], evening)).toEqual([]); // WCS meets Wednesdays
  });

  test("no classes means no clashes", () => {
    expect(weeklyClashes([entry("solar")], [])).toEqual([]);
  });
});

describe("buildMonth", () => {
  test("has one entry per day of the month", () => {
    expect(buildMonth(YEAR, OCTOBER, [])).toHaveLength(31);
    expect(buildMonth(2028, 1, [])).toHaveLength(29); // leap-year February
  });

  test("shows meetings for joined and shortlisted clubs; shortlisted ones are tentative (faded)", () => {
    const entries = [entry("wcs", { status: "joined" }), entry("solar")];
    const month = buildMonth(YEAR, OCTOBER, entries);
    const wednesday = month.find((d) => d.date === "2026-10-14")!;
    const thursday = month.find((d) => d.date === "2026-10-15")!;
    expect(wednesday.events.map((e) => [e.id, e.tentative])).toEqual([["meeting-wcs", false]]);
    expect(thursday.events.map((e) => [e.id, e.tentative])).toEqual([["meeting-solar", true]]);
  });

  test("rejected clubs never appear as meetings", () => {
    expect(eventIdsOn("2026-10-15", [entry("solar", { status: "rejected" })])).toEqual([]);
  });

  test("deadlines, interviews, and meetings show in time order", () => {
    const entries = [
      entry("solar", { status: "interview", deadline: "2026-10-15", interviewDate: "2026-10-15", interviewTime: "16:30" }),
    ];
    expect(eventIdsOn("2026-10-15", entries)).toEqual([
      "deadline-solar",
      "interview-solar",
      "meeting-solar", // 7:00 PM, after the 4:30 PM interview
    ]);
  });
});

describe("leadingBlankDays", () => {
  test("counts blanks before the 1st in a Monday-first grid", () => {
    expect(leadingBlankDays(YEAR, OCTOBER)).toBe(3); // Thursday
    expect(leadingBlankDays(2026, 1)).toBe(6); // Feb 1 2026 is a Sunday
  });
});

describe("upcomingEvents", () => {
  test("lists unfinished items from today on, into next month, in date order", () => {
    // Oct 29, 2026 is a Thursday; Solar Car meets Thursdays.
    const entries = [entry("wcs", { deadline: "2026-11-03" }), entry("solar", { deadline: "2026-10-01" })];
    const upcoming = upcomingEvents(entries, "2026-10-29", 5);
    expect(upcoming.map(({ date, event }) => `${date} ${event.id}`)).toEqual([
      "2026-10-29 meeting-solar",
      "2026-11-03 deadline-wcs",
      "2026-11-04 meeting-wcs",
    ]);
  });

  test("lists each club's weekly meeting once and stops at the limit", () => {
    const upcoming = upcomingEvents([entry("solar"), entry("wcs")], "2026-10-29", 2);
    expect(upcoming.map(({ event }) => event.id)).toEqual(["meeting-solar", "meeting-wcs"]);
  });

  test("keeps a later deadline when meetings would fill the list", () => {
    // From Thursday Oct 29: Solar (Thu), ACM (Tue), and WCS (Wed) all meet before WCS's deadline.
    const entries = [entry("solar"), entry("acm"), entry("wcs", { deadline: "2026-11-20" })];
    const upcoming = upcomingEvents(entries, "2026-10-29", 2);
    expect(upcoming.map(({ event }) => event.id)).toEqual(["meeting-solar", "deadline-wcs"]);
  });

  test("skips deadlines already applied for", () => {
    const entries = [entry("wcs", { deadline: "2026-11-03", status: "applied" })];
    expect(upcomingEvents(entries, "2026-10-30", 5).map(({ event }) => event.id)).toEqual(["meeting-wcs"]);
  });

  test("an empty shortlist has nothing coming up", () => {
    expect(upcomingEvents([], "2026-10-30", 5)).toEqual([]);
  });
});

describe("dueSoon", () => {
  const today = "2026-10-29";

  test("reminds about deadlines and interviews within a week, but not meetings", () => {
    const entries = [
      entry("wcs", { deadline: "2026-11-05" }),
      entry("solar", { status: "applied", interviewDate: "2026-10-30" }),
    ];
    expect(dueSoon(entries, today).map(({ date, event }) => `${date} ${event.id}`)).toEqual([
      "2026-10-30 interview-solar",
      "2026-11-05 deadline-wcs",
    ]);
  });

  test("skips dates more than a week away or already past", () => {
    const entries = [entry("wcs", { deadline: "2026-11-06" }), entry("solar", { deadline: "2026-10-28" })];
    expect(dueSoon(entries, today)).toEqual([]);
  });

  test("skips deadlines already applied for and interviews already checked off", () => {
    const entries = [
      entry("wcs", { deadline: "2026-11-01", status: "applied" }),
      entry("solar", { interviewDate: "2026-10-30", interviewDone: true }),
    ];
    expect(dueSoon(entries, today)).toEqual([]);
  });
});

describe("a database club with no listed meeting time", () => {
  // Most of the 1,175 database clubs: OneIllinois doesn't list meeting times.
  addToCatalog([{ ...findRso("solar")!, id: "chess-club", name: "Chess Club", meetingDay: null, meetingTime: null }]);
  const chessJoined = [entry("chess-club", { status: "joined", deadline: "2026-10-20" })];

  test("puts no meeting on the calendar, but still shows its deadline", () => {
    const month = buildMonth(YEAR, OCTOBER, chessJoined, [thursdayClass("18:30", "19:30")]);
    const ids = month.flatMap((day) => day.events.map((event) => event.id));
    expect(ids).toEqual(["deadline-chess-club"]);
  });

  test("is named as a club without a meeting time, unless it was rejected", () => {
    const entries = [entry("wcs"), ...chessJoined, entry("chess-club", { status: "rejected" })];
    expect(clubsWithoutMeetingTime(entries).map((rso) => rso.name)).toEqual(["Chess Club"]);
    expect(clubsWithoutMeetingTime([entry("wcs")])).toEqual([]);
  });

  test("never clashes with a class", () => {
    expect(weeklyClashes(chessJoined, [thursdayClass("00:00", "23:59")])).toEqual([]);
  });
});
