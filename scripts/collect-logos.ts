// Collects each club's logo into data/club-logos.json, which build-seed.ts reads.
// Run with `npm run collect:logos`, then `npm run db:seed:build` and `npm run db:push`.
//
// 1. OneIllinois's club directory shows every club's uploaded logo next to its id, so logos match
//    clubs exactly. Clubs that never uploaded one get OneIllinois's placeholder, which is skipped.
// 2. For clubs without one that link to their own website, the site's logo is used: an image whose
//    name, alt text, or class says "logo", or else the site's app icon. Photos and banners (the
//    site's preview image) are not used, since they often aren't logos.

import { readFileSync, writeFileSync } from "node:fs";
import { logoCandidates, logosFromDirectory, TEMPLATE_ICON } from "../src/lib/clubLogos.ts";

const DIRECTORY = "https://one.illinois.edu/club_signup?view=all&";
const OUTPUT = "data/club-logos.json";
const TIMEOUT_MS = 30_000;
/** Images smaller than this are usually spacer pixels or broken. */
const MIN_IMAGE_BYTES = 1_000;

interface OneIllinoisClub {
  id: number;
  name: string;
  pageUrl: string;
}

export interface ClubLogo {
  url: string;
  source: "oneillinois" | "website";
}

async function fetchText(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "RSO-Finder student project (club directory)" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return response.ok ? await response.text() : null;
  } catch {
    return null;
  }
}

/** True when the address really is an image of a useful size. */
async function isImage(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "RSO-Finder student project (club directory)" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) return false;
    return (await response.arrayBuffer()).byteLength >= MIN_IMAGE_BYTES;
  } catch {
    return false;
  }
}

async function logoFromWebsite(pageUrl: string): Promise<string | null> {
  const html = await fetchText(pageUrl);
  if (!html) return null;
  for (const candidate of logoCandidates(html, pageUrl).slice(0, 4)) {
    if (candidate.startsWith("https://") && !TEMPLATE_ICON.test(candidate) && (await isImage(candidate))) return candidate;
  }
  return null;
}

const { clubs } = JSON.parse(readFileSync("data/clubs.json", "utf8")) as { clubs: OneIllinoisClub[] };
const directory = await fetchText(DIRECTORY);
if (!directory) {
  console.error("Couldn't load the OneIllinois directory. Check your connection and try again.");
  process.exit(1);
}
const fromDirectory = logosFromDirectory(directory);
const logos: Record<string, ClubLogo> = {};
for (const club of clubs) {
  const url = fromDirectory.get(club.id);
  if (url) logos[club.id] = { url, source: "oneillinois" };
}

const ownSites = clubs.filter((club) => !logos[club.id] && new URL(club.pageUrl).hostname !== "one.illinois.edu");
console.log(`${Object.keys(logos).length} logos from OneIllinois; trying ${ownSites.length} club websites…`);
for (const club of ownSites) {
  const url = await logoFromWebsite(club.pageUrl);
  if (url) logos[club.id] = { url, source: "website" };
}

const sorted = Object.fromEntries(Object.entries(logos).sort(([a], [b]) => Number(a) - Number(b)));
writeFileSync(
  OUTPUT,
  JSON.stringify({ source: "OneIllinois club directory and club websites", collectedAt: new Date().toISOString(), logos: sorted }, null, 2) + "\n",
);
const fromSites = Object.values(logos).filter((logo) => logo.source === "website").length;
console.log(`Wrote ${OUTPUT}: ${Object.keys(logos).length} logos (${fromSites} from club websites) for ${clubs.length} clubs.`);
