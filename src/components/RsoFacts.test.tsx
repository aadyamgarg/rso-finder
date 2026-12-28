import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { findRso } from "../data/rsos";
import { RsoFacts } from "./RsoFacts";

describe("RsoFacts", () => {
  test("shows a club's time commitment and whether it suits beginners, marked as estimates", () => {
    const bhangra = findRso("bhangra")!;
    render(<RsoFacts rso={bhangra} />);
    expect(screen.getByText(/highly committed/i)).toBeInTheDocument();
    expect(screen.getByText(/experience or a tryout expected/i)).toBeInTheDocument();
    expect(screen.getAllByText("(estimated)")).toHaveLength(2);
  });

  test("leaves both out when a club has no estimate", () => {
    const acm = { ...findRso("acm")!, timeCommitment: null, beginnerFriendly: null };
    render(<RsoFacts rso={acm} />);
    expect(screen.queryByText("(estimated)")).not.toBeInTheDocument();
  });
});
