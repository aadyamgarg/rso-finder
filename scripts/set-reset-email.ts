// Saves Supabase's "Reset Password" email template, which the dashboard wouldn't save, and reads the
// settings back to confirm. Run with `npm run auth:reset-email`.
//
// The emailed link opens the site with a one-time code, which is only used when the student presses
// Continue (see ResetLinkPage). Supabase's default link signs in the moment it's opened, so Illinois's
// email scanner used it up within seconds and students saw "This link has expired".
//
// Needs in .env: VITE_SUPABASE_URL (already there) and SUPABASE_ACCESS_TOKEN, a personal access token
// from https://supabase.com/dashboard/account/tokens. The token is only read here, never printed.

const SUBJECT = "Reset your RSO Finder password";
const TEMPLATE = [
  "<h2>Reset your RSO Finder password</h2>",
  "<p>Click the link below, then press Continue to pick a new password.</p>",
  '<p><a href="{{ .RedirectTo }}/?token_hash={{ .TokenHash }}&type=recovery">Reset my password</a></p>',
  "<p>If you didn't ask for this, you can ignore this email.</p>",
].join("");

const token = process.env.SUPABASE_ACCESS_TOKEN?.trim();
const projectRef = process.env.VITE_SUPABASE_URL?.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1];
if (!token) {
  console.error("SUPABASE_ACCESS_TOKEN is missing from .env. Create one at https://supabase.com/dashboard/account/tokens.");
  process.exit(1);
}
if (!projectRef) {
  console.error("VITE_SUPABASE_URL in .env doesn't look like https://<project>.supabase.co.");
  process.exit(1);
}

const url = `https://api.supabase.com/v1/projects/${projectRef}/config/auth`;
const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

const saved = await fetch(url, {
  method: "PATCH",
  headers,
  body: JSON.stringify({ mailer_subjects_recovery: SUBJECT, mailer_templates_recovery_content: TEMPLATE }),
});
if (!saved.ok) {
  console.error(`Supabase refused the change (${saved.status}): ${(await saved.text()).slice(0, 300)}`);
  process.exit(1);
}

const settings = (await (await fetch(url, { headers })).json()) as Record<string, unknown>;
const templateSaved = settings.mailer_templates_recovery_content === TEMPLATE;
console.log(`Reset email template saved: ${templateSaved ? "yes" : "NO"}`);
console.log(`Subject: ${String(settings.mailer_subjects_recovery)}`);
console.log(`Site URL: ${String(settings.site_url)}`);
console.log(`Allowed redirect addresses: ${String(settings.uri_allow_list || "(none)")}`);
console.log(`Sending through custom SMTP (Gmail): ${settings.smtp_host ? `yes (${String(settings.smtp_host)})` : "no"}`);
process.exit(templateSaved ? 0 : 1);
