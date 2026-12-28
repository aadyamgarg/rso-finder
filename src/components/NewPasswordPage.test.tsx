import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { NewPasswordPage } from "./NewPasswordPage";

const auth = vi.hoisted(() => ({ updatePassword: vi.fn() }));
vi.mock("../lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/auth")>()),
  updatePassword: auth.updatePassword,
}));

beforeEach(() => {
  auth.updatePassword.mockReset().mockResolvedValue(undefined);
});

async function choose(user: ReturnType<typeof userEvent.setup>, password: string, repeat: string) {
  await user.type(screen.getByLabelText(/^new password/i, { selector: "input" }), password);
  await user.type(screen.getByLabelText(/type it again/i), repeat);
  await user.click(screen.getByRole("button", { name: /save new password/i }));
}

describe("NewPasswordPage", () => {
  test("saves the new password, then opens the app", async () => {
    const onSaved = vi.fn();
    const user = userEvent.setup();
    render(<NewPasswordPage email="jordan@illinois.edu" onSaved={onSaved} />);
    expect(screen.getByRole("heading", { name: /jordan@illinois.edu/i })).toBeInTheDocument();

    await choose(user, "acorns123", "acorns123");

    expect(auth.updatePassword).toHaveBeenCalledWith("acorns123");
    expect(onSaved).toHaveBeenCalled();
  });

  test("won't save a short password or two that don't match", async () => {
    const onSaved = vi.fn();
    const user = userEvent.setup();
    render(<NewPasswordPage email="jordan@illinois.edu" onSaved={onSaved} />);

    await choose(user, "short", "short");
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^new password/i, { selector: "input" }));
    await user.type(screen.getByLabelText(/^new password/i, { selector: "input" }), "acorns123");
    await user.click(screen.getByRole("button", { name: /save new password/i }));
    expect(screen.getByText(/don't match/i)).toBeInTheDocument();
    expect(auth.updatePassword).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  test("explains when Supabase refuses the password", async () => {
    auth.updatePassword.mockRejectedValue(new Error("That's your current password. Pick a new one."));
    const user = userEvent.setup();
    render(<NewPasswordPage email="jordan@illinois.edu" onSaved={vi.fn()} />);
    await choose(user, "acorns123", "acorns123");
    expect(await screen.findByRole("alert")).toHaveTextContent(/current password/i);
  });
});
