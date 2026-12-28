import { DAY_ORDER, findRso, hasMeeting, type Rso, type Weekday } from "../data/rsos";
import type { ClassEntry } from "./classes";
import { daysUntil, formatTime, isBefore, parseDateString, toDateString } from "./dates";
import { parseTimeRange } from "./matching";
import type { ShortlistEntry } from "./shortlist";

export type CalendarEventKind = "deadline" | "interview" | "meeting";

export interface CalendarEvent {
  id: string;
  kind: CalendarEventKind;
  rso: Rso;
  title: string;
  /** Display time such as "6:00 PM", or "" for all-day items like deadlines. */
  time: string;
  /** Sort key in fractional hours; all-day items sort first. */
  sortHour: number;
  /** A meeting of a club still on your shortlist (not joined yet), shown faded. */
  tentative: boolean;
  /** A deadline you've already applied for, or an interview you've checked off. */
  done: boolean;
  /** Names of your classes that overlap this meeting (always empty for deadlines and interviews). */
  conflictsWith: string[];
}

/** One of your classes on a particular day. */
export interface ClassOnDay {
  id: string;
  entry: ClassEntry;
  /** Display time range such as "9:00 AM–10:15 AM". */
  time: string;
  sortHour: number;
  /** Names of clubs whose meetings that day overlap this class. */
  conflictsWith: string[];
}

export interface MonthDay {
  /** "YYYY-MM-DD" */
  date: string;
  dayOfMonth: number;
  events: CalendarEvent[];
  classes: ClassOnDay[];
}

function timeToHours(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours + minutes / 60;
}

/** Clubs whose meetings go on the calendar: every shortlisted or joined club with a listed meeting time. */
function clubsMeeting(entries: ShortlistEntry[]) {
  return entries.flatMap((entry) => {
    const rso = findRso(entry.rsoId);
    // Clubs without a listed meeting time have nothing to put on the calendar or clash with.
    if (!rso || !hasMeeting(rso) || entry.status === "rejected") return [];
    return [{ rso, tentative: entry.status !== "joined" }];
  });
}

/**
 * Shortlisted or joined clubs (not rejected) that don't list a meeting time, so the calendar can
 * say why they aren't on it. In shortlist order.
 */
export function clubsWithoutMeetingTime(entries: ShortlistEntry[]): Rso[] {
  return entries.flatMap((entry) => {
    const rso = findRso(entry.rsoId);
    return rso && !hasMeeting(rso) && entry.status !== "rejected" ? [rso] : [];
  });
}

/** Deadlines and interviews, keyed by date. These show in both views. */
function datedEvents(entries: ShortlistEntry[]): Map<string, CalendarEvent[]> {
  const byDate = new Map<string, CalendarEvent[]>();
  const add = (date: string, event: CalendarEvent) => byDate.set(date, [...(byDate.get(date) ?? []), event]);

  for (const entry of entries) {
    const rso = findRso(entry.rsoId);
    if (!rso) continue;
    if (entry.deadline) {
      add(entry.deadline, {
        id: `deadline-${rso.id}`,
        kind: "deadline",
        rso,
        title: `${rso.name} application due`,
        time: "",
        sortHour: -1,
        tentative: false,
        done: entry.status !== "interested",
        conflictsWith: [],
      });
    }
    if (entry.interviewDate) {
      add(entry.interviewDate, {
        id: `interview-${rso.id}`,
        kind: "interview",
        rso,
        title: `${rso.name} interview`,
        time: entry.interviewTime ? formatTime(entry.interviewTime) : "",
        sortHour: entry.interviewTime ? timeToHours(entry.interviewTime) : -1,
        tentative: false,
        done: entry.interviewDone,
        conflictsWith: [],
      });
    }
  }
  return byDate;
}

/** True when two time spans share any time; one ending exactly when the other starts is fine. */
function overlaps(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Every day of the month with its deadlines, interviews, club meetings, and classes, in time order.
 * A meeting and a class on the same day whose times overlap each list the other in `conflictsWith`.
 */
export function buildMonth(
  year: number,
  monthIndex: number,
  entries: ShortlistEntry[],
  classes: ClassEntry[] = [],
): MonthDay[] {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const meetingClubs = clubsMeeting(entries);
  const dated = datedEvents(entries);

  return Array.from({ length: daysInMonth }, (_, i) => {
    const dayOfMonth = i + 1;
    const date = toDateString(year, monthIndex, dayOfMonth);
    const weekday = DAY_ORDER[(new Date(year, monthIndex, dayOfMonth).getDay() + 6) % 7];
    const classesToday = classes
      .filter((entry) => entry.days.includes(weekday))
      .map((entry) => ({ entry, span: { start: timeToHours(entry.start), end: timeToHours(entry.end) } }));
    const meetingsToday = meetingClubs
      .filter(({ rso }) => rso.meetingDay === weekday)
      .map(({ rso, tentative }) => ({ rso, tentative, span: parseTimeRange(rso.meetingTime) }));

    const meetings: CalendarEvent[] = meetingsToday.map(({ rso, tentative, span }) => ({
      id: `meeting-${rso.id}`,
      kind: "meeting",
      rso,
      title: `${rso.name} meeting`,
      time: rso.meetingTime.split("–")[0],
      sortHour: span.start,
      tentative,
      done: false,
      conflictsWith: classesToday.filter((c) => overlaps(c.span, span)).map((c) => c.entry.name),
    }));
    const classItems: ClassOnDay[] = classesToday.map(({ entry, span }) => ({
      id: `class-${entry.id}`,
      entry,
      time: `${formatTime(entry.start)}–${formatTime(entry.end)}`,
      sortHour: span.start,
      conflictsWith: meetingsToday.filter((m) => overlaps(m.span, span)).map((m) => m.rso.name),
    }));
    const events = [...(dated.get(date) ?? []), ...meetings].sort((a, b) => a.sortHour - b.sortHour);
    return { date, dayOfMonth, events, classes: classItems.sort((a, b) => a.sortHour - b.sortHour) };
  });
}

/** How many blank cells come before day 1 in a Monday-first grid. */
export function leadingBlankDays(year: number, monthIndex: number): number {
  return (new Date(year, monthIndex, 1).getDay() + 6) % 7;
}

export interface UpcomingEvent {
  date: string;
  event: CalendarEvent;
}

/**
 * Up to `limit` deadlines, interviews, and meetings from `today` through the end of next month that
 * aren't done yet, in date order, counting meetings of every shortlisted club.
 * Each club's weekly meeting is listed once, at its next date, and deadlines and interviews are
 * picked before meetings, so meetings never crowd them out.
 */
export function upcomingEvents(entries: ShortlistEntry[], today: string, limit: number): UpcomingEvent[] {
  const now = parseDateString(today);
  const days = [0, 1].flatMap((offset) => {
    const month = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    return buildMonth(month.getFullYear(), month.getMonth(), entries);
  });
  const candidates: UpcomingEvent[] = [];
  const seen = new Set<string>();
  for (const day of days) {
    if (isBefore(day.date, today)) continue;
    for (const event of day.events) {
      if (event.done || seen.has(event.id)) continue;
      seen.add(event.id);
      candidates.push({ date: day.date, event });
    }
  }
  const isMeeting = ({ event }: UpcomingEvent) => event.kind === "meeting";
  const picked = new Set([...candidates.filter((c) => !isMeeting(c)), ...candidates.filter(isMeeting)].slice(0, limit));
  return candidates.filter((c) => picked.has(c));
}

/** Deadlines and interviews this many days away or fewer get a reminder. */
export const REMINDER_DAYS = 7;

/**
 * Deadlines and interviews from `today` through `REMINDER_DAYS` from now that aren't done yet, in date
 * order. Built from the same events as the calendar, so reminders and calendar dates always agree.
 */
export function dueSoon(entries: ShortlistEntry[], today: string): UpcomingEvent[] {
  return upcomingEvents(entries, today, Infinity).filter(
    ({ date, event }) => event.kind !== "meeting" && daysUntil(date, today) <= REMINDER_DAYS,
  );
}

/** A weekly class whose time overlaps a club's weekly meeting. */
export interface WeeklyClash {
  id: string;
  classEntry: ClassEntry;
  rso: Rso;
  day: Weekday;
  /** True for a club you've joined; false for one still on your shortlist. */
  joined: boolean;
}

/**
 * Every class that overlaps a meeting of a club you've joined or shortlisted (not rejected). Uses the
 * same overlap rule as the calendar, so the two always agree.
 */
export function weeklyClashes(entries: ShortlistEntry[], classes: ClassEntry[]): WeeklyClash[] {
  return clubsMeeting(entries).flatMap(({ rso, tentative }) => {
    const meeting = parseTimeRange(rso.meetingTime);
    return classes
      .filter((entry) => entry.days.includes(rso.meetingDay))
      .filter((entry) => overlaps({ start: timeToHours(entry.start), end: timeToHours(entry.end) }, meeting))
      .map((entry) => ({
        id: `${entry.id}-${rso.id}`,
        classEntry: entry,
        rso,
        day: rso.meetingDay,
        joined: !tentative,
      }));
  });
}
