import { afterEach, describe, expect, test, vi } from "vitest";
import {
  ACCOUNT_UPDATE_EVENT,
  connectAccount,
  disconnectAccount,
  noteLocalChange,
  pullLatest,
  uploadNow,
  type AccountStore,
  type SyncedKey,
} from "./accountSync";

/** An account kept in memory, standing in for the student_data table. */
function fakeAccount(saved: Partial<Record<SyncedKey, unknown>> = {}) {
  const data: Partial<Record<SyncedKey, unknown>> = structuredClone(saved);
  const store: AccountStore & { data: typeof data; saves: number } = {
    data,
    saves: 0,
    load: async () => structuredClone(data),
    save: async (key, value) => {
      store.saves += 1;
      data[key] = structuredClone(value);
    },
  };
  return store;
}

function local(key: string) {
  const saved = localStorage.getItem(`rso-finder:${key}`);
  return saved === null ? undefined : JSON.parse(saved);
}

afterEach(async () => {
  await disconnectAccount();
});

describe("account sync", () => {
  test("moves data saved in the browser before accounts into a new account", async () => {
    localStorage.setItem("rso-finder:shortlist", JSON.stringify([{ rsoId: "acm", status: "applied" }]));
    const account = fakeAccount();

    await connectAccount(account);

    expect(account.data.shortlist).toEqual([{ rsoId: "acm", status: "applied" }]);
  });

  test("signing in on another device shows the account's data, not what that browser had", async () => {
    localStorage.setItem("rso-finder:shortlist", JSON.stringify([]));
    const account = fakeAccount({ shortlist: [{ rsoId: "acm", status: "applied" }], classes: [] });

    await connectAccount(account);

    expect(local("shortlist")).toEqual([{ rsoId: "acm", status: "applied" }]);
    expect(account.saves).toBe(0);
  });

  test("fills in the profile name from sign-up when the profile has none", async () => {
    const account = fakeAccount({ profile: { name: "", major: "Computer Science" } });

    await connectAccount(account, "Jordan");

    expect(local("profile")).toMatchObject({ name: "Jordan", major: "Computer Science" });
    expect(account.data.profile).toMatchObject({ name: "Jordan" });
  });

  test("keeps a name the student already saved", async () => {
    await connectAccount(fakeAccount({ profile: { name: "Jo" } }), "Jordan");

    expect(local("profile")).toMatchObject({ name: "Jo" });
  });

  test("uploads changes, and doesn't re-send values the account already has", async () => {
    const account = fakeAccount({ classes: [] });
    await connectAccount(account);

    noteLocalChange("rso-finder:classes", []);
    noteLocalChange("rso-finder:theme", "dark");
    await uploadNow();
    expect(account.saves).toBe(0);

    noteLocalChange("rso-finder:classes", [{ name: "CS 124" }]);
    await uploadNow();
    expect(account.data.classes).toEqual([{ name: "CS 124" }]);
    expect(account.data).not.toHaveProperty("theme");
  });

  test("shows a change made on another device", async () => {
    const account = fakeAccount({ shortlist: [{ rsoId: "acm", status: "interested" }] });
    await connectAccount(account);
    const updated = vi.fn();
    window.addEventListener(ACCOUNT_UPDATE_EVENT, updated);

    account.data.shortlist = [{ rsoId: "acm", status: "applied" }];
    await pullLatest();

    window.removeEventListener(ACCOUNT_UPDATE_EVENT, updated);
    expect(local("shortlist")).toEqual([{ rsoId: "acm", status: "applied" }]);
    expect(updated).toHaveBeenCalledTimes(1);
  });

  test("a change from the database with its keys reordered isn't treated as new", async () => {
    const account = fakeAccount({ profile: { name: "Jordan", year: "Junior" } });
    await connectAccount(account);
    const updated = vi.fn();
    window.addEventListener(ACCOUNT_UPDATE_EVENT, updated);

    account.data.profile = { year: "Junior", name: "Jordan" };
    await pullLatest();

    window.removeEventListener(ACCOUNT_UPDATE_EVENT, updated);
    expect(updated).not.toHaveBeenCalled();
  });

  test("a failed upload is kept and sent on the next try", async () => {
    const account = fakeAccount();
    await connectAccount(account);
    const save = account.save;
    account.save = async () => {
      throw new Error("offline");
    };

    noteLocalChange("rso-finder:answers", null);
    await uploadNow();
    expect(account.data).not.toHaveProperty("answers");

    account.save = save;
    await uploadNow();
    expect(account.data.answers).toBeNull();
  });

  test("signing out sends unsent changes, then clears this student's data from the browser", async () => {
    localStorage.setItem("rso-finder:theme", JSON.stringify("dark"));
    const account = fakeAccount({ shortlist: [] });
    await connectAccount(account);

    noteLocalChange("rso-finder:shortlist", [{ rsoId: "acm" }]);
    await disconnectAccount();

    expect(account.data.shortlist).toEqual([{ rsoId: "acm" }]);
    expect(local("shortlist")).toBeUndefined();
    expect(local("theme")).toBe("dark");
  });
});
