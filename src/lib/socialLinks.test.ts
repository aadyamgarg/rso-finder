import { describe, expect, test } from "vitest";
import { normalizeSocialLink } from "./socialLinks";

describe("normalizeSocialLink", () => {
  test("writes every Instagram account the same way", () => {
    expect(normalizeSocialLink("instagram", "https://www.instagram.com/flashpointuiuc")).toBe("https://www.instagram.com/flashpointuiuc/");
    expect(normalizeSocialLink("instagram", "instagram.com/Illini_Bhangra/?igsh=abc123")).toBe("https://www.instagram.com/illini_bhangra/");
    expect(normalizeSocialLink("instagram", "http://m.instagram.com/iris.uiuc/")).toBe("https://www.instagram.com/iris.uiuc/");
  });

  test("rejects Instagram links that aren't an account", () => {
    expect(normalizeSocialLink("instagram", "https://www.instagram.com/")).toBeNull();
    expect(normalizeSocialLink("instagram", "https://www.instagram.com/p/C1abcDEF/")).toBeNull();
    expect(normalizeSocialLink("instagram", "https://www.facebook.com/club")).toBeNull();
    expect(normalizeSocialLink("instagram", "")).toBeNull();
  });

  test("keeps a LinkedIn page's type and name, dropping extra parts", () => {
    expect(normalizeSocialLink("linkedin", "https://www.linkedin.com/company/acm-uiuc/about/")).toBe("https://www.linkedin.com/company/acm-uiuc/");
    expect(normalizeSocialLink("linkedin", "linkedin.com/in/illinoisroboticsinspace")).toBe("https://www.linkedin.com/in/illinoisroboticsinspace/");
    expect(normalizeSocialLink("linkedin", "https://www.linkedin.com/feed/")).toBeNull();
    expect(normalizeSocialLink("linkedin", "https://www.linkedin.com/")).toBeNull();
  });
});
