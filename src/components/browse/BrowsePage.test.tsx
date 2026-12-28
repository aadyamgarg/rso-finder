import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { NO_FILTERS, type Club, type ClubFilters, type SortOrder } from "../../lib/clubSearch";
import { BrowsePage } from "./BrowsePage";

function club(name: string, changes: Partial<Club>): Club {
  return {
    slug: name.toLowerCase().replace(/\W+/g, "-"), name, description: "", descriptionSources: null, funFact: null, funFactSource: null, category: "Technology", tags: ["Technology"],
    links: { website: "https://example.com" }, logoUrl: null, meetingDay: null, meetingTime: null, meetingLocation: null,
    recruitmentStatus: "unknown", timeCommitment: null, beginnerFriendly: null, selectivity: null, hasInterview: null,
    membershipFees: null, membershipRequirements: null, ...changes,
  };
}

// Stands in for the database, so the test doesn't need the internet.
vi.mock("../../lib/clubsApi", () => ({
  useClubs: () => ({
    status: "ready",
    retry: () => {},
    clubs: [
      club("Agentic AI @ UIUC", { description: "Build AI agents together.", timeCommitment: "moderate", beginnerFriendly: true }),
      club("Machine Learning Club", {
        description: "Machine learning projects.", recruitmentStatus: "closed", timeCommitment: "casual", beginnerFriendly: true,
      }),
      club("Illini Dance Team", {
        category: "Performance Arts", tags: ["Performance Arts"], description: "We dance.", timeCommitment: "serious",
        beginnerFriendly: false,
      }),
    ],
  }),
}));

function Harness() {
  const [filters, setFilters] = useState<ClubFilters>(NO_FILTERS);
  const [sort, setSort] = useState<SortOrder>("relevance");
  const [shortlisted, setShortlisted] = useState<string[]>([]);
  return (
    <BrowsePage
      filters={filters}
      onFiltersChange={setFilters}
      sort={sort}
      onSortChange={setSort}
      shortlist={{
        isShortlisted: (id) => shortlisted.includes(id),
        onShortlist: (id) => setShortlisted((ids) => [...ids, id]),
        onViewShortlist: () => {},
      }}
    />
  );
}

describe("Browse", () => {
  test("search and filters narrow the clubs together, and clearing brings them back", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByText("Showing all 3 clubs")).toBeInTheDocument();

    await user.type(screen.getByRole("searchbox", { name: /search clubs/i }), "ai");
    expect(screen.getByText("2 clubs match")).toBeInTheDocument();

    await user.click(screen.getByLabelText(/hide clubs not taking new members/i));
    expect(screen.getByText("1 club matches")).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Agentic AI @ UIUC" })).toBeInTheDocument();

    await user.clear(screen.getByRole("searchbox", { name: /search clubs/i }));
    await user.type(screen.getByRole("searchbox", { name: /search clubs/i }), "zzz");
    expect(screen.getByText(/no clubs match "zzz" with these filters/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /clear search and filters/i }));
    expect(screen.getByText("Showing all 3 clubs")).toBeInTheDocument();
  });

  // The owner searched for Illini Esports with a category filter left on from earlier, saw "No clubs
  // match", and thought the club was missing from the site.
  test("a search hidden only by filters says so, and one click shows the club", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.selectOptions(screen.getByLabelText(/category/i), "Technology");
    await user.type(screen.getByRole("searchbox", { name: /search clubs/i }), "dance team");
    expect(screen.getByText(/illini dance team matches "dance team", but your filters are hiding it/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /clear filters and show it/i }));
    expect(screen.getByRole("article", { name: "Illini Dance Team" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: /search clubs/i })).toHaveValue("dance team");
  });

  test("time commitment and beginner-friendly filters count and narrow every club", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByLabelText(/highly committed \(1\)/i));
    expect(screen.getByText("1 club matches")).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Illini Dance Team" })).toBeInTheDocument();

    await user.click(screen.getByLabelText(/highly committed/i));
    await user.click(screen.getByLabelText(/beginner-friendly \(2\)/i));
    expect(screen.getByText("2 clubs match")).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Illini Dance Team" })).not.toBeInTheDocument();
  });

  test("any club can be shortlisted from its card", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Shortlist Illini Dance Team" }));
    expect(screen.getByRole("article", { name: "Illini Dance Team" })).toHaveTextContent("Shortlisted");
    expect(screen.getAllByRole("button", { name: /^Shortlist / })).toHaveLength(2);
  });
});
