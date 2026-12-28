import { existsSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { logoCandidates, logosFromDirectory } from "./clubLogos";

// Trimmed from the real OneIllinois directory (November 2026).
const entry = (id: number, src: string) => `<li class="list-group-item" style="padding: 20px 15px;">
  <input id="cb_club_${id}" type="checkbox" class="nb" name="clubs" value="${id}" />
  <img class="media-object media-object--bordered" width="80px" height="80px" alt="logo" src="${src}"
    onError="this.onerror=null;this.src='/images/listing-default.png';">
</li>`;

describe("logosFromDirectory", () => {
  test("matches each uploaded logo to its club's OneIllinois id, as a full address", () => {
    const html = entry(37039, "/upload/urbanachampaign/2026/s2_image_upload_678536_Logo_4315552.png");
    expect(logosFromDirectory(html)).toEqual(
      new Map([[37039, "https://one.illinois.edu/upload/urbanachampaign/2026/s2_image_upload_678536_Logo_4315552.png"]]),
    );
  });

  test("skips clubs showing OneIllinois's placeholder", () => {
    expect(logosFromDirectory(entry(1, "/images/listing-default.png")).size).toBe(0);
  });
});

describe("logoCandidates", () => {
  test("prefers an image named or labeled 'logo', then a large app icon, and ignores tiny favicons", () => {
    const html = `
      <link rel="icon" sizes="32x32" href="/favicon-32.png">
      <link rel="apple-touch-icon" href="/apple-touch-icon.png">
      <img src="/photos/team.jpg" alt="Our team">
      <img src="/img/club-logo.svg" alt="Club">`;
    expect(logoCandidates(html, "https://club.example.org/about/")).toEqual([
      "https://club.example.org/img/club-logo.svg",
      "https://club.example.org/apple-touch-icon.png",
    ]);
  });
});

describe("hand-checked logos (data/club-logos-checked.json)", () => {
  const { logos } = JSON.parse(readFileSync("data/club-logos-checked.json", "utf8")) as {
    logos: Record<string, { name: string; url: string }>;
  };

  test("each one is a file saved in the site, at an address the database accepts", () => {
    expect(Object.keys(logos).length).toBeGreaterThan(0);
    for (const { name, url } of Object.values(logos)) {
      expect(url, name).toMatch(/^\/club-logos\/[a-z0-9-]+\.png$/);
      expect(existsSync(`public${url}`), `${name}: public${url} is missing`).toBe(true);
    }
  });
});
