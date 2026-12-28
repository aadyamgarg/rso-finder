// Reads club logos out of web pages, for scripts/collect-logos.ts.

const ONEILLINOIS = "https://one.illinois.edu";

/** Placeholder icons that website templates ship with (create-react-app's React logo). */
export const TEMPLATE_ICON = /\/logo(192|512)\.png$/i;

/** Every club's uploaded logo in the OneIllinois directory, by OneIllinois id. */
export function logosFromDirectory(html: string): Map<number, string> {
  const logos = new Map<number, string>();
  for (const entry of html.split('<li class="list-group-item"').slice(1)) {
    const id = entry.match(/id="cb_club_(\d+)"/)?.[1];
    const src = entry.match(/<img class="media-object[^>]*src="([^"]+)"/)?.[1];
    // Uploaded logos live under /upload/; clubs without one show /images/listing-default.png.
    if (id && src?.includes("/upload/")) logos.set(Number(id), new URL(src, ONEILLINOIS).href);
  }
  return logos;
}

/** Candidate logos on a club's own website, best first. */
export function logoCandidates(html: string, pageUrl: string): string[] {
  const candidates: string[] = [];
  for (const [tag] of html.matchAll(/<img\b[^>]*>/gi)) {
    const src = tag.match(/\bsrc="([^"]+)"/i)?.[1];
    if (src && /logo/i.test(tag) && !src.startsWith("data:")) candidates.push(src);
  }
  for (const [tag] of html.matchAll(/<link\b[^>]*rel="(?:apple-touch-icon|icon)"[^>]*>/gi)) {
    const href = tag.match(/\bhref="([^"]+)"/i)?.[1];
    const size = Number(tag.match(/sizes="(\d+)x/i)?.[1] ?? 0);
    // Tiny favicons (16 or 32 pixels) look blurry in a logo box.
    if (href && (/apple-touch-icon/i.test(tag) || size >= 96 || href.endsWith(".svg"))) candidates.push(href);
  }
  return candidates.flatMap((candidate) => {
    try {
      return [new URL(candidate, pageUrl).href];
    } catch {
      return [];
    }
  });
}
