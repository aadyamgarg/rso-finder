import { describe, expect, test } from "vitest";
import { cleanReply, conversationPrompt, parseChatRequest } from "../../api/scout-chat";
import type { ChatCandidate } from "./scoutChatTypes";

const club = (id: string): ChatCandidate => ({
  id,
  name: `Club ${id}`,
  category: "Technology",
  description: "We build things.",
  commitment: "casual",
  beginnerFriendly: "yes",
  selectivity: "open",
  meets: "not listed",
  cost: "Free",
});

describe("parseChatRequest", () => {
  const good = { messages: [{ role: "student", text: "I like coding" }], candidates: [club("acm")] };

  test("accepts a normal question", () => {
    expect(parseChatRequest(good).ok).toBe(true);
  });

  test("rejects a missing body, an empty message, and a conversation ending with Scout", () => {
    expect(parseChatRequest(null).ok).toBe(false);
    expect(parseChatRequest({ ...good, messages: [{ role: "student", text: "  " }] }).ok).toBe(false);
    expect(parseChatRequest({ ...good, messages: [{ role: "scout", text: "Hi" }] }).ok).toBe(false);
  });

  test("rejects messages that are too long and too many clubs", () => {
    expect(parseChatRequest({ ...good, messages: [{ role: "student", text: "a".repeat(601) }] }).ok).toBe(false);
    expect(parseChatRequest({ ...good, candidates: Array.from({ length: 151 }, (_, i) => club(`c${i}`)) }).ok).toBe(false);
  });
});

describe("cleanReply", () => {
  test("drops clubs that weren't in the list, repeats, and anything past 3", () => {
    const candidates = ["a", "b", "c", "d"].map(club);
    const answer = {
      reply: " Here you go! ",
      picks: ["made-up", "a", "a", "b", "c", "d"].map((id) => ({ id, reason: `Fits ${id} ` })),
    };
    expect(cleanReply(answer, candidates)).toEqual({
      reply: "Here you go!",
      picks: [
        { id: "a", reason: "Fits a" },
        { id: "b", reason: "Fits b" },
        { id: "c", reason: "Fits c" },
      ],
    });
  });
});

test("the prompt lists each club's facts and the conversation", () => {
  const prompt = conversationPrompt({
    messages: [{ role: "student", text: "Something chill" }, { role: "scout", text: "Try Club acm!" }, { role: "student", text: "More?" }],
    candidates: [club("acm")],
  });
  expect(prompt).toContain("acm | Club acm | Technology; time: casual; beginner friendly: yes");
  expect(prompt).toContain("Student: Something chill\nScout: Try Club acm!\nStudent: More?");
});
