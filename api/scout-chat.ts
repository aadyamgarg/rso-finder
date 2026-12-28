// The Scout chat's server side, a Vercel Function at /api/scout-chat. It keeps the Gemini key off
// students' devices: the browser sends the conversation and the clubs closest to it, and this asks
// Gemini to answer and pick up to 3 of those clubs. Only signed-in students can use it.
//
// Needs (in Vercel's environment, and in .env for `npm run dev`): GOOGLE_GENERATIVE_AI_API_KEY, and
// VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to check who's signed in. GEMINI_MODEL is optional.

import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { z } from "zod";
import {
  MAX_CANDIDATES,
  MAX_MESSAGE_LENGTH,
  MAX_MESSAGES,
  MAX_PICKS,
  type ChatCandidate,
  type ChatReply,
  type ChatRequest,
} from "../src/lib/scoutChatTypes.js";

// Flash-Lite answers in about 3 seconds; the full Flash model took over 45 (2026-12-01).
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

const shortText = (max: number) => z.string().trim().max(max);

const requestSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["student", "scout"]), text: shortText(MAX_MESSAGE_LENGTH * 2).min(1) }))
    .min(1)
    .max(MAX_MESSAGES)
    .refine((messages) => messages.at(-1)?.role === "student", "The last message must be the student's.")
    .refine(
      (messages) => messages.every((m) => m.role === "scout" || m.text.length <= MAX_MESSAGE_LENGTH),
      `Messages can be at most ${MAX_MESSAGE_LENGTH} characters.`,
    ),
  candidates: z
    .array(
      z.object({
        id: shortText(120).min(1),
        name: shortText(200),
        category: shortText(100),
        description: shortText(600),
        commitment: shortText(20),
        beginnerFriendly: shortText(20),
        selectivity: shortText(20),
        meets: shortText(200),
        cost: shortText(200),
      }),
    )
    .max(MAX_CANDIDATES),
});

const answerSchema = z.object({
  reply: z.string().describe("Scout's answer to the student: friendly, 1-3 short sentences, no lists."),
  picks: z
    .array(
      z.object({
        id: z.string().describe("The club's id, copied exactly from the list."),
        reason: z.string().describe("One sentence on why it fits what the student asked for."),
      }),
    )
    .describe(`Up to ${MAX_PICKS} clubs from the list that fit best, best first. Empty if none fit or none were asked for.`),
});

/** Checks the request's shape and limits, so nobody can send Gemini an essay or a thousand clubs. */
export function parseChatRequest(body: unknown): { ok: true; request: ChatRequest } | { ok: false; error: string } {
  const result = requestSchema.safeParse(body);
  if (!result.success) return { ok: false, error: result.error.issues[0]?.message ?? "That request isn't valid." };
  return { ok: true, request: result.data };
}

export function systemPrompt(): string {
  return [
    "You are Scout, the friendly squirrel guide in RSO Finder, an app that helps University of Illinois Urbana-Champaign students find registered student organizations (RSOs).",
    "The student tells you what they want. You get a list of clubs that matched their words; recommend only clubs from that list, using their exact ids.",
    "Use only the facts in the list. Never invent meeting times, costs, or other details; if something isn't listed, say so.",
    'Time: "casual" clubs take about 1-2 hours a week and are easy to drop in on, "moderate" about 3-5, "serious" more than that. Respect the time and experience the student asks for: skip clubs that clearly don\'t fit, but a club whose time or experience is "unknown" can still be picked if it fits otherwise; then say in its reason that it isn\'t listed. Never describe a club\'s time differently from its listed time.',
    "If they asked for suggestions, pick 3 clubs when 3 reasonably fit (fewer only if they don't) and keep your reply short, because the app shows each pick as a card with its own reason. If they asked about one club, answer from its facts.",
    "If the question isn't about clubs or campus involvement, say kindly that you can only help with finding clubs, and pick none.",
  ].join("\n");
}

/** The conversation plus the club list, as the prompt Gemini sees. */
export function conversationPrompt({ messages, candidates }: ChatRequest): string {
  const clubs = candidates.map(describeCandidate).join("\n");
  const conversation = messages
    .map((message) => `${message.role === "student" ? "Student" : "Scout"}: ${message.text}`)
    .join("\n");
  return `Clubs that match (id | name | facts):\n${clubs || "(none)"}\n\nConversation so far:\n${conversation}`;
}

function describeCandidate(club: ChatCandidate): string {
  return [
    club.id,
    club.name,
    `${club.category}; time: ${club.commitment}; beginner friendly: ${club.beginnerFriendly}; ` +
      `how hard to join: ${club.selectivity}; meets: ${club.meets}; cost: ${club.cost}; about: ${club.description}`,
  ].join(" | ");
}

/** Keeps only real, distinct clubs from the list, at most 3, so a made-up id never reaches the page. */
export function cleanReply(answer: z.infer<typeof answerSchema>, candidates: ChatCandidate[]): ChatReply {
  const ids = new Set(candidates.map((club) => club.id));
  const seen = new Set<string>();
  const picks = answer.picks
    .filter((pick) => ids.has(pick.id) && !seen.has(pick.id) && seen.add(pick.id))
    .slice(0, MAX_PICKS)
    .map((pick) => ({ id: pick.id, reason: pick.reason.trim() }));
  const reply = answer.reply.trim() || (picks.length ? "Here are some clubs you might like!" : "Sorry, I couldn't come up with an answer.");
  return { reply, picks };
}

/** Asks Supabase who the bearer token belongs to. True only for a signed-in student. */
async function isSignedIn(request: Request): Promise<boolean> {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return false;
  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: key },
    signal: AbortSignal.timeout(10_000),
  });
  return response.ok;
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

export async function POST(request: Request): Promise<Response> {
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return json({ error: "Scout's chat isn't set up yet (no Gemini key on the server)." }, 500);
  }
  if (!(await isSignedIn(request))) return json({ error: "Please sign in again to chat with Scout." }, 401);

  const parsed = parseChatRequest(await request.json().catch(() => null));
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  try {
    const { output } = await generateText({
      model: google(process.env.GEMINI_MODEL || DEFAULT_MODEL),
      system: systemPrompt(),
      prompt: conversationPrompt(parsed.request),
      output: Output.object({ schema: answerSchema }),
      abortSignal: AbortSignal.timeout(25_000),
    });
    const cleaned = cleanReply(output, parsed.request.candidates);
    const dropped = output.picks.map((pick) => pick.id).filter((id) => !cleaned.picks.some((pick) => pick.id === id));
    if (dropped.length) console.warn("Scout dropped picks that weren't in the club list:", dropped.join(", "));
    return json(cleaned);
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    if (status === 429) {
      return json({ error: "Scout has answered a lot of questions today. Try again in a minute." }, 429);
    }
    console.error("Gemini request failed:", status ?? "", (error as Error).message);
    return json({ error: "Scout couldn't reach the AI just now. Try again in a moment." }, 502);
  }
}
