import { useEffect, useState } from "react";

export type Theme = "light" | "dark";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function deviceTheme(): Theme {
  return typeof window.matchMedia === "function" && window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

/**
 * The current theme and a toggle. The theme follows the device's light/dark setting. The sun/moon
 * button switches it for this visit only: the next visit, or a change to the device's setting,
 * goes back to matching the device.
 */
export function useTheme() {
  const [device, setDevice] = useState<Theme>(deviceTheme);
  // The button's choice, or null to follow the device. Kept in memory only, never saved.
  const [choice, setChoice] = useState<Theme | null>(null);
  const theme = choice ?? device;

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(DARK_QUERY);
    const followDevice = () => {
      setDevice(query.matches ? "dark" : "light");
      setChoice(null);
    };
    query.addEventListener("change", followDevice);
    return () => query.removeEventListener("change", followDevice);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = () => setChoice(theme === "dark" ? "light" : "dark");
  return { theme, toggleTheme };
}
