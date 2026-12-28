import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LoginPage } from "./LoginPage";

const auth = vi.hoisted(() => ({ signUp: vi.fn(), signIn: vi.fn(), requestPasswordReset: vi.fn() }));
vi.mock("../lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/auth")>()),
  signUp: auth.signUp,
  signIn: auth.signIn,
  requestPasswordReset: auth.requestPasswordReset,
}));

beforeEach(() => {
  auth.signUp.mockReset().mockResolvedValue(true);
  auth.signIn.mockReset().mockResolvedValue(undefined);
  auth.requestPasswordReset.mockReset().mockResolvedValue(undefined);
});

async function fillSignUp(user: ReturnType<typeof userEvent.setup>, email: string, password = "squirrel1") {
  await user.type(screen.getByLabelText(/^name/i), "Jordan");
  await user.type(screen.getByLabelText(/illinois email/i), email);
  await user.type(screen.getByLabelText(/^password/i), password);
  await user.click(screen.getByRole("button", { name: /^create account$/i }));
}

describe("LoginPage", () => {
  test("a first-time visitor sees Scout and the create-account form", () => {
    render(<LoginPage />);
    expect(screen.getByText(/i'm scout/i)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /create account/i })).toHaveAttribute("aria-selected", "true");
  });

  test("creates an account with a name, Illinois email, and password", async () => {
    const user = userEvent.setup();
    render(<LoginPage />);
    await fillSignUp(user, "jordan@illinois.edu");
    expect(auth.signUp).toHaveBeenCalledWith({ name: "Jordan", email: "jordan@illinois.edu", password: "squirrel1" });
  });

  test("asks for an Illinois email and a longer password instead of sending", async () => {
    const user = userEvent.setup();
    render(<LoginPage />);
    await fillSignUp(user, "jordan@gmail.com", "short");
    expect(screen.getByText(/use your @illinois.edu email/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  test("signs in to an existing account, and explains a wrong password", async () => {
    auth.signIn.mockRejectedValue(new Error("That email and password don't match an account."));
    const user = userEvent.setup();
    render(<LoginPage />);
    await user.click(screen.getByRole("tab", { name: /sign in/i }));
    await user.type(screen.getByLabelText(/^email/i), "jordan@illinois.edu");
    await user.type(screen.getByLabelText(/^password/i), "wrongpass");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));
    expect(auth.signIn).toHaveBeenCalledWith("jordan@illinois.edu", "wrongpass");
    expect(await screen.findByRole("alert")).toHaveTextContent(/don't match/i);
  });

  test("a browser that has signed in before opens on Sign in", () => {
    localStorage.setItem("rso-finder:signed-in-before", "true");
    render(<LoginPage />);
    expect(screen.getByRole("tab", { name: /sign in/i })).toHaveAttribute("aria-selected", "true");
  });

  test("Forgot password emails a reset link and says to check the inbox", async () => {
    const user = userEvent.setup();
    render(<LoginPage />);
    await user.click(screen.getByRole("tab", { name: /sign in/i }));
    await user.click(screen.getByRole("button", { name: /forgot password/i }));

    expect(screen.getByRole("heading", { name: /reset your password/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/^password/i)).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/^email/i), "jordan@illinois.edu");
    await user.click(screen.getByRole("button", { name: /send reset link/i }));

    expect(auth.requestPasswordReset).toHaveBeenCalledWith("jordan@illinois.edu");
    expect(await screen.findByRole("status")).toHaveTextContent(/reset link is on its way/i);
    await user.click(screen.getByRole("button", { name: /back to sign in/i }));
    expect(screen.getByLabelText(/^password/i)).toBeInTheDocument();
  });

  test("an expired reset link opens Sign in with an explanation", () => {
    render(<LoginPage notice="That reset link has expired or was already used." />);
    expect(screen.getByRole("alert")).toHaveTextContent(/expired/i);
    expect(screen.getByRole("tab", { name: /sign in/i })).toHaveAttribute("aria-selected", "true");
  });
});
