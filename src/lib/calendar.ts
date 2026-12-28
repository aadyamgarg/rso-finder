import { DAY_ORDER, hasMeeting, type Rso, type RsoWithMeeting, type Weekday } from "../data/rsos";
import { parseTimeRange } from "./matching";

const WEEKS_IN_SEMESTER = 14;

function nextDateForWeekday(day: Weekday, from: Date): Date {
  const jsDayIndex = (DAY_ORDER.indexOf(day) + 1) % 7; // JS Date counts Sunday as 0
  const result = new Date(from);
  result.setDate(from.getDate() + ((jsDayIndex - from.getDay() + 7) % 7));
  return result;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function formatLocalDateTime(date: Date, hours: number): string {
  const wholeHours = Math.floor(hours);
  const minutes = Math.round((hours - wholeHours) * 60);
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(wholeHours)}${pad(minutes)}00`;
}

function formatUtcStamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

/** Builds an .ics file with a weekly event for the RSO's meetings this semester. */
export function buildIcs(rso: RsoWithMeeting, now: Date = new Date()): string {
  const { start, end } = parseTimeRange(rso.meetingTime);
  const firstMeeting = nextDateForWeekday(rso.meetingDay, now);
  const stamp = formatUtcStamp(now);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//UIUC RSO Finder//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${rso.id}-${stamp}@uiuc-rso-finder`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${formatLocalDateTime(firstMeeting, start)}`,
    `DTEND:${formatLocalDateTime(firstMeeting, end)}`,
    `RRULE:FREQ=WEEKLY;COUNT=${WEEKS_IN_SEMESTER}`,
    `SUMMARY:${rso.name} meeting`,
    `LOCATION:${rso.location ?? ""}`,
    `DESCRIPTION:${rso.blurb}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

/** Downloads the club's weekly meetings as an .ics file. Does nothing for a club with no listed meeting time. */
export function downloadIcs(rso: Rso): void {
  if (!hasMeeting(rso)) return;
  const blob = new Blob([buildIcs(rso)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${rso.name.replace(/[^a-z0-9]+/gi, "-")}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
