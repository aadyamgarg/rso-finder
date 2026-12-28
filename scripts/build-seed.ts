// Builds supabase/seed.sql from the OneIllinois club list (data/clubs.json) and the app's own
// hand-checked clubs (src/data/rsos.ts), leaving out graduate-only clubs. Instagram and LinkedIn come
// from data/social-links-checked.json (found by web search and checked by hand) and
// data/social-links.json (see collect-social-links.ts), and logos from data/club-logos-checked.json
// (found by hand, saved in public/club-logos/) and data/club-logos.json (see collect-logos.ts), fuller
// descriptions for clubs with very short ones from data/club-summaries.json, fun facts from
// data/club-fun-facts.json, and time commitment and beginner-friendliness from data/club-traits.json; a
// hand-checked club's own values win. Run with `npm run db:seed:build` after any of them changes.
//
// The seed only adds or updates rows, so running it again is safe.

import { readFileSync, writeFileSync } from "node:fs";
import { RSOS, type Commitment, type Rso } from "../src/data/rsos.ts";
import { isGraduateOnly } from "../src/lib/graduateClubs.ts";

interface OneIllinoisClub {
  id: number;
  name: string;
  pageUrl: string;
  categories: string[];
  mission: string | null;
  membershipClosed: boolean;
}

/** Where each app club is listed on OneIllinois, when its name there is different. */
const ONEILLINOIS_NAMES: Record<string, string> = {
  circlek: "Circle K International-UIUC Chapter",
  quiz: "Academic Buzzer Team: A Quiz Bowl Organization",
  acm: "Association for Computing Machinery",
};

/** Sample weekly meetings are generated for this many weeks, starting on this Monday. */
const SAMPLE_WEEKS = 4;
const SAMPLE_START = new Date(Date.UTC(2026, 10, 2)); // November 2, 2026
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

interface SeedRso {
  slug: string;
  oneillinoisId: number | null;
  name: string;
  description: string;
  category: string;
  tags: string[];
  website: string | null;
  recruitmentStatus: "closed" | "unknown";
  details: Rso | null;
}

function sql(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return `'${value.replaceAll("'", "''")}'`;
}

const MAX_SLUG_LENGTH = 60;

/**
 * "4 Paws for Ability at the University of Illinois Urbana-Champaign" → "4-paws-for-ability-at-uiuc".
 * Every spelling of the university's name becomes "uiuc", and long names are cut at a whole word.
 */
function slugify(name: string): string {
  const words = name
    .replace(/(the\s+)?University\s+of\s+Illinois(,?\s*(at\s+)?(Urbana[\s/-]*)?Champaign)?/gi, "UIUC")
    .replace(/Urbana[\s/-]*Champaign/gi, "UIUC")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/['’]/g, "") // "Men's" → "mens", not "men-s"
    .split(/[^a-z0-9]+/)
    .filter((word, i, all) => word && !(word === "uiuc" && all.indexOf("uiuc") < i));
  let slug = "";
  for (const word of words) {
    if (slug && slug.length + 1 + word.length > MAX_SLUG_LENGTH) break;
    slug = slug ? `${slug}-${word}` : word.slice(0, MAX_SLUG_LENGTH);
  }
  return slug;
}

/** "~ Affiliation: Grainger College of Engineering" → "Affiliation: Grainger College of Engineering". */
function cleanCategory(category: string): string {
  return category.replace(/^~\s*/, "").trim();
}

function normalizedName(name: string): string {
  return name.replace(/\s*\(.*?\)\s*/g, " ").trim().toLowerCase();
}

/** "6:30 PM" → "18:30". */
function to24Hour(time: string): string {
  const [, hours, minutes, period] = time.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)!;
  const hour = (Number(hours) % 12) + (period.toUpperCase() === "PM" ? 12 : 0);
  return `${String(hour).padStart(2, "0")}:${minutes}`;
}

function meetingTimes(rso: Rso): { start: string; end: string } {
  const [start, end] = rso.meetingTime.split("–");
  return { start: to24Hour(start), end: to24Hour(end) };
}

function buildClubs(): SeedRso[] {
  const { clubs } = JSON.parse(readFileSync("data/clubs.json", "utf8")) as { clubs: OneIllinoisClub[] };
  const byName = new Map(clubs.map((club) => [normalizedName(club.name), club]));
  const usedSlugs = new Set<string>();
  const uniqueSlug = (base: string) => {
    let slug = base || "club";
    for (let n = 2; usedSlugs.has(slug); n++) slug = `${base}-${n}`;
    usedSlugs.add(slug);
    return slug;
  };

  // App clubs claim their slugs first, so "acm" and "wcs" keep the ids the app already uses.
  const appClubFor = new Map<number, Rso>();
  const unlisted: Rso[] = [];
  for (const rso of RSOS) {
    usedSlugs.add(rso.id);
    const listed = byName.get(normalizedName(ONEILLINOIS_NAMES[rso.id] ?? rso.name));
    if (listed) appClubFor.set(listed.id, rso);
    else unlisted.push(rso);
  }

  const seeded: SeedRso[] = clubs.map((club) => {
    const details = appClubFor.get(club.id) ?? null;
    const tags = [...new Set(club.categories.map(cleanCategory))];
    return {
      slug: details ? details.id : uniqueSlug(slugify(club.name)),
      oneillinoisId: club.id,
      name: details?.name ?? club.name.trim(),
      description: club.mission?.trim() || details?.blurb || "",
      category: tags.find((tag) => !tag.startsWith("Affiliation:")) ?? "Other",
      tags,
      website: details?.links.website ?? club.pageUrl,
      recruitmentStatus: club.membershipClosed ? "closed" : "unknown",
      details,
    };
  });

  for (const rso of unlisted) {
    seeded.push({
      slug: rso.id,
      oneillinoisId: null,
      name: rso.name,
      description: rso.blurb,
      category: rso.category,
      tags: [rso.category],
      website: rso.links.website,
      recruitmentStatus: "unknown",
      details: rso,
    });
  }
  return seeded;
}

/** Accounts each club listed on OneIllinois, by OneIllinois id. */
const socialLinks = (
  JSON.parse(readFileSync("data/social-links.json", "utf8")) as {
    links: Record<string, { instagram?: string; linkedin?: string }>;
  }
).links;

/** Accounts found by searching the web and checked by hand, by OneIllinois id; these win over socialLinks. */
const checkedLinks = (
  JSON.parse(readFileSync("data/social-links-checked.json", "utf8")) as {
    links: Record<string, { instagram?: string; linkedin?: string }>;
  }
).links;

/** Time commitment and beginner-friendliness estimated from each description, by OneIllinois id. */
const clubTraits = (
  JSON.parse(readFileSync("data/club-traits.json", "utf8")) as {
    traits: Record<string, { time: Commitment; beginner: boolean }>;
  }
).traits;

/** Fuller descriptions for clubs whose own text is too short, with their sources, by OneIllinois id. */
const clubSummaries = (
  JSON.parse(readFileSync("data/club-summaries.json", "utf8")) as {
    summaries: Record<string, { summary: string; sources: string[] }>;
  }
).summaries;

/** Sourced fun facts for big clubs that aren't hand-checked, by OneIllinois id. */
const clubFunFacts = (
  JSON.parse(readFileSync("data/club-fun-facts.json", "utf8")) as {
    facts: Record<string, { fact: string; source: string }>;
  }
).facts;

type LogoFile = { logos: Record<string, { url: string }> };
/** Logos from the OneIllinois directory or club websites, by OneIllinois id. Hand-checked ones win. */
const clubLogos = {
  ...(JSON.parse(readFileSync("data/club-logos.json", "utf8")) as LogoFile).logos,
  ...(JSON.parse(readFileSync("data/club-logos-checked.json", "utf8")) as LogoFile).logos,
};

function rsoRow(club: SeedRso): string {
  const d = club.details;
  const listed =
    club.oneillinoisId === null
      ? undefined
      : { ...socialLinks[club.oneillinoisId], ...checkedLinks[club.oneillinoisId] };
  const times = d ? meetingTimes(d) : null;
  const traits = club.oneillinoisId === null ? undefined : clubTraits[club.oneillinoisId];
  const summary = club.oneillinoisId === null ? undefined : clubSummaries[club.oneillinoisId];
  const funFact = club.oneillinoisId === null ? undefined : clubFunFacts[club.oneillinoisId];
  return `(${[
    sql(club.slug),
    sql(club.oneillinoisId),
    sql(club.name),
    sql(club.description),
    sql(club.category),
    sql(club.website),
    sql(d ? d.links.instagram : listed?.instagram),
    sql(d ? d.links.linkedin : listed?.linkedin),
    sql(d?.logoUrl ?? (club.oneillinoisId === null ? undefined : clubLogos[club.oneillinoisId]?.url)),
    sql(d?.meetingDay),
    times ? `${sql(times.start)}::time` : "null",
    times ? `${sql(times.end)}::time` : "null",
    sql(d?.location),
    sql(d?.building),
    sql(club.recruitmentStatus),
    sql(d?.selectivity),
    sql(d?.hasInterview),
    sql(d ? d.timeCommitment : traits?.time),
    sql(d ? d.beginnerFriendly : traits?.beginner),
    sql(d?.joinProcess),
    sql(d?.cost),
    sql(d ? d.funFact : funFact?.fact),
    sql(d ? d.funFactSource : funFact?.source),
    sql(summary?.summary),
    summary ? `array[${summary.sources.map(sql).join(", ")}]::text[]` : "null",
  ].join(", ")})`;
}

const RSO_COLUMNS = [
  "slug", "oneillinois_id", "name", "description", "category", "website", "instagram", "linkedin",
  "logo_url", "meeting_day", "meeting_start", "meeting_end", "meeting_location", "meeting_building",
  "recruitment_status", "selectivity", "has_interview", "time_commitment", "beginner_friendly", "membership_requirements", "membership_fees",
  "fun_fact", "fun_fact_source", "summary", "summary_sources",
];

function sampleMeetings(clubs: SeedRso[]): string[] {
  return clubs.flatMap((club) => {
    const d = club.details;
    if (!d) return [];
    const { start, end } = meetingTimes(d);
    const dayOffset = WEEKDAYS.indexOf(d.meetingDay);
    return Array.from({ length: SAMPLE_WEEKS }, (_, week) => {
      const date = new Date(SAMPLE_START);
      date.setUTCDate(date.getUTCDate() + dayOffset + week * 7);
      const day = date.toISOString().slice(0, 10);
      // Times are Champaign local time, so they're stored with the America/Chicago zone.
      return `(${sql(club.slug)}, 'General meeting', ${sql(`Weekly general meeting (sample event from the club's usual meeting time).`)}, ` +
        `(${sql(`${day} ${start}`)}::timestamp at time zone 'America/Chicago'), ` +
        `(${sql(`${day} ${end}`)}::timestamp at time zone 'America/Chicago'), ${sql(d.location)}, 'general_meeting')`;
    });
  });
}

function chunks<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}

// Clubs only graduate, law, medical, or vet school students can join are left out (the owner's choice,
// 2026-11-15). Filtered after building, so every other club keeps the slug it already has.
const clubs = buildClubs().filter((club) => !isGraduateOnly(club.name, club.description));
const tagNames = [...new Set(clubs.flatMap((club) => club.tags))].sort();
const updates = RSO_COLUMNS.filter((column) => column !== "slug")
  .map((column) => `${column} = excluded.${column}`)
  .join(",\n  ");

const statements = [
  `-- Generated by scripts/build-seed.ts from data/clubs.json (OneIllinois) and src/data/rsos.ts.`,
  `-- Do not edit by hand: change those files and run \`npm run db:seed:build\` instead.`,
  `-- ${clubs.length} clubs, ${tagNames.length} tags.`,
  ``,
  `insert into public.tags (name) values\n${tagNames.map((name) => `(${sql(name)})`).join(",\n")}\non conflict (name) do nothing;`,
  // OneIllinois clubs are matched by their OneIllinois id, so a club whose slug changes is updated
  // rather than added again. Clubs that aren't on OneIllinois are matched by slug.
  ...chunks(clubs.filter((club) => club.oneillinoisId !== null), 200).map(
    (batch) =>
      `insert into public.rsos (${RSO_COLUMNS.join(", ")}) values\n${batch.map(rsoRow).join(",\n")}\n` +
      `on conflict (oneillinois_id) do update set\n  slug = excluded.slug,\n  ${updates};`,
  ),
  `insert into public.rsos (${RSO_COLUMNS.join(", ")}) values\n` +
    `${clubs.filter((club) => club.oneillinoisId === null).map(rsoRow).join(",\n")}\n` +
    `on conflict (slug) do update set\n  ${updates};`,
  ...chunks(clubs, 300).map(
    (batch) =>
      `insert into public.rso_tags (rso_id, tag_id)\nselect r.id, t.id from (values\n` +
      batch.flatMap((club) => club.tags.map((tag) => `(${sql(club.slug)}, ${sql(tag)})`)).join(",\n") +
      `\n) as pairs (slug, tag)\njoin public.rsos r on r.slug = pairs.slug\njoin public.tags t on t.name = pairs.tag\non conflict do nothing;`,
  ),
  `insert into public.events (rso_id, name, description, starts_at, ends_at, location, event_type)\n` +
    `select r.id, e.name, e.description, e.starts_at, e.ends_at, e.location, e.event_type from (values\n` +
    `${sampleMeetings(clubs).join(",\n")}\n) as e (slug, name, description, starts_at, ends_at, location, event_type)\n` +
    `join public.rsos r on r.slug = e.slug\n` +
    `where not exists (select 1 from public.events x where x.rso_id = r.id and x.starts_at = e.starts_at and x.name = e.name);`,
];

writeFileSync("supabase/seed.sql", `${statements.join("\n\n")}\n`);
const unlisted = clubs.filter((club) => club.details && club.oneillinoisId === null).map((club) => club.slug);
console.log(`Wrote supabase/seed.sql: ${clubs.length} clubs, ${tagNames.length} tags.`);
console.log(`App clubs not found on OneIllinois (added on their own): ${unlisted.join(", ") || "none"}`);
