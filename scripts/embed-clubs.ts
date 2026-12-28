// Gives every club in the database an AI "meaning fingerprint" (embedding) and a quiz slot
// (career, project, or social). Run with `npm run db:embed` after clubs are added or their
// descriptions change; it takes about a minute. The quiz compares a student's major and hobbies
// with these fingerprints, using the same model in the browser (src/lib/textModel.ts).

import { pipeline } from "@huggingface/transformers";
import { clubText } from "../src/lib/resumeMatch.ts";
import { MODEL_ID } from "../src/lib/textModel.ts";
import { CLUB_KINDS, classifyClub, KIND_EXAMPLES, type ClubKind } from "../src/lib/clubKinds.ts";
import { connectToDatabase } from "./db-connection.ts";

/** Texts sent to the model at once; larger batches don't run faster and use more memory. */
const BATCH_SIZE = 64;

const model = await pipeline("feature-extraction", MODEL_ID, { dtype: "q8" });

async function embed(texts: string[]): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    const output = await model(texts.slice(start, start + BATCH_SIZE), { pooling: "mean", normalize: true });
    vectors.push(...(output.tolist() as number[][]));
  }
  return vectors;
}

const client = await connectToDatabase();
try {
  const { rows: clubs } = await client.query<{ slug: string; name: string; description: string; categories: string[] }>(`
    select r.slug, r.name, coalesce(r.summary, r.description) as description, coalesce(array_agg(t.name::text) filter (where t.name is not null), '{}') as categories
    from public.rsos r
    left join public.rso_tags rt on rt.rso_id = r.id
    left join public.tags t on t.id = rt.tag_id
    group by r.id
    order by r.slug`);
  console.log(`Embedding ${clubs.length} clubs…`);

  const clubVectors = await embed(clubs.map((club) => clubText({ name: club.name, blurb: club.description })));
  const exampleVectors = Object.fromEntries(
    await Promise.all(CLUB_KINDS.map(async (kind) => [kind, await embed(KIND_EXAMPLES[kind])])),
  ) as Record<ClubKind, number[][]>;

  const counts: Record<ClubKind, number> = { career: 0, project: 0, social: 0 };
  await client.query("begin");
  for (const [i, club] of clubs.entries()) {
    const kind = classifyClub(clubVectors[i], exampleVectors, club.categories);
    counts[kind]++;
    await client.query("update public.rsos set embedding = $1::extensions.vector, club_kind = $2 where slug = $3", [
      `[${clubVectors[i].join(",")}]`,
      kind,
      club.slug,
    ]);
  }
  await client.query("commit");
  console.log(`Done: ${counts.career} career, ${counts.project} project, ${counts.social} social.`);
} catch (error) {
  await client.query("rollback");
  console.error("Embedding failed, so nothing was saved:", (error as Error).message);
  process.exitCode = 1;
} finally {
  await client.end();
}
