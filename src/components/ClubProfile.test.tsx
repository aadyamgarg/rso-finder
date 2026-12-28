import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { findRso, RSOS } from "../data/rsos";
import { ClubLinkButtons, ClubLogo, FunFact, SummaryNote } from "./ClubProfile";

const solarCar = findRso("solar")!;
const roboticsInSpace = findRso("iris")!;
const circleK = findRso("circlek")!;

describe("FunFact", () => {
  test("stays hidden until the button is pressed, then hides again", async () => {
    const user = userEvent.setup();
    render(<FunFact rso={solarCar} />);
    expect(screen.queryByText(solarCar.funFact!, { exact: false })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /fun fact/i }));
    expect(screen.getByText(solarCar.funFact!, { exact: false })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Source" })).toHaveAttribute("href", solarCar.funFactSource!);

    await user.click(screen.getByRole("button", { name: /hide fun fact/i }));
    expect(screen.queryByText(solarCar.funFact!, { exact: false })).not.toBeInTheDocument();
  });
});

describe("ClubLinkButtons", () => {
  test("shows every confirmed account", () => {
    render(<ClubLinkButtons rso={solarCar} />);
    expect(screen.getByRole("link", { name: /website/i })).toHaveAttribute("href", solarCar.links.website);
    expect(screen.getByRole("link", { name: /instagram/i })).toHaveAttribute("href", solarCar.links.instagram);
    expect(screen.getByRole("link", { name: /linkedin/i })).toHaveAttribute("href", solarCar.links.linkedin);
  });

  test("hides buttons for accounts that weren't confirmed", () => {
    render(<ClubLinkButtons rso={circleK} />);
    expect(screen.getByRole("link", { name: /website/i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /instagram/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /linkedin/i })).not.toBeInTheDocument();
  });
});

describe("ClubLogo", () => {
  test("shows an initials badge when the logo fails to load", () => {
    render(<ClubLogo rso={solarCar} size="banner" />);
    fireEvent.error(screen.getByRole("img", { name: "Illini Solar Car logo" }));
    expect(screen.getByRole("img", { name: "Illini Solar Car (no logo yet)" })).toHaveTextContent("ISC");
  });

  // WCS's logo is a banner about 4× wider than tall; in a square box its text was unreadable.
  test.each([
    { shape: "a wide banner logo gets a wider box", width: 310, height: 79, wide: true },
    { shape: "a square logo keeps the square box", width: 100, height: 100, wide: false },
  ])("$shape", ({ width, height, wide }) => {
    const wcs = findRso("wcs")!;
    render(<ClubLogo rso={wcs} size="small" />);
    const logo = screen.getByRole("img", { name: `${wcs.name} logo` });
    Object.defineProperty(logo, "naturalWidth", { value: width });
    Object.defineProperty(logo, "naturalHeight", { value: height });
    fireEvent.load(logo);
    expect(logo.parentElement!.classList.contains("club-logo-wide")).toBe(wide);
  });

  test("shows an initials badge for clubs without a logo", () => {
    render(<ClubLogo rso={roboticsInSpace} size="small" />);
    expect(screen.getByRole("img", { name: `${roboticsInSpace.name} (no logo yet)` })).toHaveTextContent("IRS");
  });
});

describe("club data", () => {
  test("Instagram and LinkedIn buttons go to those sites", () => {
    for (const rso of RSOS) {
      if (rso.links.instagram) expect(rso.links.instagram, rso.id).toMatch(/^https:\/\/www\.instagram\.com\/[\w.]+\/$/);
      if (rso.links.linkedin) expect(rso.links.linkedin, rso.id).toMatch(/^https:\/\/www\.linkedin\.com\/(company|school|in|showcase)\/[\w-]+\/$/);
    }
  });


  test("every link is a full https address", () => {
    for (const rso of RSOS) {
      const urls = [rso.links.website, rso.links.instagram, rso.links.linkedin, rso.funFactSource, rso.logoUrl];
      for (const url of urls.filter((u): u is string => !!u)) {
        expect(url, rso.id).toMatch(/^https:\/\/[^\s]+$/);
      }
    }
  });
});

describe("SummaryNote", () => {
  test("says a description is a summary and links where it came from", () => {
    render(<SummaryNote sources={["https://one.illinois.edu/IllinoisSailing/", "https://www.example.org/notice.pdf"]} />);
    expect(screen.getByText(/summary written from the club's pages/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "one.illinois.edu" })).toHaveAttribute("href", "https://one.illinois.edu/IllinoisSailing/");
    expect(screen.getByRole("link", { name: "example.org" })).toBeInTheDocument();
  });

  test("shows nothing for a club's own description", () => {
    const { container } = render(<SummaryNote sources={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
