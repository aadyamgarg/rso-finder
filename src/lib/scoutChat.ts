import { findRso, type Rso } from "../data/rsos";
import { fetchQuizSimilarities } from "./clubsApi";
import {
  MAX_CANDIDATES,
  MAX_MESSAGES,
  type ChatCandidate,
  type ChatMessage,
  type ChatReply,
} from "./scoutChatTypes";
import { supabase } from "./supabaseClient";
import { embedTexts } from "./textModel";

/** How many of the student's latest messages decide which clubs Scout looks at, so follow-ups keep the topic. */
const SEARCH_MESSAGES = 3;

/** The words the club search uses: the student's latest few messages. */
export function searchText(messages: ChatMessage[]): string {
  return messages
    .filter((message) => message.role === "student")
    .slice(-SEARCH_MESSAGES)
    .map((message) => message.text)
    .join(" ");
}

/** A club's first sentence, at most 160 characters, so 150 clubs fit in one quick request. */
export function firstSentence(blurb: string): string {
  const sentence = blurb.split(/(?<=[.!?])\s/)[0].trim();
  return sentence.length <= 160 ? sentence : `${sentence.slice(0, 159).trimEnd()}…`;
}

/** A club in the short form the AI reads. Missing facts are spelled out so it doesn't guess. */
export function toCandidate(rso: Rso): ChatCandidate {
  const yesNo = (value: boolean | null) => (value === null ? "unknown" : value ? "yes" : "no");
  const meets = rso.meetingDay && rso.meetingTime
    ? `${rso.meetingDay}s ${rso.meetingTime}${rso.location ? ` at ${rso.location}` : ""}`
    : "not listed";
  return {
    id: rso.id,
    name: rso.name,
    category: rso.category,
    description: firstSentence(rso.blurb),
    commitment: rso.timeCommitment ?? "unknown",
    beginnerFriendly: yesNo(rso.beginnerFriendly),
    selectivity: rso.selectivity ?? "unknown",
    meets,
    cost: rso.cost.slice(0, 150) || "not listed",
  };
}

/**
 * The clubs closest in meaning to what the student has been asking for, using the same in-browser
 * AI model and database search as the quiz. It's a long list (150) because that small model ranks
 * some good fits low (ACM came 113th for "coding"); Gemini picks the best of them.
 * `onDownloadProgress` reports the model's first download.
 */
export async function findCandidates(
  messages: ChatMessage[],
  onDownloadProgress: (percent: number) => void,
): Promise<ChatCandidate[]> {
  const [vector] = await embedTexts([searchText(messages)], onDownloadProgress);
  const similarities = await fetchQuizSimilarities(vector, vector);
  return similarities
    .toSorted((a, b) => b.hobby - a.hobby)
    .flatMap((row) => {
      const rso = findRso(row.slug);
      return rso ? [toCandidate(rso)] : [];
    })
    .slice(0, MAX_CANDIDATES);
}

/** Sends the conversation and candidate clubs to the server, which asks Gemini. */
export async function askScout(messages: ChatMessage[], candidates: ChatCandidate[]): Promise<ChatReply> {
  const token = (await supabase?.auth.getSession())?.data.session?.access_token;
  if (!token) throw new Error("Please sign in again to chat with Scout.");
  let response: Response;
  try {
    response = await fetch("/api/scout-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ messages: messages.slice(-MAX_MESSAGES), candidates }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    throw new Error(
      (error as Error).name === "TimeoutError"
        ? "Scout took too long to answer. Try again."
        : "Couldn't reach Scout. Check your internet connection and try again.",
    );
  }
  const body = (await response.json().catch(() => null)) as (ChatReply & { error?: string }) | null;
  if (!response.ok || !body) throw new Error(body?.error ?? `Scout couldn't answer (error ${response.status}).`);
  return body;
}
