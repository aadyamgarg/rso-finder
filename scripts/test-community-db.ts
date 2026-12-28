// Integration test for reviews, Q&A, reports, and moderation, against the real Supabase database.
//
// Everything runs inside one transaction that is rolled back at the end, so nothing is left behind:
// two throwaway student accounts (and a moderator) are created inside it, and each step runs as one of
// them, or as a signed-out visitor, under the same row level security rules the website gets.
//
// Run with `npm run test:db`. Prints each check and exits with an error if any fails.
// To try a new migration before pushing it, name it: `npm run test:db -- supabase/migrations/<file>.sql`.
// It's applied inside the same transaction, so it's rolled back too.

import { readFileSync } from "node:fs";
import { connectToDatabase } from "./db-connection.ts";

const db = await connectToDatabase();
const results: { check: string; passed: boolean; note: string }[] = [];

function record(check: string, passed: boolean, note = "") {
  results.push({ check, passed, note });
}

/** Acts as a signed-in student (`userId`) or, with null, a signed-out visitor, as the website would. */
async function actAs(userId: string | null) {
  await db.query("reset role");
  const claims = userId ? { sub: userId, role: "authenticated" } : { role: "anon" };
  await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
  await db.query(`set local role ${userId ? "authenticated" : "anon"}`);
}

/** Runs `sql`; returns its rows, or the database's error message if it was refused. */
async function attempt(sql: string, args: unknown[] = []): Promise<{ rows: Record<string, unknown>[]; count: number } | { error: string }> {
  await db.query("savepoint step");
  try {
    const result = await db.query(sql, args);
    await db.query("release savepoint step");
    return { rows: result.rows, count: result.rowCount ?? 0 };
  } catch (error) {
    await db.query("rollback to savepoint step");
    return { error: (error as Error).message };
  }
}

async function allowed(check: string, sql: string, args: unknown[] = []) {
  const result = await attempt(sql, args);
  record(check, !("error" in result), "error" in result ? result.error : "");
  return "error" in result ? [] : result.rows;
}

async function refused(check: string, sql: string, args: unknown[] = []) {
  const result = await attempt(sql, args);
  // Row level security either refuses outright or silently matches no rows; both leave data untouched.
  const ok = "error" in result || result.count === 0;
  record(check, ok, "error" in result ? `refused: ${result.error}` : `${result.count} rows changed`);
}

async function discussion(slug = CLUB): Promise<Discussion> {
  const result = await attempt("select public.club_discussion($1) as d", [slug]);
  if ("error" in result) throw new Error(result.error);
  return result.rows[0].d as Discussion;
}

interface Post { id: string; author: string | null; mine: boolean; reported?: boolean }
interface Discussion {
  agreed_guidelines: boolean;
  reviews: (Post & { rating: number; text: string; helpful: number; voted: boolean })[];
  questions: (Post & { question: string; answers: (Post & { answer: string; helpful: number })[] })[];
}

const CLUB = "acm";

await db.query("begin");
try {
  for (const migration of process.argv.slice(2)) await db.query(readFileSync(migration, "utf8"));

  // ─── Setup: two students and a moderator, who exist only inside this transaction ──────────
  const newStudent = async (email: string, name: string, year: string) => {
    const id = (await db.query(
      `insert into auth.users (id, aud, role, email, raw_user_meta_data)
       values (gen_random_uuid(), 'authenticated', 'authenticated', $1, jsonb_build_object('name', $2::text)) returning id`,
      [email, name],
    )).rows[0].id as string;
    await db.query("insert into public.student_data (user_id, key, value) values ($1, 'profile', $2)",
      [id, JSON.stringify({ name, year })]);
    return id;
  };
  const alex = await newStudent("alex@example.invalid", "Alex Kim", "Sophomore");
  const blair = await newStudent("blair@example.invalid", "Blair Shah", "Junior");
  const mod = await newStudent("mod@example.invalid", "Mo Derator", "Senior");
  await db.query("insert into public.moderators (user_id) values ($1)", [mod]);
  const clubId = (await db.query("select id from public.rsos where slug = $1", [CLUB])).rows[0].id as string;
  const otherClubId = (await db.query("select id from public.rsos where slug <> $1 limit 1", [CLUB])).rows[0].id as string;
  const ids = [alex, blair, mod];

  // ─── Guidelines ───────────────────────────────────────────────────────────────────────────
  await actAs(alex);
  await refused("Posting before agreeing to the guidelines is refused",
    "insert into public.reviews (user_id, rso_id, rating, review_text) values ($1, $2, 5, 'Too early to post')", [alex, clubId]);
  await refused("A student can't agree on someone else's behalf",
    "insert into public.guideline_agreements (user_id) values ($1)", [blair]);
  await allowed("Alex agrees to the guidelines", "insert into public.guideline_agreements (user_id) values ($1)", [alex]);
  await actAs(blair);
  await allowed("Blair agrees to the guidelines", "insert into public.guideline_agreements (user_id) values ($1)", [blair]);

  // ─── Reviews ──────────────────────────────────────────────────────────────────────────────
  await actAs(alex);
  const [alexReview] = await allowed("Alex creates a named review",
    `insert into public.reviews (user_id, rso_id, rating, review_text, show_name, learning_rating, workload)
     values ($1, $2, 4, 'Great workshops and people.', true, 5, 3) returning id`, [alex, clubId]);
  await refused("Alex can't post a second review of the same club",
    "insert into public.reviews (user_id, rso_id, rating, review_text) values ($1, $2, 1, 'Second review attempt')", [alex, clubId]);
  await allowed("Alex edits their review",
    "update public.reviews set rating = 5, review_text = 'Even better after a semester.' where id = $1", [alexReview.id]);
  await refused("Alex can't move their review to another club",
    "update public.reviews set rso_id = $2 where id = $1", [alexReview.id, otherClubId]);
  await refused("Alex can't hand their review to Blair",
    "update public.reviews set user_id = $2 where id = $1", [alexReview.id, blair]);
  await refused("Alex can't backdate their review",
    "update public.reviews set created_at = '2020-01-01' where id = $1", [alexReview.id]);

  await actAs(blair);
  const [blairReview] = await allowed("Blair creates an anonymous review",
    `insert into public.reviews (user_id, rso_id, rating, review_text, show_name)
     values ($1, $2, 2, 'Meetings run long.', false) returning id`, [blair, clubId]);
  await refused("Blair can't edit Alex's review",
    "update public.reviews set rating = 1 where id = $1", [alexReview.id]);
  await refused("Blair can't delete Alex's review", "delete from public.reviews where id = $1", [alexReview.id]);
  await refused("Blair can't post a review as Alex",
    "insert into public.reviews (user_id, rso_id, rating, review_text) values ($1, $2, 1, 'Pretending to be Alex')", [alex, otherClubId]);
  await allowed("Blair marks Alex's review helpful",
    "insert into public.review_helpful_votes (review_id, user_id) values ($1, $2)", [alexReview.id, blair]);
  await refused("Blair can't mark it helpful twice",
    "insert into public.review_helpful_votes (review_id, user_id) values ($1, $2)", [alexReview.id, blair]);
  const blairReads = await allowed("Blair reads the reviews table directly", "select user_id from public.reviews");
  record("…and only sees their own row, not who wrote other reviews",
    blairReads.every((row) => row.user_id === blair), `${blairReads.length} rows`);

  await actAs(alex);
  await refused("Alex can't mark their own review helpful",
    "insert into public.review_helpful_votes (review_id, user_id) values ($1, $2)", [alexReview.id, alex]);

  // What everyone sees: the average, the edit, the vote, and names only where chosen.
  await actAs(blair);
  let seen = await discussion();
  const ours = seen.reviews.filter((review) => review.id === alexReview.id || review.id === blairReview.id);
  const average = ours.reduce((sum, review) => sum + review.rating, 0) / ours.length;
  record("The average of the two reviews is (5 + 2) / 2 = 3.5", average === 3.5, `got ${average}`);
  const alexSeen = seen.reviews.find((review) => review.id === alexReview.id)!;
  record("Blair sees Alex's edit", alexSeen.text === "Even better after a semester." && alexSeen.rating === 5);
  record("Blair sees Alex's name, since Alex chose to show it", alexSeen.author === "Alex · Sophomore", String(alexSeen.author));
  record("The helpful vote is counted and marked as Blair's", alexSeen.helpful === 1 && alexSeen.voted);
  await actAs(alex);
  seen = await discussion();
  const blairSeen = seen.reviews.find((review) => review.id === blairReview.id)!;
  record("Alex sees Blair's review as anonymous", blairSeen.author === null && !blairSeen.mine);
  record("Alex's own review is marked as theirs", seen.reviews.find((review) => review.id === alexReview.id)!.mine);

  // Cross-device: a second sign-in of the same account reads the same rows from the database.
  await actAs(alex);
  const secondDevice = await discussion();
  const onSecondDevice = secondDevice.reviews.find((review) => review.id === alexReview.id);
  record("Alex's review, edit, and vote count show on a second sign-in",
    onSecondDevice?.mine === true && onSecondDevice.rating === 5 && onSecondDevice.helpful === 1);

  // ─── Q&A ──────────────────────────────────────────────────────────────────────────────────
  await actAs(alex);
  const [alexQuestion] = await allowed("Alex asks a question with their name",
    "insert into public.questions (user_id, rso_id, question, show_name) values ($1, $2, 'Do I need experience?', true) returning id",
    [alex, clubId]);
  await allowed("Alex edits their question",
    "update public.questions set question = 'Do I need coding experience?' where id = $1", [alexQuestion.id]);
  await refused("Alex can't move their question to another club",
    "update public.questions set rso_id = $2 where id = $1", [alexQuestion.id, otherClubId]);

  await actAs(blair);
  const [blairQuestion] = await allowed("Blair asks an anonymous question",
    "insert into public.questions (user_id, rso_id, question) values ($1, $2, 'How big are meetings?') returning id", [blair, clubId]);
  const [blairAnswer] = await allowed("Blair answers Alex's question anonymously",
    "insert into public.question_answers (user_id, question_id, answer) values ($1, $2, 'Nope, beginners welcome.') returning id",
    [blair, alexQuestion.id]);
  await allowed("Blair edits their answer",
    "update public.question_answers set answer = 'Nope! Beginners are welcome.' where id = $1", [blairAnswer.id]);
  await refused("Blair can't edit Alex's question",
    "update public.questions set question = 'Changed by Blair' where id = $1", [alexQuestion.id]);
  await refused("Blair can't delete Alex's question", "delete from public.questions where id = $1", [alexQuestion.id]);
  await refused("Blair can't move their answer to another question",
    "update public.question_answers set question_id = $2 where id = $1", [blairAnswer.id, blairQuestion.id]);

  await actAs(alex);
  const [alexAnswer] = await allowed("Alex answers Blair's question with their name",
    "insert into public.question_answers (user_id, question_id, answer, show_name) values ($1, $2, 'About 40 people.', true) returning id",
    [alex, blairQuestion.id]);
  await refused("Alex can't edit Blair's answer",
    "update public.question_answers set answer = 'Changed by Alex' where id = $1", [blairAnswer.id]);
  await allowed("Alex marks Blair's answer helpful",
    "insert into public.answer_helpful_votes (answer_id, user_id) values ($1, $2)", [blairAnswer.id, alex]);
  await refused("Alex can't mark it helpful twice",
    "insert into public.answer_helpful_votes (answer_id, user_id) values ($1, $2)", [blairAnswer.id, alex]);
  await refused("Alex can't mark their own answer helpful",
    "insert into public.answer_helpful_votes (answer_id, user_id) values ($1, $2)", [alexAnswer.id, alex]);

  await actAs(alex);
  seen = await discussion();
  const thread = seen.questions.find((question) => question.id === alexQuestion.id)!;
  record("Alex sees their edited question", thread.question === "Do I need coding experience?" && thread.mine);
  record("Blair's answer shows as anonymous, edited, with Alex's vote",
    thread.answers[0]?.author === null && thread.answers[0].answer === "Nope! Beginners are welcome." && thread.answers[0].helpful === 1);
  const blairQ = seen.questions.find((question) => question.id === blairQuestion.id)!;
  record("Blair's question shows as anonymous to Alex", blairQ.author === null && !blairQ.mine);
  record("Alex's named answer shows their name", blairQ.answers[0]?.author === "Alex · Sophomore");

  // ─── Anonymity ────────────────────────────────────────────────────────────────────────────
  for (const [who, id] of [["Alex", alex], ["Blair", blair]] as const) {
    await actAs(id);
    const everything = JSON.stringify(await discussion());
    record(`What ${who} receives contains no account ids or emails`,
      ids.every((each) => !everything.includes(each)) && !everything.includes("@example.invalid"));
  }

  // ─── Reports and moderation ───────────────────────────────────────────────────────────────
  await actAs(alex);
  await refused("Alex can't report their own review", "select public.report_post('review', $1, 'spam', '')", [alexReview.id]);
  await allowed("Alex reports Blair's answer", "select public.report_post('answer', $1, 'spam', 'Looks like an ad')", [blairAnswer.id]);
  await refused("Alex can't report the same answer twice", "select public.report_post('answer', $1, 'abusive', '')", [blairAnswer.id]);
  await refused("Reports need a real reason", "select public.report_post('question', $1, 'boring', '')", [blairQuestion.id]);
  await refused("Students can't read reports", "select * from public.reports");
  await refused("Students can't open the moderation queue", "select public.moderation_queue()");
  await refused("Students can't hide posts", "select public.moderate_post('answer', $1, 'hide')", [blairAnswer.id]);
  await refused("Students can't hide their own post directly",
    "update public.questions set hidden_at = now() where id = $1", [alexQuestion.id]);
  await refused("Students can't make themselves moderators", "insert into public.moderators (user_id) values ($1)", [alex]);

  await actAs(mod);
  const queue = (await allowed("The moderator opens the queue", "select public.moderation_queue() as q"))[0]?.q as
    { id: string; author: string | null; reports: unknown[] }[];
  const reported = queue?.find((item) => item.id === blairAnswer.id);
  record("The reported answer is in the queue with its reason, still anonymous",
    reported?.author === null && reported.reports.length === 1);
  record("The queue contains no account ids or emails",
    ids.every((each) => !JSON.stringify(queue).includes(each)) && !JSON.stringify(queue).includes("@example.invalid"));
  await allowed("The moderator hides the answer", "select public.moderate_post('answer', $1, 'hide')", [blairAnswer.id]);
  await actAs(blair);
  seen = await discussion();
  record("The hidden answer disappears, even for its writer",
    !seen.questions.flatMap((question) => question.answers).some((answer) => answer.id === blairAnswer.id));

  // ─── Deleting ─────────────────────────────────────────────────────────────────────────────
  await actAs(alex);
  await allowed("Alex deletes their review", "delete from public.reviews where id = $1", [alexReview.id]);
  await allowed("Alex deletes their question", "delete from public.questions where id = $1", [alexQuestion.id]);
  seen = await discussion();
  record("Both are gone, along with the question's answers",
    !seen.reviews.some((review) => review.id === alexReview.id) && !seen.questions.some((question) => question.id === alexQuestion.id));

  // ─── Deleting an account ──────────────────────────────────────────────────────────────────
  // Casey posts a review and a question, Blair answers the question, and Alex reports both Casey's
  // review and Blair's answer. Deleting Casey's account removes all of it, and nothing of anyone else's.
  await db.query("reset role");  // Accounts are made as the database owner, not as a student.
  const casey = await newStudent("casey@example.invalid", "Casey Lee", "Freshman");
  await actAs(casey);
  await allowed("Casey agrees to the guidelines", "insert into public.guideline_agreements (user_id) values ($1)", [casey]);
  const [caseyReview] = await allowed("Casey reviews the club",
    "insert into public.reviews (user_id, rso_id, rating, review_text) values ($1, $2, 3, 'Okay so far.') returning id",
    [casey, clubId]);
  const [caseyQuestion] = await allowed("Casey asks a question",
    "insert into public.questions (user_id, rso_id, question) values ($1, $2, 'When are meetings?') returning id",
    [casey, clubId]);
  await actAs(blair);
  const [answerToCasey] = await allowed("Blair answers Casey's question",
    "insert into public.question_answers (user_id, question_id, answer) values ($1, $2, 'Tuesdays at 7.') returning id",
    [blair, caseyQuestion.id]);
  await actAs(alex);
  await allowed("Alex reports Casey's review", "select public.report_post('review', $1, 'spam', '')", [caseyReview.id]);
  await allowed("Alex reports the answer to Casey's question",
    "select public.report_post('answer', $1, 'spam', '')", [answerToCasey.id]);
  await actAs(null);
  await refused("Signed out: can't delete an account", "select public.delete_my_account()");
  await actAs(casey);
  await allowed("Casey deletes their account", "select public.delete_my_account()");
  await db.query("reset role");
  const left = (await db.query(
    `select (select count(*) from auth.users where id = $1)::int as account,
            (select count(*) from public.student_data where user_id = $1)::int as saved,
            (select count(*) from public.reviews where user_id = $1)::int as reviews,
            (select count(*) from public.questions where user_id = $1)::int as questions,
            (select count(*) from public.question_answers where id = $2)::int as answers_on_their_question,
            (select count(*) from public.reports where target_id in ($3, $2))::int as reports`,
    [casey, answerToCasey.id, caseyReview.id],
  )).rows[0];
  record("Casey's account, saved data, posts, the answers under their question, and reports about them are gone",
    Object.values(left).every((count) => count === 0), JSON.stringify(left));
  const others = (await db.query("select count(*)::int as count from auth.users where id = any($1)", [ids])).rows[0].count;
  record("Everyone else's account is untouched", others === ids.length, `${others} of ${ids.length}`);

  // ─── Signed-out visitors ──────────────────────────────────────────────────────────────────
  await actAs(null);
  await refused("Signed out: can't post a review",
    "insert into public.reviews (user_id, rso_id, rating, review_text) values ($1, $2, 5, 'Anonymous visitor')", [alex, clubId]);
  await refused("Signed out: can't ask a question",
    "insert into public.questions (user_id, rso_id, question) values ($1, $2, 'Visitor question')", [alex, clubId]);
  await refused("Signed out: can't read reviews", "select * from public.reviews");
  await refused("Signed out: can't load a club's discussion", "select public.club_discussion($1)", [CLUB]);
  await refused("Signed out: can't report", "select public.report_post('question', $1, 'spam', '')", [blairQuestion.id]);

  // ─── Every table has row level security ───────────────────────────────────────────────────
  await db.query("reset role");
  const unprotected = (await db.query(
    "select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity",
  )).rows.map((row) => row.relname);
  record("Every table has row level security turned on", unprotected.length === 0, unprotected.join(", "));
} finally {
  await db.query("rollback");
  await db.end();
}

for (const { check, passed, note } of results) {
  console.log(`${passed ? "✓" : "✗"} ${check}${!passed && note ? `  (${note})` : ""}`);
}
const failed = results.filter(({ passed }) => !passed).length;
console.log(`\n${results.length - failed} passed, ${failed} failed. Everything was rolled back.`);
process.exit(failed > 0 ? 1 : 0);
