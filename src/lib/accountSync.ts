/**
 * Keeps what the app saves in the browser (profile, shortlist, classes, quiz answers and results)
 * in step with the signed-in student's account, so it follows them to every device.
 *
 * The app keeps reading and writing localStorage through useStoredState, exactly as before signing
 * in existed. This module sits underneath it:
 *   - Signing in downloads the account's data into localStorage before the app opens. Anything the
 *     browser has that the account doesn't (data saved before accounts existed) is uploaded.
 *   - Every change is uploaded shortly after it's made.
 *   - pullLatest() fetches changes made on other devices and hands them to the app.
 *   - Signing out uploads anything unsent, then clears this student's data from the browser.
 */

import { EMPTY_PROFILE } from "./profile";

/** The names the account uses. In localStorage each is stored as "rso-finder:" + name. */
export const SYNCED_KEYS = ["profile", "shortlist", "classes", "answers", "quiz-results", "resume"] as const;
export type SyncedKey = (typeof SYNCED_KEYS)[number];

const STORAGE_PREFIX = "rso-finder:";

/** Fired on window when an account change from another device has been written to localStorage. */
export const ACCOUNT_UPDATE_EVENT = "rso-finder:account-update";

/** Waits this long after a change before uploading, so typing a note sends one upload, not twenty. */
const UPLOAD_DELAY_MS = 800;

/** Where the account's data lives. The real one is Supabase; tests pass a stand-in. */
export interface AccountStore {
  /** Every saved item, by name. Missing names have never been saved. */
  load(): Promise<Partial<Record<SyncedKey, unknown>>>;
  save(key: SyncedKey, value: unknown): Promise<void>;
}

export type SyncStatus = "saved" | "saving" | "error";

let store: AccountStore | null = null;
/** What the account holds for each item, as compared JSON, so unchanged values aren't re-sent. */
const lastSynced = new Map<SyncedKey, string>();
/** Changes waiting to be uploaded. */
const pending = new Map<SyncedKey, unknown>();
let uploadTimer: ReturnType<typeof setTimeout> | null = null;
let uploading: Promise<void> = Promise.resolve();
let status: SyncStatus = "saved";
const statusListeners = new Set<() => void>();

function setStatus(next: SyncStatus) {
  if (next === status) return;
  status = next;
  statusListeners.forEach((listener) => listener());
}

export function getSyncStatus(): SyncStatus {
  return status;
}

export function subscribeSyncStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

/**
 * JSON with object keys sorted. The database stores JSON with its keys in its own order, so plain
 * JSON.stringify would see every downloaded value as "changed".
 */
function comparable(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) =>
    inner && typeof inner === "object" && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => a.localeCompare(b)))
      : inner,
  );
}

function syncedKeyFor(storageKey: string): SyncedKey | null {
  const name = storageKey.slice(STORAGE_PREFIX.length);
  return storageKey.startsWith(STORAGE_PREFIX) && (SYNCED_KEYS as readonly string[]).includes(name)
    ? (name as SyncedKey)
    : null;
}

function readLocal(key: SyncedKey): unknown {
  try {
    const saved = localStorage.getItem(STORAGE_PREFIX + key);
    return saved === null ? undefined : JSON.parse(saved);
  } catch {
    return undefined;
  }
}

function writeLocal(key: SyncedKey, value: unknown) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the app still gets the value through the update event.
  }
}

/**
 * Signs the sync in to an account and gets the browser ready for the app to open: the account's
 * data replaces what the browser has, and browser data the account doesn't have yet is uploaded.
 * `name` (from sign-up) fills in the profile's name when the profile has none.
 * Throws if the account can't be loaded, so the caller can offer to retry.
 */
export async function connectAccount(accountStore: AccountStore, name = ""): Promise<void> {
  resetState();
  const remote = await accountStore.load();
  for (const key of SYNCED_KEYS) {
    if (key in remote) {
      writeLocal(key, remote[key]);
      lastSynced.set(key, comparable(remote[key]));
    } else {
      const local = readLocal(key);
      if (local !== undefined) pending.set(key, local);
    }
  }

  const profile = readLocal("profile");
  const profileName = profile && typeof profile === "object" ? (profile as { name?: unknown }).name : undefined;
  if (name.trim() && !(typeof profileName === "string" && profileName.trim())) {
    const named = { ...EMPTY_PROFILE, ...(profile && typeof profile === "object" ? profile : {}), name: name.trim() };
    writeLocal("profile", named);
    pending.set("profile", named);
  }

  store = accountStore;
  await uploadNow();
}

/** Called by useStoredState whenever it saves. Queues an upload if the value is a synced one. */
export function noteLocalChange(storageKey: string, value: unknown) {
  const key = syncedKeyFor(storageKey);
  if (!store || !key) return;
  if (lastSynced.get(key) === comparable(value)) {
    pending.delete(key);
    return;
  }
  pending.set(key, value);
  if (uploadTimer) clearTimeout(uploadTimer);
  uploadTimer = setTimeout(() => void uploadNow(), UPLOAD_DELAY_MS);
}

/** Uploads every waiting change right away. Failed uploads stay waiting and are retried next time. */
export function uploadNow(): Promise<void> {
  if (uploadTimer) clearTimeout(uploadTimer);
  uploadTimer = null;
  uploading = uploading.then(async () => {
    const accountStore = store;
    if (!accountStore || pending.size === 0) return;
    setStatus("saving");
    let failed = false;
    for (const [key, value] of [...pending]) {
      pending.delete(key);
      try {
        await accountStore.save(key, value);
        lastSynced.set(key, comparable(value));
      } catch {
        failed = true;
        // Keep a newer change if one arrived while this upload was failing.
        if (!pending.has(key)) pending.set(key, value);
      }
    }
    setStatus(failed ? "error" : pending.size > 0 ? "saving" : "saved");
  });
  return uploading;
}

/**
 * Fetches changes made on other devices, writes them to localStorage, and fires
 * ACCOUNT_UPDATE_EVENT so the app shows them. A change this device hasn't uploaded yet wins over
 * the account's copy, because it is newer. Fails quietly: the next pull tries again.
 */
export async function pullLatest(): Promise<void> {
  const accountStore = store;
  if (!accountStore) return;
  await uploadNow();
  let remote: Partial<Record<SyncedKey, unknown>>;
  try {
    remote = await accountStore.load();
  } catch {
    return;
  }
  if (store !== accountStore) return; // Signed out while loading.
  for (const key of SYNCED_KEYS) {
    if (!(key in remote) || pending.has(key)) continue;
    const latest = comparable(remote[key]);
    if (latest === lastSynced.get(key)) continue;
    lastSynced.set(key, latest);
    writeLocal(key, remote[key]);
    window.dispatchEvent(new CustomEvent(ACCOUNT_UPDATE_EVENT, { detail: STORAGE_PREFIX + key }));
  }
}

/**
 * Uploads anything unsent, then removes this student's data from the browser so the next person
 * to use it can't see it. Other browser settings stay, since they aren't personal.
 */
export async function disconnectAccount(): Promise<void> {
  await uploadNow();
  forgetAccount();
}

/** Drops the account's copy from this browser without saving anything first (the account was deleted). */
export function forgetAccount(): void {
  resetState();
  for (const key of SYNCED_KEYS) {
    try {
      localStorage.removeItem(STORAGE_PREFIX + key);
    } catch {
      // Storage blocked: there's nothing saved to remove.
    }
  }
}

function resetState() {
  if (uploadTimer) clearTimeout(uploadTimer);
  uploadTimer = null;
  store = null;
  lastSynced.clear();
  pending.clear();
  setStatus("saved");
}
