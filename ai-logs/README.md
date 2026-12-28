# AI session logs

These are the transcripts of the Claude Code sessions in which RSO Finder was built, from October to December 2026. Each `.jsonl` file is one session, in Claude Code's own format: one JSON object per line, holding the messages, Claude's replies, and the tools it ran with their output.

## Cleaned before publication

Before these files were published, every file was searched for the following, and each one found was replaced with a short placeholder in square brackets that says what was removed:

| Removed | Placeholder |
|---|---|
| Access tokens for the course website (reporting and lesson links) | `[CS 124 hook token removed]`, `[CS 124 lesson token removed]` |
| API keys, access tokens and passwords | `[API key removed]`, `[access token removed]` |
| The author's name | `[name]` |
| The author's home folder in file paths | `[home folder]` |
| The author's computer username | `[username]` |
| Email addresses | `[email address removed]` |
| Phone numbers | `[phone number removed]` |
| Street addresses | `[street address removed]` |
| Names of classmates and other students, and their account IDs | `[classmate's name removed]`, `[student's name removed]`, `[NetID removed]` |
| Rows of account data from the app's database | `[account data removed]` |
| Lines from the author's resume | `[resume line removed]` |
| Details about the author's computer (storage, running programs, iCloud) | `[personal computer details removed]` |
| The author's course reflections | `[course reflection removed]` |
| Lesson pages and other text from the course | `[CS 124 lesson text removed]`, `[CS 124 course text removed]` |
| Screenshots | `[screenshot removed]` |

The contents of `.env` files were also checked for. No real key or password from them appears in these logs. Database addresses that remain contain only example passwords, such as `[YOUR-PASSWORD]`.

Nothing else was changed, and every line is still valid JSON.
