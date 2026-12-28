import { useEffect, useRef, useState } from "react";
import { ACCOUNT_UPDATE_EVENT, noteLocalChange } from "./accountSync";

/**
 * Like useState, but the value is saved to localStorage under `key` and
 * restored on the next page load. `parse` turns saved data back into a value,
 * upgrading older formats if needed; if it returns undefined (old or corrupted
 * data it can't use), `initialValue` is used instead.
 *
 * When a student is signed in, each save is also sent to their account, and
 * changes made on another device replace the value here (see accountSync).
 */
export function useStoredState<T>(
  key: string,
  initialValue: T,
  parse: (saved: unknown) => T | undefined,
) {
  const [value, setValue] = useState<T>(() => readStored(key, initialValue, parse));
  // The latest fallback and parser, for reading a change from another device.
  const reader = useRef({ initialValue, parse });
  useEffect(() => {
    reader.current = { initialValue, parse };
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // If storage is full or blocked the app still works; it just won't remember.
    }
    noteLocalChange(key, value);
  }, [key, value]);

  useEffect(() => {
    const showAccountChange = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== key) return;
      setValue(readStored(key, reader.current.initialValue, reader.current.parse));
    };
    window.addEventListener(ACCOUNT_UPDATE_EVENT, showAccountChange);
    return () => window.removeEventListener(ACCOUNT_UPDATE_EVENT, showAccountChange);
  }, [key]);

  return [value, setValue] as const;
}

function readStored<T>(key: string, initialValue: T, parse: (saved: unknown) => T | undefined): T {
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null) {
      const parsed = parse(JSON.parse(saved));
      if (parsed !== undefined) return parsed;
    }
  } catch {
    // Storage can be unavailable (private browsing) or hold invalid JSON; start fresh.
  }
  return initialValue;
}
