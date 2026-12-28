import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { ResetLinkPage } from "./ResetLinkPage";

describe("ResetLinkPage", () => {
  // Illinois's email scanner opened reset links before students did, using them up (2026-11-23).
  test("opening a reset link doesn't use it; only pressing Continue does", async () => {
    const onContinue = vi.fn(async () => {});
    const user = userEvent.setup();
    render(<ResetLinkPage onContinue={onContinue} />);
    expect(onContinue).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /continue/i }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});
