interface CategoryFilterProps {
  categories: { value: string; count: number }[];
  selected: string | null;
  onChange: (category: string | null) => void;
}

/** One main category at a time, with how many clubs are in each. */
export function CategoryFilter({ categories, selected, onChange }: CategoryFilterProps) {
  return (
    <label className="filter-group">
      <span className="filter-label">Category</span>
      <select
        className="filter-select"
        value={selected ?? ""}
        onChange={(event) => onChange(event.target.value || null)}
      >
        <option value="">All categories</option>
        {categories.map(({ value, count }) => (
          <option key={value} value={value}>
            {value} ({count})
          </option>
        ))}
      </select>
    </label>
  );
}
