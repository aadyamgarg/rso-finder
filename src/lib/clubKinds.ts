// Sorts each club into one of the quiz's three top-pick slots by comparing the meaning of its
// description with example descriptions of each slot, then nudging by its OneIllinois categories.
// Tried on all 1,175 clubs on 2026-11-15: descriptions alone put many cultural groups and
// sororities in "career" (they mention professional development), so categories count too.

export type ClubKind = "career" | "project" | "social";

export const CLUB_KINDS: ClubKind[] = ["career", "project", "social"];

/** How each slot is named on the results screen. */
export const KIND_LABELS: Record<ClubKind, string> = {
  career: "Career pick",
  project: "Project pick",
  social: "Hobby & social pick",
};

/** What a typical club in each slot says about itself. A club scores by its closest example. */
export const KIND_EXAMPLES: Record<ClubKind, string[]> = {
  career: [
    "A professional society that helps students prepare for careers, internships, and jobs in their field.",
    "Students network with recruiters, employers, and industry professionals and build their resumes.",
    "A pre-professional organization for pre-med, pre-law, pre-health, or graduate school preparation.",
    "An honor society for students in an academic major.",
    "A student chapter of a national professional association for engineers, accountants, or scientists.",
    "Workshops, technical talks, and mentoring to develop skills for a career in technology, business, or finance.",
  ],
  project: [
    "Student teams design, build, and test a vehicle, robot, or rocket for an engineering competition.",
    "Members work in teams on hands-on projects, building something together over the semester.",
    "Students develop software and apps together and compete in hackathons.",
    "Members write, film, edit, and produce a publication, magazine, film, or show.",
    "Student consultants complete projects for real clients and nonprofits.",
    "A research team where students run experiments and present their work.",
  ],
  social: [
    "A club for making friends and having fun with people who share a hobby.",
    "A dance, music, a cappella, or theater group that rehearses and performs.",
    "A recreational or competitive club sports team.",
    "A cultural community celebrating heritage, identity, and traditions with events.",
    "A faith-based fellowship with worship, Bible study, and community.",
    "Volunteers who do community service and philanthropy together.",
    "Students who play games, cook, craft, hike, or enjoy a leisure activity together.",
  ],
};

/**
 * Extra score for a club with any of these OneIllinois categories. Social categories weigh more:
 * they were the most reliable sign, and the descriptions most often pointed the wrong way.
 */
const CATEGORY_BONUS: Record<ClubKind, { bonus: number; categories: string[] }> = {
  career: {
    bonus: 0.04,
    categories: [
      "Business", "Law", "Honorary", "Graduate or Professional Student Focused", "Health & Human Sciences",
      "Engineering & Mathematics", "Information & Data Sciences", "Technology",
    ],
  },
  project: { bonus: 0, categories: [] },
  social: {
    bonus: 0.1,
    categories: [
      "Athletic & Recreation", "Club Sports", "Performance Arts", "Faith", "Religion & Spirituality",
      "Identity & Culture", "Social", "Social & Leisure", "Social Fraternities & Sororities", "International",
      "Community Service & Philanthropy",
    ],
  },
};

function similarity(a: number[], b: number[]): number {
  return a.reduce((sum, value, i) => sum + value * b[i], 0);
}

/**
 * The slot for one club, from its description's vector, the vectors of every slot's examples, and
 * its OneIllinois categories. Ties go to the earlier slot in CLUB_KINDS.
 */
export function classifyClub(
  clubVector: number[],
  exampleVectors: Record<ClubKind, number[][]>,
  categories: string[],
): ClubKind {
  const score = (kind: ClubKind) => {
    const closest = Math.max(...exampleVectors[kind].map((example) => similarity(clubVector, example)));
    const { bonus, categories: boosted } = CATEGORY_BONUS[kind];
    return closest + (categories.some((category) => boosted.includes(category)) ? bonus : 0);
  };
  return CLUB_KINDS.reduce((best, kind) => (score(kind) > score(best) ? kind : best));
}
