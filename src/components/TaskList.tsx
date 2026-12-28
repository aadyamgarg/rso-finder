import { ListChecks } from "lucide-react";
import type { Rso } from "../data/rsos";
import { formatShortDate, formatTime, isBefore, todayAsDateString } from "../lib/dates";
import { statusLabel, type ShortlistEntry } from "../lib/shortlist";

export type TaskKind = "apply" | "interview";

export interface Task {
  kind: TaskKind;
  rso: Rso;
  entry: ShortlistEntry;
}

interface TaskListProps {
  tasks: Task[];
  onToggle: (task: Task, done: boolean) => void;
}

/** What each kind of task shows, and what "done" and "locked" mean for it. */
function describeTask({ kind, rso, entry }: Task) {
  if (kind === "apply") {
    return {
      label: `Apply to ${rso.name}`,
      date: entry.deadline,
      time: "",
      done: entry.status !== "interested",
      // Un-checking only undoes "Applied"; later stages are changed on the Shortlist tab.
      locked: entry.status !== "interested" && entry.status !== "applied",
    };
  }
  return {
    label: `Interview with ${rso.name}`,
    date: entry.interviewDate,
    time: entry.interviewTime,
    done: entry.interviewDone,
    // Once Joined or Rejected is set, the interview result is final.
    locked: entry.status !== "interview",
  };
}

/** Unfinished tasks first, then by date; tasks without a date after dated ones. */
function sortTasks(tasks: Task[]): Task[] {
  const sortKey = (task: Task) => {
    const { done, date, time } = describeTask(task);
    return `${done ? 1 : 0}-${date || "9999-99-99"}-${time || "99:99"}`;
  };
  return [...tasks].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
}

export function TaskList({ tasks, onToggle }: TaskListProps) {
  const today = todayAsDateString();

  return (
    <div className="tasks">
      <h2>To do</h2>
      {tasks.length === 0 ? (
        <p className="field-sub tasks-empty">
          <ListChecks size={16} /> Nothing to do yet. Applications show up here when you shortlist a club
          that needs one, and interviews when you set a club to Interview.
        </p>
      ) : (
        <ul className="task-list">
          {sortTasks(tasks).map((task) => {
            const { label, date, time, done, locked } = describeTask(task);
            const datePassed = !done && date !== "" && isBefore(date, today);
            const when = date ? `${formatShortDate(date)}${time ? `, ${formatTime(time)}` : ""}` : "";
            let meta: string;
            if (done) meta = task.kind === "interview" && !locked ? "Done" : statusLabel(task.entry.status);
            else if (!date) meta = "No date set";
            else if (datePassed) meta = task.kind === "apply" ? `Deadline passed · ${when}` : `Was ${when}`;
            else meta = task.kind === "apply" ? `Due ${when}` : when;
            return (
              <li key={`${task.kind}-${task.rso.id}`} className={`task task-${task.kind} ${done ? "task-done" : ""}`}>
                <label>
                  <input
                    type="checkbox"
                    checked={done}
                    disabled={locked}
                    onChange={(e) => onToggle(task, e.target.checked)}
                  />
                  <span className="task-name">{label}</span>
                </label>
                <span className={`task-meta ${datePassed ? "task-overdue" : ""}`}>{meta}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
