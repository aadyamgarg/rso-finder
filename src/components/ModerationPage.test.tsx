import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import type { ModerationApi, ModerationItem } from "../lib/moderation";
import { ModerationPage } from "./ModerationPage";

const NOW = "2026-11-28T12:00:00Z";

/** An in-memory moderation queue. */
function fakeApi(items: ModerationItem[]): ModerationApi {
  let queue = structuredClone(items);
  return {
    isModerator: async () => true,
    queue: async () => structuredClone(queue),
    async moderate(_kind, postId, action) {
      queue = queue.flatMap((item) => {
        if (item.id !== postId) return [item];
        if (action === "dismiss") return [];
        return [{ ...item, hidden: action === "hide", reports: [] }];
      });
    },
  };
}

const reported: ModerationItem = {
  kind: "answer", id: "a1", club: "ACM", text: "Buy cheap sneakers at spam.example", context: "Is it fun?",
  author: null, createdAt: NOW, hidden: false,
  reports: [{ reason: "spam", details: "Ad link", createdAt: NOW }],
};

describe("ModerationPage", () => {
  test("with nothing reported, Scout says all clear", async () => {
    render(<ModerationPage api={fakeApi([])} />);
    expect(await screen.findByText(/all clear/i)).toBeInTheDocument();
    expect(screen.getByText("No hidden posts.")).toBeInTheDocument();
  });

  test("a reported post shows its reasons without saying who wrote or reported it, and can be hidden then restored", async () => {
    const user = userEvent.setup();
    render(<ModerationPage api={fakeApi([reported])} />);

    const card = (await screen.findByText("Buy cheap sneakers at spam.example")).closest("li")!;
    expect(within(card).getByText("Anonymous student", { exact: false })).toBeInTheDocument();
    expect(within(card).getByText(/answering: “is it fun\?”/i)).toBeInTheDocument();
    expect(within(card).getByText("Spam or ads")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Needs review (1)" })).toBeInTheDocument();

    await user.click(within(card).getByRole("button", { name: /hide post/i }));
    expect(await screen.findByRole("heading", { name: "Hidden (1)" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Needs review (0)" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/won't see it anymore/i);

    await user.click(screen.getByRole("button", { name: /restore/i }));
    expect(await screen.findByRole("heading", { name: "Hidden (0)" })).toBeInTheDocument();
  });

  test("dismissing keeps the post up and clears it from the queue", async () => {
    const user = userEvent.setup();
    render(<ModerationPage api={fakeApi([reported])} />);
    await user.click(await screen.findByRole("button", { name: /keep it up/i }));
    expect(await screen.findByText(/all clear/i)).toBeInTheDocument();
  });
});
