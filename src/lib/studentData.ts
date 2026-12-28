import { SYNCED_KEYS, type AccountStore, type SyncedKey } from "./accountSync";
import type { supabase as Client } from "./supabaseClient";

/**
 * The signed-in student's saved data in the student_data table. Row level security only lets a
 * student read and write their own rows, so the user id here can't reach anyone else's.
 */
export function studentDataStore(client: NonNullable<typeof Client>, userId: string): AccountStore {
  return {
    async load() {
      const { data, error } = await client.from("student_data").select("key, value").in("key", [...SYNCED_KEYS]);
      if (error) throw new Error(error.message);
      return Object.fromEntries((data as { key: SyncedKey; value: unknown }[]).map(({ key, value }) => [key, value]));
    },
    async save(key, value) {
      const { error } = await client
        .from("student_data")
        .upsert({ user_id: userId, key, value: value ?? null }, { onConflict: "user_id,key" });
      if (error) throw new Error(error.message);
    },
  };
}
