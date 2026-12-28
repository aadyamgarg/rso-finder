import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { RSOS } from "../data/rsos";
import { askScout, findCandidates } from "../lib/scoutChat";
import { ScoutChat } from "./ScoutChat";

vi.mock("../lib/scoutChat", () => ({ findCandidates: vi.fn(), askScout: vi.fn() }));

const club = RSOS[0];

/** The chat as App uses it, holding whether it's open. */
function ChatWithState({ onShortlist }: { onShortlist: (rsoId: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <ScoutChat open={open} onOpenChange={setOpen} catalogReady isShortlisted={() => false}
      onShortlist={onShortlist} onViewShortlist={vi.fn()} onShowOnMap={vi.fn()} />
  );
}

function renderChat(onShortlist = vi.fn()) {
  render(<ChatWithState onShortlist={onShortlist} />);
  return onShortlist;
}

beforeEach(() => {
  vi.mocked(findCandidates).mockReset().mockResolvedValue([]);
  vi.mocked(askScout).mockReset();
});

test("asking Scout shows its answer with club cards that can be shortlisted", async () => {
  vi.mocked(askScout).mockResolvedValue({ reply: "Here are some chill picks!", picks: [{ id: club.id, reason: "Low-key and fun." }] });
  const onShortlist = renderChat();
  const user = userEvent.setup();

  await user.click(screen.getByRole("button", { name: "Ask Scout" }));
  await user.type(screen.getByRole("textbox", { name: "Message to Scout" }), "I like coding{Enter}");

  expect(await screen.findByText("Here are some chill picks!")).toBeInTheDocument();
  expect(screen.getByText("I like coding")).toBeInTheDocument();
  expect(screen.getByText("Low-key and fun.")).toBeInTheDocument();
  expect(vi.mocked(askScout).mock.calls[0][0]).toEqual([{ role: "student", text: "I like coding" }]);

  await user.click(screen.getByRole("button", { name: `Shortlist ${club.name}` }));
  expect(onShortlist).toHaveBeenCalledWith(club.id);
});

test("a failed answer explains what went wrong and can be tried again", async () => {
  vi.mocked(askScout)
    .mockRejectedValueOnce(new Error("Scout couldn't reach the AI just now. Try again in a moment."))
    .mockResolvedValueOnce({ reply: "Sorry for the wait!", picks: [] });
  renderChat();
  const user = userEvent.setup();

  await user.click(screen.getByRole("button", { name: "Ask Scout" }));
  await user.click(screen.getByRole("button", { name: /Beginner-friendly clubs/ }));

  expect(await screen.findByRole("alert")).toHaveTextContent("couldn't reach the AI");
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Sorry for the wait!")).toBeInTheDocument();
  expect(askScout).toHaveBeenCalledTimes(2);
});

test("the closed chat button reads Ask Scout, so it looks like something to click, not a notification", async () => {
  renderChat();
  const user = userEvent.setup();
  const toggle = screen.getByRole("button", { name: "Ask Scout" });
  expect(toggle).toHaveTextContent("Ask Scout");

  await user.click(toggle);
  expect(screen.getByRole("dialog", { name: "Chat with Scout" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Close chat with Scout" })).not.toHaveTextContent("Ask Scout");
});
