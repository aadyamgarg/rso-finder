import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { newShortlistEntry } from "../lib/shortlist";
import { ShortlistView } from "./ShortlistView";

function renderShortlist(catalogStatus: "loading" | "error" | "ready", handlers = { onRemove: vi.fn(), onRetry: vi.fn() }) {
  render(
    <ShortlistView
      entries={[newShortlistEntry("solar"), newShortlistEntry("not-loaded-yet")]}
      drafts={{}}
      onEdit={vi.fn()}
      savedAt={{}}
      onDiscard={vi.fn()}
      onRemove={handlers.onRemove}
      onShowOnMap={vi.fn()}
      onFindRsos={vi.fn()}
      catalogStatus={catalogStatus}
      onRetryCatalog={handlers.onRetry}
      resume={null}
      onAddResume={vi.fn()}
    />,
  );
  return handlers;
}

describe("a shortlisted club whose details aren't here", () => {
  test("says it's loading while the database's clubs load, next to the clubs that are ready", () => {
    renderShortlist("loading");
    expect(screen.getByRole("article", { name: "Illini Solar Car" })).toBeInTheDocument();
    expect(screen.getByText("Loading this club's details…")).toBeInTheDocument();
  });

  test("offers to try again when the clubs failed to load", async () => {
    const { onRetry } = renderShortlist("error");
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  test("offers to remove a club that's no longer listed", async () => {
    const { onRemove } = renderShortlist("ready");
    await userEvent.setup().click(screen.getByRole("button", { name: "Remove from shortlist" }));
    expect(onRemove).toHaveBeenCalledWith("not-loaded-yet");
  });
});
