import type { Rso } from "../data/rsos";

/** Lines shorter than this many words ("Python", "Skills") say too little to match on. */
const MIN_WORDS_PER_LINE = 3;
/** Keeps a very long resume from making matching slow. */
const MAX_LINES = 120;

/** "Relevant Coursework: …", "Skills: …": lists, not something the student did. */
const LABELED_LIST = /^(relevant\s+)?(coursework|courses|classes|skills|technical skills|languages|tools|technologies|interests|activities|honors|awards|certifications)\b[^:]{0,20}:/i;
/** School, graduation date, or GPA. */
const EDUCATION = /\b(expected|graduat\w*|class of|gpa|high school diploma)\b|\b(university|college)\b.*\b(19|20)\d\d\b/i;
/** Email, phone number, web address, or "a | b | c" contact rows. */
const CONTACT = /@[\w-]+\.|\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}|https?:\/\/|\b(linkedin|github)\.com|\|.*\|/i;
/** Short words that can sit uncapitalized inside a heading, like "Research and Publications". */
const HEADING_CONNECTORS = new Set(["and", "of", "&", "the", "in", "for", "to"]);

/** A section heading: a few capitalized words and no numbers ("Work Experience", "Research and Publications"). */
function isHeading(line: string): boolean {
  const words = line.split(" ");
  return (
    words.length <= 5 &&
    !/\d/.test(line) &&
    words.every((word) => HEADING_CONNECTORS.has(word.toLowerCase()) || /^[A-Z&]/.test(word))
  );
}

/**
 * Whether a line says nothing about the student's experience. These lines matched every club about
 * equally (most club descriptions mention UIUC too), so they crowded out real experience: a real
 * resume got clubs for its school-and-graduation line and for "Research and Publications".
 */
export function isNonExperienceLine(line: string): boolean {
  return LABELED_LIST.test(line) || EDUCATION.test(line) || CONTACT.test(line) || isHeading(line);
}

/** Splits resume text into the lines and bullet points worth comparing against clubs. */
export function resumeLines(text: string): string[] {
  const lines = text
    .split(/\n|•|▪|●|(?<=[.!?])\s+/)
    .map((line) => line.replace(/^[\s\-–*]+/, "").replace(/\s+/g, " ").trim())
    .filter((line) => line.split(" ").length >= MIN_WORDS_PER_LINE && !isNonExperienceLine(line));
  return [...new Set(lines)].slice(0, MAX_LINES);
}

/** What the AI model reads about a club. Adding its category and tags made matches worse in testing. */
export function clubText(rso: Pick<Rso, "name" | "blurb">): string {
  return `${rso.name}: ${rso.blurb}`;
}
