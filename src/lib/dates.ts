/** Builds a "YYYY-MM-DD" string, the format date inputs use. `monthIndex` counts January as 0, like Date. */
export function toDateString(year: number, monthIndex: number, day: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${year}-${pad(monthIndex + 1)}-${pad(day)}`;
}

/** Today's date in the user's time zone as "YYYY-MM-DD". */
export function todayAsDateString(now: Date = new Date()): string {
  return toDateString(now.getFullYear(), now.getMonth(), now.getDate());
}

/** Turns a "YYYY-MM-DD" string into a local Date (midnight in the user's time zone). */
export function parseDateString(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** Formats a "YYYY-MM-DD" date as e.g. "Oct 12". */
export function formatShortDate(date: string): string {
  return parseDateString(date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Whole days from `today` to `date`, both "YYYY-MM-DD"; negative if `date` has passed. */
export function daysUntil(date: string, today: string): number {
  // Rounded, because a daylight-saving change makes one day 23 or 25 hours long.
  return Math.round((parseDateString(date).getTime() - parseDateString(today).getTime()) / 86_400_000);
}

/** How soon a "YYYY-MM-DD" date is, counted from `today`: "today", "tomorrow", or e.g. "in 5 days". */
export function relativeDay(date: string, today: string): string {
  const days = daysUntil(date, today);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

/** "YYYY-MM-DD" strings sort the same way the dates do, so plain comparison works. */
export function isBefore(date: string, other: string): boolean {
  return date < other;
}

/** Formats a 24-hour "HH:MM" time as e.g. "4:30 PM". */
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  const period = hours < 12 ? "AM" : "PM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${period}`;
}
