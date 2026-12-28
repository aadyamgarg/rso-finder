import { ChevronLeft, ChevronRight, Download, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { DAY_ORDER, hasMeeting } from "../data/rsos";
import { downloadIcs } from "../lib/calendar";
import {
  buildMonth,
  clubsWithoutMeetingTime,
  leadingBlankDays,
  type CalendarEvent,
  type ClassOnDay,
  type MonthDay,
  weeklyClashes,
} from "../lib/calendarEvents";
import type { ClassEntry } from "../lib/classes";
import { ClashSummary } from "./ClashSummary";
import { parseDateString, todayAsDateString } from "../lib/dates";
import type { ShortlistEntry } from "../lib/shortlist";

const MAX_EVENTS_IN_CELL = 3;

function monthLabel(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function longDateLabel(date: string): string {
  return parseDateString(date).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function eventClassName(event: CalendarEvent): string {
  const conflict = event.conflictsWith.length > 0 ? "event-conflict" : "";
  return `event event-${event.kind} ${event.tentative ? "event-tentative" : ""} ${event.done ? "event-done" : ""} ${conflict}`;
}

function classClassName(item: ClassOnDay): string {
  return `event event-class ${item.conflictsWith.length > 0 ? "event-conflict" : ""}`;
}

type DayItem = { type: "class"; item: ClassOnDay } | { type: "event"; item: CalendarEvent };

/** A day's classes and club items together, in time order. */
function dayItems(day: MonthDay): DayItem[] {
  const items: DayItem[] = [
    ...day.classes.map((item) => ({ type: "class" as const, item })),
    ...day.events.map((item) => ({ type: "event" as const, item })),
  ];
  return items.sort((a, b) => a.item.sortHour - b.item.sortHour);
}

function ClashNote({ names, suffix }: { names: string[]; suffix: string }) {
  if (names.length === 0) return null;
  return (
    <span className="agenda-clash">
      <TriangleAlert size={14} aria-hidden="true" /> Clashes with {names.map((name) => `${name}${suffix}`).join(" and ")}
    </span>
  );
}

export function MonthCalendar({ entries, classes }: { entries: ShortlistEntry[]; classes: ClassEntry[] }) {
  const today = todayAsDateString();
  const [todayYear, todayMonth] = today.split("-").map(Number);
  const [year, setYear] = useState(todayYear);
  const [monthIndex, setMonthIndex] = useState(todayMonth - 1);
  const [selectedDate, setSelectedDate] = useState(today);

  const days = buildMonth(year, monthIndex, entries, classes);
  const clashes = weeklyClashes(entries, classes);
  const noMeetingTime = clubsWithoutMeetingTime(entries);
  const selectedDay = days.find((day) => day.date === selectedDate);
  const leadingBlanks = leadingBlankDays(year, monthIndex);
  // Fill out the last week so the grid ends on a full row.
  const trailingBlanks = (7 - ((leadingBlanks + days.length) % 7)) % 7;

  function showMonth(newYear: number, newMonthIndex: number) {
    // Normalise e.g. month 12 to January of the next year.
    const normalised = new Date(newYear, newMonthIndex, 1);
    setYear(normalised.getFullYear());
    setMonthIndex(normalised.getMonth());
  }

  function goToToday() {
    showMonth(todayYear, todayMonth - 1);
    setSelectedDate(today);
  }

  return (
    <div className="month-calendar">
      <div className="calendar-head">
        <h2>Calendar</h2>
      </div>
      <p className="field-sub">
        Weekly meetings for your shortlisted clubs (faded until you join), plus your deadlines, interviews, and classes.
      </p>
      {noMeetingTime.length > 0 && (
        <p className="calendar-missing-meetings">
          {noMeetingTime.length === 1
            ? "1 club on your shortlist doesn't list a meeting time, so it isn't on the calendar: "
            : `${noMeetingTime.length} clubs on your shortlist don't list a meeting time, so they aren't on the calendar: `}
          {noMeetingTime.map((rso) => rso.name).join(", ")}.
        </p>
      )}

      <ClashSummary clashes={clashes} classes={classes} />

      <div className="month-nav">
        <button
          type="button"
          className="btn btn-secondary icon-btn"
          aria-label="Previous month"
          onClick={() => showMonth(year, monthIndex - 1)}
        >
          <ChevronLeft size={18} />
        </button>
        <h3 className="month-title" aria-live="polite">{monthLabel(year, monthIndex)}</h3>
        <button
          type="button"
          className="btn btn-secondary icon-btn"
          aria-label="Next month"
          onClick={() => showMonth(year, monthIndex + 1)}
        >
          <ChevronRight size={18} />
        </button>
        <button type="button" className="btn btn-ghost" onClick={goToToday}>
          Today
        </button>
      </div>

      <div className="month-grid">
        {DAY_ORDER.map((day) => (
          <div key={day} className="month-weekday">{day.slice(0, 3)}</div>
        ))}
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <div key={`blank-${i}`} className="month-cell month-cell-blank" />
        ))}
        {days.map((day) => {
          const items = dayItems(day);
          const hidden = items.length - MAX_EVENTS_IN_CELL;
          const clashes = day.classes.some((item) => item.conflictsWith.length > 0);
          return (
            <button
              key={day.date}
              type="button"
              className={`month-cell ${day.date === today ? "month-cell-today" : ""} ${day.date === selectedDate ? "month-cell-selected" : ""}`}
              aria-label={`${longDateLabel(day.date)}, ${items.length} ${items.length === 1 ? "item" : "items"}${clashes ? ", has a clash" : ""}`}
              aria-pressed={day.date === selectedDate}
              onClick={() => setSelectedDate(day.date)}
            >
              <span className="month-day-number">{day.dayOfMonth}</span>
              <span className="month-events">
                {items.slice(0, MAX_EVENTS_IN_CELL).map(({ type, item }) => (
                  <span key={item.id} className={type === "class" ? classClassName(item) : eventClassName(item)}>
                    <span className="event-label">
                      {item.conflictsWith.length > 0 && <TriangleAlert size={10} aria-hidden="true" />}
                      {type === "class" ? item.entry.name : item.rso.name}
                    </span>
                  </span>
                ))}
                {hidden > 0 && <span className="event-more">+{hidden} more</span>}
              </span>
            </button>
          );
        })}
        {Array.from({ length: trailingBlanks }, (_, i) => (
          <div key={`trailing-${i}`} className="month-cell month-cell-blank" />
        ))}
      </div>

      <div className="calendar-legend" aria-hidden="true">
        <span className="legend-item"><span className="legend-swatch event-deadline" /> Application deadline</span>
        <span className="legend-item"><span className="legend-swatch event-interview" /> Interview</span>
        <span className="legend-item"><span className="legend-swatch event-meeting" /> Club meeting</span>
        <span className="legend-item"><span className="legend-swatch event-class" /> Class</span>
        <span className="legend-item"><span className="legend-swatch event-meeting event-conflict" /> Clash</span>
        <span className="legend-item"><span className="legend-swatch event-meeting event-tentative" /> Shortlisted, not joined yet</span>
      </div>

      <div className="day-agenda">
        <h3>{selectedDay ? longDateLabel(selectedDay.date) : "Pick a day"}</h3>
        {!selectedDay ? (
          <p className="field-sub">Click a day in this month to see what's on it.</p>
        ) : dayItems(selectedDay).length === 0 ? (
          <p className="field-sub">Nothing on this day.</p>
        ) : (
          <ul className="agenda-list">
            {dayItems(selectedDay).map(({ type, item }) =>
              type === "class" ? (
                <li key={item.id} className={`agenda-item ${classClassName(item)}`}>
                  <span className="agenda-time">{item.time}</span>
                  <span className="agenda-title">
                    {item.entry.name}
                    <span className="agenda-tag">class</span>
                    <ClashNote names={item.conflictsWith} suffix=" meeting" />
                  </span>
                </li>
              ) : (
                <li key={item.id} className={`agenda-item ${eventClassName(item)}`}>
                  <span className="agenda-time">{item.time || "All day"}</span>
                  <span className="agenda-title">
                    {item.title}
                    {item.tentative && <span className="agenda-tag">shortlisted</span>}
                    {item.done && <span className="agenda-tag">done</span>}
                    <ClashNote names={item.conflictsWith} suffix="" />
                    {item.kind === "meeting" && <span className="agenda-place">{item.rso.location}</span>}
                  </span>
                  {item.kind === "meeting" && hasMeeting(item.rso) && (
                    <button
                      type="button"
                      className="btn btn-ghost agenda-ics"
                      onClick={() => downloadIcs(item.rso)}
                      aria-label={`Add ${item.rso.name} meetings to your calendar app`}
                    >
                      <Download size={15} /> .ics
                    </button>
                  )}
                </li>
              ),
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
