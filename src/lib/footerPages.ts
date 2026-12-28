import type { Page } from "../components/AppNav";

/** Pages opened from the footer rather than a tab, with their names. */
export const FOOTER_PAGES: Partial<Record<Page, string>> = { credits: "Credits", privacy: "Privacy" };
