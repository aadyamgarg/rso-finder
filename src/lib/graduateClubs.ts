// Spots clubs that only graduate, law, medical, or veterinary school students can join, so the quiz
// doesn't suggest them to undergrads and Browse hides them unless asked (the owner's choice, 2026-11-15).
// Undergrad clubs that prepare for those schools (pre-law, pre-med, pre-PhD) are not graduate-only.
// OneIllinois's "Graduate or Professional Student Focused" category isn't used: it was missing from
// most graduate associations and set on undergrad clubs like the Pre-Physician Assistant Club.

/** Words in a name that mean the club is for undergrads or students preparing to apply. */
const UNDERGRAD_SIGNS = /\b(undergrad\w*|pre-?\s?(law|med\w*|phd|health|vet\w*|dental)|prospective)\b/i;

/** Names that say who the club is for: graduate students, or a law, medical, or vet school. */
const GRADUATE_NAME = new RegExp(
  [
    String.raw`\bgraduate\b`,
    String.raw`\bgrad\b`,
    String.raw`\bdoctoral\b`,
    String.raw`\bph\.?d\b`,
    String.raw`\bmba\b`,
    String.raw`\blaw students?\b`,
    String.raw`\blaw (society|association|foundation|fraternity)\b`,
    String.raw`\bcollege of law\b`,
    String.raw`\blaw school\b`,
    String.raw`\b(in|and) law\b`,
    String.raw`\bstudent bar association\b`,
    String.raw`\bmedical students?\b`,
    String.raw`\bmedical student association\b`,
    String.raw`\bstudent national medical association\b`,
    String.raw`\bveterinary medical association\b`,
  ].join("|"),
  "i",
);

/**
 * Descriptions that say the members are law, veterinary, or graduate students. "Pre-law students"
 * doesn't count: those are undergrads.
 */
const GRADUATE_DESCRIPTION =
  /\b(college of law|(?<!pre-)law students|veterinary students|college of veterinary medicine|(?<!\/)graduate student community)\b/i;

/** Graduate-only clubs whose name and description don't say so in a way the patterns can catch (checked by hand). */
const GRADUATE_ONLY_BY_NAME = new Set([
  "Lacuna", // the Carle Illinois College of Medicine's literary journal
]);

export function isGraduateOnly(name: string, description: string): boolean {
  if (GRADUATE_ONLY_BY_NAME.has(name)) return true;
  if (UNDERGRAD_SIGNS.test(name)) return false;
  return GRADUATE_NAME.test(name) || GRADUATE_DESCRIPTION.test(description);
}
