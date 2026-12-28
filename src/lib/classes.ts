import { DAY_ORDER, type Weekday } from "../data/rsos";

/** A class the student takes, repeating every week on the same days and times. */
export interface ClassEntry {
  id: string;
  name: string;
  days: Weekday[];
  /** "HH:MM" in 24-hour time, as an <input type="time"> gives it. */
  start: string;
  end: string;
}

export type ClassDraft = Omit<ClassEntry, "id">;

export interface ClassErrors {
  name?: string;
  days?: string;
  time?: string;
}

/** Classes meet on weekdays only, which keeps the day picker short. */
export const CLASS_DAYS: Weekday[] = DAY_ORDER.slice(0, 5);

export const EMPTY_CLASS: ClassDraft = { name: "", days: [], start: "", end: "" };

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validateClass(draft: ClassDraft): ClassErrors {
  const errors: ClassErrors = {};
  if (draft.name.trim() === "") errors.name = "Give the class a name, like CS 124.";
  if (draft.days.length === 0) errors.days = "Pick at least one day.";
  if (!TIME_PATTERN.test(draft.start) || !TIME_PATTERN.test(draft.end)) {
    errors.time = "Enter a start and end time.";
  } else if (draft.end <= draft.start) {
    errors.time = "The class has to end after it starts.";
  }
  return errors;
}

/** Turns a checked draft into a class, with days in week order and the name tidied. */
export function classFromDraft(draft: ClassDraft, id: string): ClassEntry {
  return {
    id,
    name: draft.name.trim(),
    days: CLASS_DAYS.filter((day) => draft.days.includes(day)),
    start: draft.start,
    end: draft.end,
  };
}

function parseClass(value: unknown): ClassEntry | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const entry = value as Record<string, unknown>;
  const valid =
    typeof entry.id === "string" &&
    typeof entry.name === "string" &&
    Array.isArray(entry.days) &&
    entry.days.every((day) => CLASS_DAYS.includes(day as Weekday)) &&
    typeof entry.start === "string" &&
    typeof entry.end === "string" &&
    Object.keys(validateClass(entry as unknown as ClassDraft)).length === 0;
  return valid ? (entry as unknown as ClassEntry) : undefined;
}

/** Reads the saved classes, skipping any that are damaged rather than losing them all. */
export function parseClasses(value: unknown): ClassEntry[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.map(parseClass).filter((entry) => entry !== undefined);
}
