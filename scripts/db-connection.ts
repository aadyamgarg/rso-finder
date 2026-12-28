// Connects to the Supabase database named by DATABASE_URL in .env, for the scripts that change it.
// Run them with `node --env-file=.env`, so the database password never appears in the terminal.

import { existsSync, readFileSync } from "node:fs";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl?.startsWith("postgresql://")) {
  console.error("DATABASE_URL in .env is missing or doesn't start with postgresql://. See docs/development.md → Database.");
  process.exit(1);
}

/**
 * Special characters in the password (@ # / ? …) must be percent-encoded. Supabase shows the
 * string with the raw password, so encode it here. A password that is already encoded is left as is.
 */
function withEncodedPassword(url: string): string {
  const rest = url.slice("postgresql://".length);
  const at = rest.lastIndexOf("@");
  const colon = rest.indexOf(":");
  if (at === -1 || colon === -1 || colon > at) return url;
  const password = rest.slice(colon + 1, at);
  let decoded = password;
  try {
    decoded = decodeURIComponent(password);
  } catch {
    // A lone % that isn't an escape: the password is raw, so encode it as it is.
  }
  return `postgresql://${rest.slice(0, colon)}:${encodeURIComponent(decoded)}@${rest.slice(at + 1)}`;
}

export const connectionString = withEncodedPassword(databaseUrl);

/** An open connection to the database. Call `end()` on it when done. */
export async function connectToDatabase(): Promise<pg.Client> {
  // Supabase signs its database certificate with its own authority, which Node doesn't know, so the
  // connection checks it against Supabase's certificate (public, from Project Settings → Database).
  const CA_CERTIFICATE = "supabase/prod-ca-2021.crt";
  if (!existsSync(CA_CERTIFICATE)) {
    console.error(`${CA_CERTIFICATE} is missing. See docs/development.md → Database to download it.`);
    process.exit(1);
  }
  const client = new pg.Client({ connectionString, ssl: { ca: readFileSync(CA_CERTIFICATE, "utf8") } });
  await client.connect();
  return client;
}
