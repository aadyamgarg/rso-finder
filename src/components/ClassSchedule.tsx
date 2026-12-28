import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import type { Weekday } from "../data/rsos";
import {
  CLASS_DAYS,
  EMPTY_CLASS,
  classFromDraft,
  validateClass,
  type ClassDraft,
  type ClassEntry,
} from "../lib/classes";
import { formatTime } from "../lib/dates";

interface ClassScheduleProps {
  classes: ClassEntry[];
  onChange: (classes: ClassEntry[]) => void;
}

function daysLabel(days: Weekday[]): string {
  return days.map((day) => day.slice(0, 3)).join(", ");
}

/** The "My classes" list and form, so club meetings can be checked against class times. */
export function ClassSchedule({ classes, onChange }: ClassScheduleProps) {
  const formId = useId();
  const [draft, setDraft] = useState<ClassDraft>(EMPTY_CLASS);
  // The class being edited, or null when the form adds a new one.
  const [editingId, setEditingId] = useState<string | null>(null);
  // Errors only show after the first try, so an empty form isn't covered in red.
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [message, setMessage] = useState("");

  const errors = validateClass(draft);
  const shownErrors = triedSubmit ? errors : {};

  function edit(changes: Partial<ClassDraft>) {
    setDraft((current) => ({ ...current, ...changes }));
    setMessage("");
  }

  function toggleDay(day: Weekday) {
    setDraft((current) => ({
      ...current,
      days: current.days.includes(day) ? current.days.filter((d) => d !== day) : [...current.days, day],
    }));
    setMessage("");
  }

  function resetForm() {
    setDraft(EMPTY_CLASS);
    setEditingId(null);
    setTriedSubmit(false);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setTriedSubmit(true);
    if (Object.keys(errors).length > 0) return;
    const saved = classFromDraft(draft, editingId ?? crypto.randomUUID());
    onChange(editingId ? classes.map((c) => (c.id === editingId ? saved : c)) : [...classes, saved]);
    setMessage(editingId ? `Saved ${saved.name}.` : `Added ${saved.name}. It's on the calendar below.`);
    resetForm();
  }

  function startEditing(entry: ClassEntry) {
    setDraft({ name: entry.name, days: entry.days, start: entry.start, end: entry.end });
    setEditingId(entry.id);
    setTriedSubmit(false);
    setMessage("");
  }

  function remove(entry: ClassEntry) {
    onChange(classes.filter((c) => c.id !== entry.id));
    if (editingId === entry.id) resetForm();
    setMessage(`Removed ${entry.name}.`);
  }

  return (
    <div className="class-schedule">
      <h2>My classes</h2>
      <p className="field-sub">
        Add your classes to see them on the calendar. Any club meeting that overlaps a class is marked as a clash.
      </p>

      {classes.length === 0 ? (
        <p className="field-sub">No classes yet.</p>
      ) : (
        <ul className="class-list">
          {classes.map((entry) => (
            <li key={entry.id} className={`class-item ${editingId === entry.id ? "class-item-editing" : ""}`}>
              <span className="class-name">{entry.name}</span>
              <span className="task-meta">
                {daysLabel(entry.days)} · {formatTime(entry.start)}–{formatTime(entry.end)}
              </span>
              <span className="class-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  aria-label={`Edit ${entry.name}`}
                  onClick={() => startEditing(entry)}
                >
                  <Pencil size={15} /> Edit
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-danger"
                  aria-label={`Remove ${entry.name}`}
                  onClick={() => remove(entry)}
                >
                  <Trash2 size={15} /> Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <form className="class-form" onSubmit={submit} noValidate aria-label={editingId ? "Edit class" : "Add a class"}>
        <h3>{editingId ? "Edit class" : "Add a class"}</h3>
        <div className="tracker-row class-form-row">
          <label htmlFor={`${formId}-name`}>
            Class name
            <input
              id={`${formId}-name`}
              type="text"
              placeholder="e.g. CS 124"
              maxLength={60}
              value={draft.name}
              aria-invalid={shownErrors.name !== undefined}
              aria-describedby={shownErrors.name ? `${formId}-name-error` : undefined}
              onChange={(e) => edit({ name: e.target.value })}
            />
            {shownErrors.name && <span id={`${formId}-name-error`} className="field-error">{shownErrors.name}</span>}
          </label>
          <label htmlFor={`${formId}-start`}>
            Starts
            <input
              id={`${formId}-start`}
              type="time"
              value={draft.start}
              aria-invalid={shownErrors.time !== undefined}
              aria-describedby={shownErrors.time ? `${formId}-time-error` : undefined}
              onChange={(e) => edit({ start: e.target.value })}
            />
          </label>
          <label htmlFor={`${formId}-end`}>
            Ends
            <input
              id={`${formId}-end`}
              type="time"
              value={draft.end}
              aria-invalid={shownErrors.time !== undefined}
              aria-describedby={shownErrors.time ? `${formId}-time-error` : undefined}
              onChange={(e) => edit({ end: e.target.value })}
            />
          </label>
        </div>
        {shownErrors.time && <span id={`${formId}-time-error`} className="field-error">{shownErrors.time}</span>}

        <fieldset className="class-days">
          <legend>Days</legend>
          <div className="chip-row">
            {CLASS_DAYS.map((day) => (
              <button
                key={day}
                type="button"
                className={`chip chip-small ${draft.days.includes(day) ? "chip-active" : ""}`}
                aria-pressed={draft.days.includes(day)}
                onClick={() => toggleDay(day)}
              >
                {day.slice(0, 3)}
              </button>
            ))}
          </div>
          {shownErrors.days && <span className="field-error">{shownErrors.days}</span>}
        </fieldset>

        <div className="save-row">
          <button type="submit" className="btn btn-primary">
            {editingId ? <><Check size={16} /> Save class</> : <><Plus size={16} /> Add class</>}
          </button>
          {editingId && (
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              Cancel
            </button>
          )}
          {message && <span className="saved-note" role="status">{message}</span>}
        </div>
      </form>
    </div>
  );
}
