// The quiz's major and hobby lists. A student picks from these, so the AI matcher gets clean input
// (the owner's choice over typing freely). "Other" boxes cover anything missing.

/** Undergraduate majors at UIUC, grouped by college for the dropdown. */
export const MAJORS_BY_COLLEGE: { college: string; majors: string[] }[] = [
  {
    college: "Engineering",
    majors: [
      "Aerospace Engineering", "Agricultural and Biological Engineering", "Bioengineering",
      "Chemical Engineering", "Civil Engineering", "Computer Engineering", "Computer Science",
      "Electrical Engineering", "Engineering Mechanics", "Engineering Physics",
      "Environmental Engineering", "Industrial Engineering", "Materials Science and Engineering",
      "Mechanical Engineering", "Nuclear, Plasma, and Radiological Engineering", "Systems Engineering and Design",
    ],
  },
  {
    college: "Computer Science + X",
    majors: [
      "Computer Science + Advertising", "Computer Science + Animal Sciences", "Computer Science + Anthropology",
      "Computer Science + Astronomy", "Computer Science + Chemistry", "Computer Science + Crop Sciences",
      "Computer Science + Economics", "Computer Science + Geography and GIS", "Computer Science + Linguistics",
      "Computer Science + Music", "Computer Science + Philosophy",
    ],
  },
  {
    college: "Business",
    majors: [
      "Accountancy", "Finance", "Information Systems", "Management", "Marketing",
      "Operations Management", "Supply Chain Management",
    ],
  },
  {
    college: "Liberal Arts and Sciences",
    majors: [
      "Actuarial Science", "African American Studies", "Anthropology", "Art History", "Astronomy",
      "Biochemistry", "Chemistry", "Classics", "Communication", "Earth, Society, and Environmental Sustainability",
      "Economics", "English", "Gender and Women's Studies", "Geography and GIS", "Geology", "Global Studies",
      "History", "Integrative Biology", "Latin American Studies", "Linguistics", "Mathematics",
      "Mathematics and Computer Science", "Molecular and Cellular Biology", "Neuroscience", "Philosophy",
      "Physics", "Political Science", "Psychology", "Religion", "Sociology", "Spanish", "Statistics",
      "Statistics and Computer Science", "Creative Writing",
    ],
  },
  {
    college: "Agricultural, Consumer and Environmental Sciences",
    majors: [
      "Agricultural and Consumer Economics", "Animal Sciences", "Crop Sciences", "Food Science",
      "Human Development and Family Studies", "Natural Resources and Environmental Sciences", "Nutrition and Health",
    ],
  },
  {
    college: "Media",
    majors: ["Advertising", "Journalism", "Media and Cinema Studies"],
  },
  {
    college: "Fine and Applied Arts",
    majors: [
      "Architectural Studies", "Art and Design", "Dance", "Graphic Design", "Industrial Design", "Music",
      "Music Education", "Theatre", "Urban Studies and Planning",
    ],
  },
  {
    college: "Applied Health Sciences",
    majors: ["Community Health", "Kinesiology", "Recreation, Sport and Tourism", "Speech and Hearing Science"],
  },
  {
    college: "Education and other",
    majors: ["Early Childhood Education", "Elementary Education", "Learning and Education Studies", "Social Work"],
  },
];

/** Picked when the student hasn't chosen a major; matching then uses their interests instead. */
export const UNDECIDED_MAJOR = "Undecided / exploring";

export const ALL_MAJORS: string[] = MAJORS_BY_COLLEGE.flatMap(({ majors }) => majors);

export interface Hobby {
  label: string;
  /**
   * Word starts that, found in a club's name or description, show which hobby it matched.
   * Three letters or fewer must be a whole word, so "art" doesn't match "artificial".
   */
  keywords: string[];
}

export const HOBBIES: Hobby[] = [
  { label: "Dance", keywords: ["danc", "ballet", "hip hop", "bhangra", "salsa"] },
  { label: "Singing & music", keywords: ["singing", "singer", "vocal", "music", "choir", "chorus", "a cappella", "band", "orchestra", "jazz"] },
  { label: "Theater & comedy", keywords: ["theat", "improv", "comedy", "sketch", "acting", "musical"] },
  { label: "Photography", keywords: ["photo", "camera"] },
  { label: "Film & video", keywords: ["film", "video", "cinema", "movie"] },
  { label: "Art & drawing", keywords: ["art", "drawing", "paint", "illustrat", "print"] },
  { label: "Writing & reading", keywords: ["writing", "writer", "poet", "book", "literar", "reading"] },
  { label: "Video games", keywords: ["video game", "gaming", "esport", "game"] },
  { label: "Board games & chess", keywords: ["board game", "chess", "card game", "tabletop"] },
  { label: "Cooking & baking", keywords: ["cook", "baking", "bakery", "culinar", "food"] },
  { label: "Hiking & outdoors", keywords: ["hiking", "hike", "outdoor", "camping", "climb", "backpack", "nature", "adventure"] },
  { label: "Fitness & running", keywords: ["fitness", "running", "runner", "gym", "lifting", "triathlon", "yoga"] },
  { label: "Team sports", keywords: ["soccer", "basketball", "volleyball", "football", "rugby", "hockey", "ultimate", "sport"] },
  { label: "Martial arts", keywords: ["martial", "karate", "taekwondo", "judo", "jiu", "boxing", "fencing", "kung fu"] },
  { label: "Volunteering", keywords: ["volunteer", "service", "philanthrop", "charit", "communit"] },
  { label: "Travel & languages", keywords: ["travel", "language", "culture", "international", "abroad"] },
  { label: "Fashion & beauty", keywords: ["fashion", "beauty", "cosmetic", "style", "sew"] },
  { label: "Coding side projects", keywords: ["coding", "hackathon", "software", "app", "programming"] },
  { label: "Crafts & making", keywords: ["craft", "knit", "maker", "wood", "build"] },
  { label: "Anime & comics", keywords: ["anime", "manga", "comic", "cosplay"] },
  { label: "Faith & spirituality", keywords: ["faith", "christ", "muslim", "islam", "jewish", "hindu", "bible", "fellowship", "spiritual"] },
  { label: "Politics & debate", keywords: ["politic", "debate", "policy", "model united nations", "government"] },
];
