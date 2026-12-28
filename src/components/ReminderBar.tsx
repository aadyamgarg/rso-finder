import { BellRing } from "lucide-react";
import { dueSoon, REMINDER_DAYS } from "../lib/calendarEvents";
import { relativeDay, todayAsDateString } from "../lib/dates";
import type { ShortlistEntry } from "../lib/shortlist";

interface ReminderBarProps {
  shortlist: ShortlistEntry[];
  onOpenSchedule: () => void;
}

/** A strip under the tabs listing deadlines and interviews coming up this week. Hidden when nothing is due. */
export function ReminderBar({ shortlist, onOpenSchedule }: ReminderBarProps) {
  const today = todayAsDateString();
  const reminders = dueSoon(shortlist, today);
  if (reminders.length === 0) return null;

  return (
    <aside className="reminder-bar" aria-label={`Due in the next ${REMINDER_DAYS} days`}>
      <BellRing size={17} aria-hidden="true" className="reminder-icon" />
      <ul className="reminder-list">
        {reminders.map(({ date, event }) => (
          <li key={event.id}>
            <strong>{event.title}</strong> {relativeDay(date, today)}
            {event.time && ` at ${event.time}`}
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-secondary reminder-action" onClick={onOpenSchedule}>
        Open schedule
      </button>
    </aside>
  );
}
