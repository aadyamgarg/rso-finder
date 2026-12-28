import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { useClubs } from "../../lib/clubsApi";
import type { ShortlistActions } from "../MatchResults";
import { NO_FILTERS, activeFilterCount, searchClubs, type ClubFilters, type SortOrder } from "../../lib/clubSearch";
import { FilterSidebar } from "./FilterSidebar";
import { RSOGrid } from "./RSOGrid";
import { SearchBar } from "./SearchBar";
import { SortDropdown } from "./SortDropdown";

interface BrowsePageProps {
  filters: ClubFilters;
  onFiltersChange: (filters: ClubFilters) => void;
  sort: SortOrder;
  onSortChange: (sort: SortOrder) => void;
  shortlist: ShortlistActions;
}

/** Search every UIUC club in the database and narrow the results with filters. */
export function BrowsePage({ filters, onFiltersChange, sort, onSortChange, shortlist }: BrowsePageProps) {
  const clubsState = useClubs();
  // On phones the filters fold away behind a button.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const clubs = clubsState.status === "ready" ? clubsState.clubs : null;
  const results = useMemo(() => (clubs ? searchClubs(clubs, filters, sort) : []), [clubs, filters, sort]);
  const filterCount = activeFilterCount(filters);
  // When filters hide everything the search matches, say so: a filter left on from earlier made
  // the owner think a club (Illini Esports) was missing from the site.
  const hiddenByFilters = useMemo(
    () =>
      clubs && results.length === 0 && filterCount > 0 && filters.query.trim()
        ? searchClubs(clubs, { ...NO_FILTERS, query: filters.query }, sort)
        : [],
    [clubs, results.length, filterCount, filters.query, sort],
  );

  return (
    <section className="results browse-page">
      <div className="section-head">
        <div>
          <h2>Browse all clubs</h2>
          <p className="field-sub">
            {clubs ? `Every registered student organization on OneIllinois: ${clubs.length.toLocaleString()} clubs.` : "Every registered student organization on OneIllinois."}
          </p>
        </div>
      </div>

      <SearchBar value={filters.query} onChange={(query) => onFiltersChange({ ...filters, query })} />

      {clubsState.status === "loading" && <p className="field-sub" role="status">Loading clubs…</p>}

      {clubsState.status === "error" && (
        <div className="browse-error" role="alert">
          <p>Couldn't load the clubs. Check your internet connection and try again.</p>
          <p className="field-sub">{clubsState.message}</p>
          <button type="button" className="btn btn-secondary" onClick={clubsState.retry}>
            <RotateCcw size={15} /> Try again
          </button>
        </div>
      )}

      {clubs && (
        <div className="browse-layout">
          <button
            type="button"
            className="btn btn-secondary browse-filters-toggle"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <SlidersHorizontal size={15} /> Filters{filterCount > 0 && ` (${filterCount})`}
          </button>
          <div className={`browse-sidebar ${filtersOpen ? "browse-sidebar-open" : ""}`}>
            <FilterSidebar clubs={clubs} filters={filters} onChange={onFiltersChange} />
          </div>

          <div className="browse-results">
            <div className="browse-results-head">
              <p className="browse-count" role="status">
                {filterCount === 0 && !filters.query.trim()
                  ? `Showing all ${results.length.toLocaleString()} clubs`
                  : `${results.length.toLocaleString()} ${results.length === 1 ? "club matches" : "clubs match"}`}
              </p>
              <SortDropdown value={sort} onChange={onSortChange} />
            </div>
            {results.length === 0 ? (
              hiddenByFilters.length > 0 ? (
                <div className="browse-empty">
                  <p>
                    {hiddenByFilters.length === 1
                      ? `${hiddenByFilters[0].name} matches "${filters.query}", but your filters are hiding it.`
                      : `${hiddenByFilters.length} clubs match "${filters.query}", but your filters are hiding them.`}
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onFiltersChange({ ...NO_FILTERS, query: filters.query })}
                  >
                    Clear filters and show {hiddenByFilters.length === 1 ? "it" : "them"}
                  </button>
                </div>
              ) : (
                <div className="browse-empty">
                  <p>No clubs match {filters.query ? `"${filters.query}" with ` : ""}these filters.</p>
                  <button type="button" className="btn btn-secondary" onClick={() => onFiltersChange(NO_FILTERS)}>
                    Clear search and filters
                  </button>
                </div>
              )
            ) : (
              <RSOGrid key={JSON.stringify([filters, sort])} clubs={results} shortlist={shortlist} />
            )}
          </div>
        </div>
      )}
    </section>
  );
}
