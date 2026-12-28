import type { SortOrder } from "../../lib/clubSearch";

const SORT_OPTIONS: { value: SortOrder; label: string }[] = [
  { value: "relevance", label: "Best match" },
  { value: "name-asc", label: "Name, A to Z" },
  { value: "name-desc", label: "Name, Z to A" },
];

export function SortDropdown({ value, onChange }: { value: SortOrder; onChange: (sort: SortOrder) => void }) {
  return (
    <label className="sort-dropdown">
      <span>Sort by</span>
      <select className="filter-select" value={value} onChange={(event) => onChange(event.target.value as SortOrder)}>
        {SORT_OPTIONS.map(({ value: option, label }) => (
          <option key={option} value={option}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
