import { useState } from "react";

/** Shown before "Show all tags", so the sidebar stays short. */
const COLLAPSED_TAG_COUNT = 10;

interface TagSelectorProps {
  tags: { value: string; count: number }[];
  selected: string[];
  onChange: (tags: string[]) => void;
}

/** Interest tags as toggle chips. A club matches if it has any selected tag. */
export function TagSelector({ tags, selected, onChange }: TagSelectorProps) {
  const [expanded, setExpanded] = useState(false);
  // Selected tags always stay visible, even when the list is collapsed.
  const visible = expanded
    ? tags
    : tags.filter(({ value }, i) => i < COLLAPSED_TAG_COUNT || selected.includes(value));

  function toggle(tag: string) {
    onChange(selected.includes(tag) ? selected.filter((t) => t !== tag) : [...selected, tag]);
  }

  return (
    <fieldset className="filter-group">
      <legend className="filter-label">Interests</legend>
      <p className="filter-hint">Clubs with any of the interests you pick.</p>
      <div className="chip-row">
        {visible.map(({ value, count }) => (
          <button
            key={value}
            type="button"
            className={`chip chip-small ${selected.includes(value) ? "chip-active" : ""}`}
            aria-pressed={selected.includes(value)}
            onClick={() => toggle(value)}
          >
            {value} <span className="chip-count">{count}</span>
          </button>
        ))}
      </div>
      {tags.length > COLLAPSED_TAG_COUNT && (
        <button type="button" className="btn btn-ghost filter-more" onClick={() => setExpanded((e) => !e)}>
          {expanded ? "Show fewer" : `Show all ${tags.length} interests`}
        </button>
      )}
    </fieldset>
  );
}
