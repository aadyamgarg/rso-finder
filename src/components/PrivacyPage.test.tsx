import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { PrivacyPage } from "./PrivacyPage";

describe("PrivacyPage", () => {
  test("says what's saved, what goes to Gemini, and how to remove data", () => {
    render(<PrivacyPage onBack={() => {}} />);
    expect(screen.getByRole("heading", { name: "Saved to your account" })).toBeInTheDocument();
    expect(screen.getByText(/your profile and resume are not sent/i)).toBeInTheDocument();
    expect(screen.getByText(/use delete account at the bottom of profile/i)).toBeInTheDocument();
  });

  test("Back at the top and at the bottom both go back", async () => {
    const onBack = vi.fn();
    render(<PrivacyPage onBack={onBack} />);
    for (const button of screen.getAllByRole("button", { name: "Back" })) await userEvent.click(button);
    expect(onBack).toHaveBeenCalledTimes(2);
  });
});
