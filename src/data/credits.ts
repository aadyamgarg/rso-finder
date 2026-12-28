interface Credit {
  name: string;
  /** Where it came from or who made it, opened in a new tab; left out when there's no single place. */
  href?: string;
  what: string;
}

interface CreditGroup {
  title: string;
  credits: Credit[];
}

/** Everything RSO Finder uses that it didn't make itself, grouped by what it's for. */
export const CREDIT_GROUPS: CreditGroup[] = [
  {
    title: "Club information",
    credits: [
      {
        name: "OneIllinois club directory",
        href: "https://one.illinois.edu/club_signup",
        what: "Every club's name, description, categories, and many of their Instagram and LinkedIn links.",
      },
      {
        name: "The clubs themselves",
        what: "Club logos belong to their clubs and are shown only to help you recognize them. Some links come from the clubs' own websites.",
      },
      {
        name: "Fun facts and fuller descriptions",
        what: "Written for RSO Finder from cited sources such as The Daily Illini, the University Library, and club websites. Each fun fact links its source.",
      },
    ],
  },
  {
    title: "Map",
    credits: [
      {
        name: "OpenStreetMap contributors",
        href: "https://www.openstreetmap.org/copyright",
        what: "The map tiles and campus building outlines. © OpenStreetMap contributors, available under the Open Database License.",
      },
    ],
  },
  {
    title: "AI",
    credits: [
      {
        name: "Google Gemini",
        href: "https://ai.google.dev",
        what: "Writes Scout's chat answers.",
      },
      {
        name: "all-MiniLM-L6-v2, run with Transformers.js by Hugging Face",
        href: "https://huggingface.co/Xenova/all-MiniLM-L6-v2",
        what: "Matches you to clubs from your quiz answers and resume, right in your browser.",
      },
    ],
  },
  {
    title: "Look and feel",
    credits: [
      {
        name: "Fredoka font",
        href: "https://fontsource.org/fonts/fredoka",
        what: "The rounded headings, under the SIL Open Font License.",
      },
      {
        name: "Lucide icons",
        href: "https://lucide.dev",
        what: "The icons on buttons and tabs, under the ISC License.",
      },
    ],
  },
  {
    title: "Built with",
    credits: [
      { name: "React", href: "https://react.dev", what: "The screens." },
      { name: "Supabase", href: "https://supabase.com", what: "Accounts and saved data." },
      {
        name: "Leaflet and React Leaflet",
        href: "https://leafletjs.com",
        what: "The campus map. React Leaflet is under the Hippocratic License 2.1.",
      },
      { name: "PDF.js", href: "https://mozilla.github.io/pdf.js/", what: "Reading resume PDFs." },
      { name: "Vite and Vercel", href: "https://vercel.com", what: "Building and hosting the site." },
    ],
  },
];
