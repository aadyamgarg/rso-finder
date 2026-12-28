import type { SupabaseClient } from "@supabase/supabase-js";
import type { PostKind, ReportReason } from "./clubDiscussion";

/** A reported or hidden post, as moderators see it: never who wrote or reported it. */
export interface ModerationItem {
  kind: PostKind;
  id: string;
  club: string;
  text: string;
  /** For an answer, the question it answers. */
  context: string | null;
  /** "Jordan · Sophomore" when posted with a name, or null for "Anonymous student". */
  author: string | null;
  createdAt: string;
  hidden: boolean;
  /** Open reports only; empty once dismissed or acted on. */
  reports: { reason: ReportReason; details: string; createdAt: string }[];
}

export type ModerationAction = "hide" | "dismiss" | "restore";

export interface ModerationApi {
  isModerator(): Promise<boolean>;
  queue(): Promise<ModerationItem[]>;
  moderate(kind: PostKind, postId: string, action: ModerationAction): Promise<void>;
}

interface ItemRow {
  type: PostKind;
  id: string;
  club: string;
  text: string;
  context: string | null;
  author: string | null;
  created_at: string;
  hidden: boolean;
  reports: { reason: ReportReason; details: string; created_at: string }[];
}

export function supabaseModerationApi(client: SupabaseClient): ModerationApi {
  return {
    async isModerator() {
      const { data, error } = await client.rpc("is_moderator");
      return !error && data === true;
    },
    async queue() {
      const { data, error } = await client.rpc("moderation_queue");
      if (error) throw new Error(error.message);
      return (data as ItemRow[]).map((row) => ({
        kind: row.type,
        id: row.id,
        club: row.club,
        text: row.text,
        context: row.context,
        author: row.author,
        createdAt: row.created_at,
        hidden: row.hidden,
        reports: row.reports.map(({ reason, details, created_at }) => ({ reason, details, createdAt: created_at })),
      }));
    },
    async moderate(kind, postId, action) {
      const { error } = await client.rpc("moderate_post", { kind, post_id: postId, action });
      if (error) throw new Error(error.message);
    },
  };
}
