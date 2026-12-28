// What the Scout chat bubble (src/components/ScoutChat.tsx) and the server function that asks
// Gemini (api/scout-chat.ts) send each other. Kept free of browser and Node code so both can use it.

/** One message in the conversation. Scout's own messages are sent back as context for follow-ups. */
export interface ChatMessage {
  role: "student" | "scout";
  text: string;
}

/** A club Scout may suggest: the closest matches to the conversation, found in the browser. */
export interface ChatCandidate {
  id: string;
  name: string;
  category: string;
  description: string;
  /** "casual", "moderate", "serious", or "unknown". */
  commitment: string;
  /** "yes", "no", or "unknown". */
  beginnerFriendly: string;
  /** "open", "moderate", "selective", or "unknown". */
  selectivity: string;
  /** e.g. "Wednesdays 6:30 PM at Siebel Center", or "not listed". */
  meets: string;
  cost: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  candidates: ChatCandidate[];
}

export interface ChatPick {
  id: string;
  /** One sentence on why this club fits what the student asked for. */
  reason: string;
}

export interface ChatReply {
  reply: string;
  picks: ChatPick[];
}

export const MAX_MESSAGES = 12;
export const MAX_MESSAGE_LENGTH = 600;
export const MAX_CANDIDATES = 150;
export const MAX_PICKS = 3;
