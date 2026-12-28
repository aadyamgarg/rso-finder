// Applies any new migrations in supabase/migrations to the Supabase database in .env, then runs the
// seed. Run with `npm run db:push`. The connection string comes from .env, so the database password
// never appears in the terminal.
//
// The seed runs on every push, not only the first: the Supabase CLI skips a seed it has seen before,
// even after it changes. Running it again is safe, because it only adds or updates rows.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { connectionString, connectToDatabase } from "./db-connection.ts";

const migrate = spawnSync("npx", ["supabase", "db", "push", "--db-url", connectionString, "--yes"], { stdio: "inherit" });
if (migrate.status !== 0) process.exit(migrate.status ?? 1);

console.log("Running supabase/seed.sql…");
const client = await connectToDatabase();
try {
  await client.query("begin");
  await client.query(readFileSync("supabase/seed.sql", "utf8"));
  await client.query("commit");
  console.log("Seed finished.");
} catch (error) {
  await client.query("rollback");
  console.error("Seed failed, so nothing in it was saved:", (error as Error).message);
  process.exitCode = 1;
} finally {
  await client.end();
}
