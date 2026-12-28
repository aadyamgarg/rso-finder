import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { CREDIT_GROUPS } from "../data/credits";
import { CreditsPage } from "./CreditsPage";

describe("CreditsPage", () => {
  test("names where the club data and map came from, with links that open in a new tab", () => {
    render(<CreditsPage onBack={() => {}} />);
    const oneIllinois = screen.getByRole("link", { name: /oneillinois club directory/i });
    expect(oneIllinois).toHaveAttribute("href", "https://one.illinois.edu/club_signup");
    expect(oneIllinois).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("link", { name: /openstreetmap contributors/i })).toBeInTheDocument();
    expect(screen.getByText(/club logos belong to their clubs/i)).toBeInTheDocument();
    expect(screen.getByText(/own code is under the mit license/i)).toBeInTheDocument();
  });

  test("Back at the top and at the bottom both go back", async () => {
    const onBack = vi.fn();
    render(<CreditsPage onBack={onBack} />);
    const backButtons = screen.getAllByRole("button", { name: "Back" });
    expect(backButtons).toHaveLength(2);
    for (const button of backButtons) await userEvent.click(button);
    expect(onBack).toHaveBeenCalledTimes(2);
  });

  test("every link is HTTPS", () => {
    const links = CREDIT_GROUPS.flatMap((group) => group.credits).flatMap((credit) => credit.href ?? []);
    expect(links.length).toBeGreaterThan(5);
    for (const link of links) expect(link).toMatch(/^https:\/\//);
  });
});
