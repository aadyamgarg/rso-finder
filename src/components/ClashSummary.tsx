import { CircleCheck, TriangleAlert } from "lucide-react";
import type { WeeklyClash } from "../lib/calendarEvents";
import type { ClassEntry } from "../lib/classes";
import { formatTime } from "../lib/dates";

interface ClashSummaryProps {
  clashes: WeeklyClash[];
  classes: ClassEntry[];
}

function shortDay(day: string): string {
  return day.slice(0, 3);
}

/**
 * Every clash between your classes and your clubs' meetings, listed above the calendar.
 * Hidden until you've added a class.
 */
export function ClashSummary({ clashes, classes }: ClashSummaryProps) {
  if (classes.length === 0) return null;

  if (clashes.length === 0) {
    return (
      <p className="clash-summary clash-summary-clear" role="status">
        <CircleCheck size={17} aria-hidden="true" /> No clashes: none of your clubs' meetings overlap your classes.
      </p>
    );
  }

  const count = clashes.length === 1 ? "1 clash" : `${clashes.length} clashes`;
  return (
    <section className="clash-summary" aria-label="Clashes with your classes">
      <h3>
        <TriangleAlert size={17} aria-hidden="true" /> {count} with your classes
      </h3>
      <ul>
        {clashes.map(({ id, classEntry, rso, day, joined }) => (
          <li key={id}>
            <strong>{classEntry.name}</strong> ({shortDay(day)} {formatTime(classEntry.start)}–
            {formatTime(classEntry.end)}) overlaps the <strong>{rso.name}</strong> meeting ({shortDay(day)}{" "}
            {rso.meetingTime})
            <span className="clash-status">{joined ? "Joined" : "Shortlisted"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
