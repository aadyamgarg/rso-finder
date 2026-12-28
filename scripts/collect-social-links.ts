// Collects each club's Instagram and LinkedIn from its OneIllinois page (or its own website, for
// clubs that link there instead) into data/social-links.json, which build-seed.ts reads.
// Run with `npm run collect:links`, then `npm run db:seed:build` and `npm run db:push`.
//
// On a OneIllinois page, only the links in the page's "club social" footer are used: they are the
// accounts the club itself listed. Links elsewhere on the page can point to partners or sponsors.
// On a club's own website, an account is only used when the site links to exactly one, so a
// sponsor's or the university's account isn't mistaken for the club's.

import { readFileSync, writeFileSync } from "node:fs";
import { normalizeSocialLink } from "../src/lib/socialLinks.ts";

interface OneIllinoisClub {
  id: number;
  name: string;
  pageUrl: string;
}

export interface SocialLinks {
  instagram?: string;
  linkedin?: string;
}

/** Pages fetched at once: enough to finish in a few minutes without hammering the site. */
const CONCURRENCY = 4;
const TIMEOUT_MS = 20_000;
const OUTPUT = "data/social-links.json";

/** University-wide accounts that appear on many club websites' footers; never a club's own. */
const NOT_A_CLUB = /\/(illinois1867|uofigies|giesbusiness|illinoisengineering|grainger\w*|illiniunion|universityofillinois|uofi\w*|illinoisalumni)\/?$/i;

async function fetchPage(url: string): Promise<string | null> {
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

/** The accounts in a OneIllinois page's club footer. */
function fromOneIllinois(html: string): SocialLinks {
  const links: SocialLinks = {};
  for (const service of ["instagram", "linkedin"] as const) {
    const tag = html.match(new RegExp(`<a[^>]*class="section-cont__content-footer_club_${service}"[^>]*>`))?.[0];
    const href = tag?.match(/href="([^"]*)"/)?.[1];
    const link = href ? normalizeSocialLink(service, href) : null;
    if (link) links[service] = link;
  }
  return links;
}

/** The club's accounts from its own website: only when the site links to exactly one of each. */
function fromWebsite(html: string): SocialLinks {
  const links: SocialLinks = {};
  for (const service of ["instagram", "linkedin"] as const) {
    const found = new Set(
      [...html.matchAll(/https?:\/\/(?:www\.)?(?:instagram|linkedin)\.com\/[^"'\s<>)]+/gi)]
        .map(([url]) => normalizeSocialLink(service, url))
        .filter((link): link is string => link !== null && !NOT_A_CLUB.test(link)),
    );
    if (found.size === 1) links[service] = [...found][0];
  }
  return links;
}

async function linksFor(club: OneIllinoisClub): Promise<SocialLinks> {
  const html = await fetchPage(club.pageUrl);
  if (!html) return {};
  return new URL(club.pageUrl).hostname === "one.illinois.edu" ? fromOneIllinois(html) : fromWebsite(html);
}

const { clubs } = JSON.parse(readFileSync("data/clubs.json", "utf8")) as { clubs: OneIllinoisClub[] };
const results: Record<string, SocialLinks> = {};
let next = 0;
let done = 0;

async function worker() {
  while (next < clubs.length) {
    const club = clubs[next++];
    const links = await linksFor(club);
    if (links.instagram || links.linkedin) results[club.id] = links;
    done++;
    if (done % 100 === 0) console.log(`${done} of ${clubs.length} clubs checked…`);
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));

const sorted = Object.fromEntries(Object.entries(results).sort(([a], [b]) => Number(a) - Number(b)));
writeFileSync(
  OUTPUT,
  JSON.stringify({ source: "OneIllinois club pages and club websites", collectedAt: new Date().toISOString(), links: sorted }, null, 2) + "\n",
);
const values = Object.values(results);
console.log(
  `Wrote ${OUTPUT}: ${values.filter((l) => l.instagram).length} Instagram and ` +
    `${values.filter((l) => l.linkedin).length} LinkedIn links from ${clubs.length} clubs.`,
);
