import { describe, expect, test } from "vitest";
import { formatTime, parseDateString, toDateString, todayAsDateString } from "./dates";

describe("formatTime", () => {
  test("converts 24-hour times to 12-hour with AM/PM", () => {
    expect(formatTime("16:30")).toBe("4:30 PM");
    expect(formatTime("09:05")).toBe("9:05 AM");
    expect(formatTime("00:00")).toBe("12:00 AM");
    expect(formatTime("12:00")).toBe("12:00 PM");
  });
});

describe("date strings", () => {
  test("pads months and days, counting January as month 0", () => {
    expect(toDateString(2026, 0, 5)).toBe("2026-01-05");
    expect(toDateString(2026, 11, 31)).toBe("2026-12-31");
  });

  test("today uses the local date, not UTC", () => {
    // 11:30 PM on Oct 20 local time is already Oct 21 in UTC for Champaign.
    expect(todayAsDateString(new Date(2026, 9, 20, 23, 30))).toBe("2026-10-20");
  });

  test("parsing gives back the same local date", () => {
    const date = parseDateString("2026-10-20");
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 9, 20]);
    expect(toDateString(date.getFullYear(), date.getMonth(), date.getDate())).toBe("2026-10-20");
  });
});
