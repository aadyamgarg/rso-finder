import {
  Calendar,
  Compass,
  House,
  Map as MapIcon,
  Menu,
  Search,
  ShieldCheck,
  Star,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FOOTER_PAGES } from "../lib/footerPages";

export type Page =
  | "home" | "find" | "browse" | "shortlist" | "schedule" | "map" | "profile" | "moderation" | "credits" | "privacy";

const TABS: { page: Page; label: string; hint: string; Icon: LucideIcon }[] = [
  { page: "home", label: "Home", hint: "What's coming up", Icon: House },
  { page: "find", label: "Find", hint: "Take the quiz and see your matches", Icon: Search },
  { page: "browse", label: "Browse", hint: "Search every club on campus", Icon: Compass },
  { page: "shortlist", label: "Shortlist", hint: "Clubs you starred and their status", Icon: Star },
  { page: "schedule", label: "Schedule", hint: "Deadlines, interviews, and classes", Icon: Calendar },
  { page: "map", label: "Map", hint: "Where clubs meet", Icon: MapIcon },
  { page: "profile", label: "Profile", hint: "Your major, year, and interests", Icon: UserRound },
];

/** Only for moderators. */
const MODERATION_TAB = { page: "moderation" as const, label: "Moderation", hint: "Review reported posts", Icon: ShieldCheck };

interface AppNavProps {
  page: Page;
  shortlistCount: number;
  onSelect: (page: Page) => void;
  /** Adds the Moderation tab. */
  showModeration?: boolean;
}

function CountDot({ page, count }: { page: Page; count: number }) {
  return page === "shortlist" && count > 0 ? <span className="count-dot">{count}</span> : null;
}

/**
 * The main navigation: a row of tabs on wide screens, and on phones a Menu button that opens a
 * list of every page with its name and what it's for. CSS decides which one shows.
 */
export function AppNav({ page, shortlistCount, onSelect, showModeration = false }: AppNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const tabs = showModeration ? [...TABS, MODERATION_TAB] : TABS;
  // Footer pages aren't tabs, but the phone menu still says where you are.
  const currentLabel = FOOTER_PAGES[page] ?? (tabs.find((tab) => tab.page === page) ?? tabs[0]).label;

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOnOutsideClick);
    };
  }, [menuOpen]);

  function select(target: Page) {
    setMenuOpen(false);
    onSelect(target);
  }

  return (
    <>
      <nav className="tabs" aria-label="Main">
        {tabs.map(({ page: tabPage, label, Icon }) => (
          <button
            key={tabPage}
            type="button"
            className={`tab ${page === tabPage ? "tab-active" : ""}`}
            onClick={() => select(tabPage)}
            aria-label={label}
            title={label}
          >
            <Icon size={15} /> <span className="tab-label">{label}</span>
            <CountDot page={tabPage} count={shortlistCount} />
          </button>
        ))}
      </nav>

      <div className="phone-menu" ref={menuRef}>
        <button
          type="button"
          className="phone-menu-button"
          aria-expanded={menuOpen}
          aria-controls="phone-menu-list"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={18} /> : <Menu size={18} />}
          <span>Menu</span>
          <span className="phone-menu-current">· {currentLabel}</span>
        </button>
        {menuOpen && (
          <nav id="phone-menu-list" className="phone-menu-list" aria-label="Menu">
            {tabs.map(({ page: tabPage, label, hint, Icon }) => (
              <button
                key={tabPage}
                type="button"
                className={`phone-menu-item ${page === tabPage ? "phone-menu-item-active" : ""}`}
                aria-current={page === tabPage ? "page" : undefined}
                onClick={() => select(tabPage)}
              >
                <Icon size={20} />
                <span className="phone-menu-text">
                  <span className="phone-menu-label">
                    {label} <CountDot page={tabPage} count={shortlistCount} />
                  </span>
                  <span className="phone-menu-hint">{hint}</span>
                </span>
              </button>
            ))}
          </nav>
        )}
      </div>
    </>
  );
}
