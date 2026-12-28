import type { Rso } from "../data/rsos";
import { isBefore } from "./dates";

export const APPLICATION_STATUSES = [
  { id: "interested", label: "Interested" },
  { id: "applied", label: "Applied" },
  { id: "interview", label: "Interview" },
  { id: "joined", label: "Joined" },
  { id: "rejected", label: "Rejected" },
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]["id"];

/** The status as shown to the user, e.g. "applied" → "Applied". */
export function statusLabel(status: ApplicationStatus): string {
  return APPLICATION_STATUSES.find((s) => s.id === status)?.label ?? status;
}

export interface ShortlistEntry {
  rsoId: string;
  status: ApplicationStatus;
  /** Application deadline as "YYYY-MM-DD", or "" if none is set. */
  deadline: string;
  /** Interview or audition date as "YYYY-MM-DD", or "" if none is set. */
  interviewDate: string;
  /** Interview start time as "HH:MM" (24-hour), or "" if none is set. */
  interviewTime: string;
  /** Checked off on the Schedule tab once the interview has happened. */
  interviewDone: boolean;
  notes: string;
}

/** The editable part of an entry: what the Save button writes. */
export type ShortlistDraft = Omit<ShortlistEntry, "rsoId">;

export function newShortlistEntry(rsoId: string): ShortlistEntry {
  return {
    rsoId,
    status: "interested",
    deadline: "",
    interviewDate: "",
    interviewTime: "",
    interviewDone: false,
    notes: "",
  };
}

export function draftMatchesEntry(draft: ShortlistDraft, entry: ShortlistEntry): boolean {
  return (Object.keys(draft) as (keyof ShortlistDraft)[]).every((field) => draft[field] === entry[field]);
}

/**
 * Only clubs known to need an application get an application task. Open clubs have nothing to apply
 * for, and most database clubs don't say, so they don't fill the to-do list with guesses.
 */
export function needsApplication(rso: Rso): boolean {
  return rso.selectivity === "moderate" || rso.selectivity === "selective";
}

/** Clubs known to interview, or that don't say, can have an interview; only clubs known not to can't. */
export function mayInterview(rso: Rso): boolean {
  return rso.hasInterview !== false;
}

/**
 * Statuses to offer in the dropdown. Interview only appears for clubs with an
 * interview, audition, or tryout round, and only once the application is in
 * (status is past Interested).
 */
export function availableStatuses(rso: Rso, current: ApplicationStatus) {
  const interviewAllowed = mayInterview(rso) && current !== "interested";
  return APPLICATION_STATUSES.filter(
    (status) => status.id !== "interview" || interviewAllowed || current === "interview",
  );
}

/** True when the application deadline has gone by and the user still hasn't applied. */
export function isDeadlinePassed(entry: Pick<ShortlistEntry, "status" | "deadline">, today: string): boolean {
  return entry.status === "interested" && entry.deadline !== "" && isBefore(entry.deadline, today);
}

export interface DraftErrors {
  deadline?: string;
  interviewDate?: string;
}

/**
 * Rejects dates in the past. Only dates the user changed are checked, so a
 * deadline that passed on its own doesn't stop them saving other edits.
 */
export function validateDraft(draft: ShortlistDraft, saved: ShortlistEntry, today: string): DraftErrors {
  const errors: DraftErrors = {};
  if (draft.deadline !== saved.deadline && draft.deadline !== "" && isBefore(draft.deadline, today)) {
    errors.deadline = "The deadline can't be in the past. Pick today or a later date.";
  }
  if (
    draft.interviewDate !== saved.interviewDate &&
    draft.interviewDate !== "" &&
    isBefore(draft.interviewDate, today)
  ) {
    errors.interviewDate = "The interview date can't be in the past. Pick today or a later date.";
  }
  return errors;
}

/** How long notes wait after the last keystroke before saving, so they don't save on every letter. */
export const NOTES_SAVE_DELAY_MS = 1000;

/**
 * When a club's unsaved edits should save on their own: right away for a status or date, after
 * NOTES_SAVE_DELAY_MS when only the notes changed, or null when a date fails validateDraft (the
 * card shows why, and nothing saves until it's fixed).
 */
export function autoSaveDelay(draft: ShortlistDraft, saved: ShortlistEntry, today: string): number | null {
  if (Object.keys(validateDraft(draft, saved, today)).length > 0) return null;
  const changed = (Object.keys(draft) as (keyof ShortlistDraft)[]).filter((field) => draft[field] !== saved[field]);
  return changed.every((field) => field === "notes") ? NOTES_SAVE_DELAY_MS : 0;
}

/** Reads one saved entry, filling in fields added since it was saved. */
function parseShortlistEntry(value: unknown): ShortlistEntry | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const entry = value as Record<string, unknown>;
  const interviewDate = entry.interviewDate ?? "";
  const interviewTime = entry.interviewTime ?? "";
  const interviewDone = entry.interviewDone ?? false;
  const valid =
    typeof entry.rsoId === "string" &&
    APPLICATION_STATUSES.some((status) => status.id === entry.status) &&
    typeof entry.deadline === "string" &&
    typeof interviewDate === "string" &&
    typeof interviewTime === "string" &&
    typeof interviewDone === "boolean" &&
    typeof entry.notes === "string";
  return valid
    ? ({ ...entry, interviewDate, interviewTime, interviewDone } as ShortlistEntry)
    : undefined;
}

/**
 * Reads the saved shortlist. Entries are kept even when their club isn't in the catalog yet: the
 * database's clubs load after the page does, and dropping them here would erase them for good.
 */
export function parseShortlist(value: unknown): ShortlistEntry[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const entries = value.map(parseShortlistEntry);
  return entries.every((entry) => entry !== undefined) ? entries : undefined;
}
