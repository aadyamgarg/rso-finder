import { useMemo } from "react";
import { COMMITMENT_OPTIONS } from "../../data/rsos";
import { NO_FILTERS, activeFilterCount, countValues, type Club, type ClubFilters } from "../../lib/clubSearch";
import { CategoryFilter } from "./CategoryFilter";
import { TagSelector } from "./TagSelector";

interface FilterSidebarProps {
  clubs: Club[];
  filters: ClubFilters;
  onChange: (filters: ClubFilters) => void;
}

/** Every filter in one panel. They all apply at once, together with the search words. */
export function FilterSidebar({ clubs, filters, onChange }: FilterSidebarProps) {
  const categories = useMemo(() => countValues(clubs.map((club) => club.category)), [clubs]);
  const tags = useMemo(() => countValues(clubs.flatMap((club) => club.tags)), [clubs]);
  const closedCount = clubs.filter((club) => club.recruitmentStatus === "closed").length;
  const beginnerCount = clubs.filter((club) => club.beginnerFriendly === true).length;
  const commitmentCounts = COMMITMENT_OPTIONS.map((option) => ({
    ...option,
    count: clubs.filter((club) => club.timeCommitment === option.id).length,
  }));
  const update = (changes: Partial<ClubFilters>) => onChange({ ...filters, ...changes });

  return (
    <aside className="filter-sidebar" aria-label="Filters">
      <div className="filter-sidebar-head">
        <h3>Filters</h3>
        {activeFilterCount(filters) > 0 && (
          <button type="button" className="btn btn-ghost" onClick={() => onChange({ ...NO_FILTERS, query: filters.query })}>
            Clear all
          </button>
        )}
      </div>

      <CategoryFilter categories={categories} selected={filters.category} onChange={(category) => update({ category })} />
      <TagSelector tags={tags} selected={filters.tags} onChange={(selectedTags) => update({ tags: selectedTags })} />

      <fieldset className="filter-group">
        <legend className="filter-label">Recruiting</legend>
        <label className="filter-check">
          <input
            type="checkbox"
            checked={filters.acceptingMembersOnly}
            onChange={(event) => update({ acceptingMembersOnly: event.target.checked })}
          />
          Hide clubs not taking new members ({closedCount})
        </label>
      </fieldset>

      <fieldset className="filter-group">
        <legend className="filter-label">Time commitment</legend>
        {commitmentCounts.map(({ id, label, count }) => (
          <label key={id} className={`filter-check ${count === 0 ? "filter-check-empty" : ""}`}>
            <input
              type="checkbox"
              checked={filters.timeCommitments.includes(id)}
              disabled={count === 0 && !filters.timeCommitments.includes(id)}
              onChange={(event) =>
                update({
                  timeCommitments: event.target.checked
                    ? [...filters.timeCommitments, id]
                    : filters.timeCommitments.filter((c) => c !== id),
                })
              }
            />
            {label} ({count})
          </label>
        ))}
      </fieldset>

      <fieldset className="filter-group">
        <legend className="filter-label">Experience</legend>
        <label className={`filter-check ${beginnerCount === 0 ? "filter-check-empty" : ""}`}>
          <input
            type="checkbox"
            checked={filters.beginnerFriendlyOnly}
            disabled={beginnerCount === 0 && !filters.beginnerFriendlyOnly}
            onChange={(event) => update({ beginnerFriendlyOnly: event.target.checked })}
          />
          Beginner-friendly ({beginnerCount})
        </label>
      </fieldset>

      <p className="filter-hint">
        Numbers count clubs in the whole directory. OneIllinois doesn't list time commitment or
        whether a club suits beginners, so those are estimated from each club's description.
      </p>
    </aside>
  );
}
