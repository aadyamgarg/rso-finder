// The RSO catalog and quiz options, carried over from the claude.ai prototype.
// Names, logos, links, and fun facts come from each club's OneIllinois listing or own website
// (checked October 2026; Instagram and LinkedIn checked November 2026). Costs, join processes, and
// meeting times are still hand-written examples; confirm them on the official Illinois RSO directory.

export type Selectivity = "open" | "moderate" | "selective";

export type InterestTag =
  | "tech"
  | "engineering"
  | "business"
  | "cultural"
  | "service"
  | "arts"
  | "academic"
  | "debate"
  | "sports"
  | "social";

export type Weekday =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export interface Rso {
  id: string;
  name: string;
  category: string;
  tags: InterestTag[];
  blurb: string;
  /** Set when `blurb` is a summary written from these pages, not the club's own words. */
  blurbSources?: string[] | null;
  cost: string;
  joinProcess: string;
  /** Null when the club's listing doesn't say how hard it is to join. */
  selectivity: Selectivity | null;
  /** True if any role needs an interview, audition, tryout, or evaluation; null when unknown. */
  hasInterview: boolean | null;
  /** How much time the club takes, estimated from its description (see data/club-traits.json). */
  timeCommitment: Commitment | null;
  /** Whether someone with no experience can join and take part (no tryout, audition, or prior skill). */
  beginnerFriendly: boolean | null;
  /** Null when the club's meeting time isn't listed (most database clubs). */
  meetingDay: Weekday | null;
  meetingTime: string | null;
  location: string | null;
  /** The building's name in the campus map data, or null if the meeting place isn't a mapped building. */
  building: string | null;
  /** The club's logo from its OneIllinois listing, or null if it hasn't uploaded one. */
  logoUrl: string | null;
  /** Official pages. Instagram and LinkedIn are only listed when the account was confirmed. */
  links: ClubLinks;
  /** A short, true fact about the club, and the page it came from; null when there isn't one yet. */
  funFact: string | null;
  funFactSource: string | null;
}

/** A club with a known weekly meeting, so it can go on the calendar and in clash checks. */
export type RsoWithMeeting = Rso & { meetingDay: Weekday; meetingTime: string };

export function hasMeeting(rso: Rso): rso is RsoWithMeeting {
  return rso.meetingDay !== null && rso.meetingTime !== null;
}

export interface ClubLinks {
  website: string;
  instagram?: string;
  linkedin?: string;
}

export const RSOS: Rso[] = [
  { id: "acm", name: "ACM@UIUC", category: "Technology", tags: ["tech", "social"],
    blurb: "General computing organization running workshops, tech talks, and a mentorship program for CS students at every level.",
    cost: "Free", joinProcess: "Open — no application. Just come to a general meeting.",
    selectivity: "open", hasInterview: false, timeCommitment: "moderate", beginnerFriendly: true, meetingDay: "Tuesday", meetingTime: "6:00 PM–7:00 PM", location: "Siebel Center 1404", building: "Siebel Center for Computer Science",
    logoUrl: "https://one.illinois.edu/upload/urbanachampaign/2024/s2_image_upload_620300_acmbannerblue_copy_84173117.png", links: { website: "https://acm.illinois.edu/", instagram: "https://www.instagram.com/acm.uiuc/", linkedin: "https://www.linkedin.com/company/acm-uiuc/" },
    funFact: "ACM@UIUC has been a hub for students for over 50 years.",
    funFactSource: "https://acm.illinois.edu/" },

  { id: "wcs", name: "Women in Computer Science (WCS)", category: "Technology", tags: ["tech", "cultural", "social"],
    blurb: "Community and mentorship for women and gender minorities in computing, with socials, industry panels, and a hackathon.",
    cost: "Free", joinProcess: "General membership is open. Joining the leadership committee takes a short application and interview.",
    selectivity: "moderate", hasInterview: true, timeCommitment: "moderate", beginnerFriendly: true, meetingDay: "Wednesday", meetingTime: "6:30 PM–7:30 PM", location: "Siebel Center 1109", building: "Siebel Center for Computer Science",
    logoUrl: "https://wcs.illinois.edu/wcs-logo.png", links: { website: "https://wcs.illinois.edu/", instagram: "https://www.instagram.com/illinoiswcs/", linkedin: "https://www.linkedin.com/company/illinois-wcs/" },
    funFact: "WCS has an outreach branch that encourages young girls to study computer science.",
    funFactSource: "https://wcs.illinois.edu/" },

  { id: "swe", name: "Society of Women Engineers (SWE)", category: "Engineering", tags: ["tech", "engineering", "social"],
    blurb: "Professional development, corporate networking nights, and K-12 outreach for women in engineering.",
    cost: "$25/semester dues", joinProcess: "Open membership — pay dues and attend a general body meeting.",
    selectivity: "open", hasInterview: false, timeCommitment: "moderate", beginnerFriendly: true, meetingDay: "Monday", meetingTime: "6:00 PM–7:00 PM", location: "Everitt Lab 151", building: "Everitt Laboratory",
    logoUrl: "https://sites.swe.org/illinoisurbana-champaignuniversityof/wp-content/uploads/sites/191/2023/02/swe-favicon-300x300.png", links: { website: "https://sites.swe.org/illinoisurbana-champaignuniversityof/", instagram: "https://www.instagram.com/sweillinois/", linkedin: "https://www.linkedin.com/company/society-of-women-engineers-at-uiuc/" },
    funFact: "The chapter goes back to 1959, when the Daily Illini covered its founding under the headline \"Engineering Coeds Meet.\"",
    funFactSource: "https://exhibits.library.illinois.edu/s/voices-of-illinois/item/3839" },

  { id: "solar", name: "Illini Solar Car", category: "Engineering", tags: ["engineering", "tech"],
    blurb: "Design-build team racing a solar-powered car in national competitions, with electrical, mechanical, and business subteams.",
    cost: "Free", joinProcess: "Written application plus a short interview each semester. Spots per subteam are limited.",
    selectivity: "selective", hasInterview: true, timeCommitment: "serious", beginnerFriendly: true, meetingDay: "Thursday", meetingTime: "7:00 PM–9:00 PM", location: "Illini Solar Car Garage", building: null,
    logoUrl: "https://one.illinois.edu/upload/urbanachampaign/2024/s2_image_upload_628971_2_circlesjpg_43020229.jpeg", links: { website: "https://www.illinisolarcar.com/", instagram: "https://www.instagram.com/illinisolarcarteam/", linkedin: "https://www.linkedin.com/company/illini-solar-car/" },
    funFact: "In 2022 the team won the final leg of the American Solar Challenge, a cross-country race for solar cars.",
    funFactSource: "https://dailyillini.com/sports-stories/2022/07/26/illinois-american-solar-challenge/" },

  { id: "iris", name: "Illinois Robotics in Space", category: "Engineering", tags: ["engineering", "tech"],
    blurb: "Builds an autonomous rover for NASA's Lunabotics competition. Open to all majors across hardware, software, or ops.",
    cost: "$15/semester dues", joinProcess: "Fill out an interest form. New members are onboarded onto a subteam — no interview.",
    selectivity: "moderate", hasInterview: false, timeCommitment: "serious", beginnerFriendly: true, meetingDay: "Sunday", meetingTime: "2:00 PM–4:00 PM", location: "Grainger Engineering Library", building: "Grainger Engineering Library",
    logoUrl: null, links: { website: "https://one.illinois.edu/IllinoisRoboticsinSpace/", instagram: "https://www.instagram.com/iris.uiuc/", linkedin: "https://www.linkedin.com/in/illinoisroboticsinspace/" },
    funFact: "In 2012, IRIS placed third out of 57 teams for its systems engineering paper at NASA's Lunabotics competition.",
    funFactSource: "https://grainger.illinois.edu/news/stories/2012-05-30-illinois-ae-team-places-third-nasa-competition" },

  { id: "ibc", name: "Business Council", category: "Business", tags: ["business", "social"],
    blurb: "Professional business organization built around three pillars (professional, service, and social) with a network of members and alumni.",
    cost: "$20/semester dues", joinProcess: "Online application. No interview for general membership.",
    selectivity: "moderate", hasInterview: false, timeCommitment: "moderate", beginnerFriendly: true, meetingDay: "Tuesday", meetingTime: "7:00 PM–8:00 PM", location: "BIF 1035", building: "Business Instructional Facility",
    logoUrl: "https://one.illinois.edu/upload/urbanachampaign/2024/s2_image_upload_628098_BC_logo_77_Club_1117124918.jpeg", links: { website: "https://one.illinois.edu/BusinessCouncil/", instagram: "https://www.instagram.com/uiucbusinesscouncil/", linkedin: "https://www.linkedin.com/company/illinois-business-council/" },
    funFact: "Every event falls under one of three pillars: Professional, Service, or Social.",
    funFactSource: "https://one.illinois.edu/BusinessCouncil/" },

  { id: "ipo", name: "Investment Portfolio Organization (IPO)", category: "Business", tags: ["business"],
    blurb: "Beginner-friendly investing club taught by members of the Investment Management Academy: weekly lessons, stock analysis, and group research.",
    cost: "Check with the club", joinProcess: "Open to every student curious about the stock market.",
    selectivity: "open", hasInterview: false, timeCommitment: "casual", beginnerFriendly: true, meetingDay: "Wednesday", meetingTime: "7:00 PM–8:00 PM", location: "BIF 2032", building: "Business Instructional Facility",
    logoUrl: "https://one.illinois.edu/upload/urbanachampaign/2025/s2_image_upload_643348_IPO_5517332.png", links: { website: "https://www.ipouiuc.com/", instagram: "https://www.instagram.com/ipouiuc/", linkedin: "https://www.linkedin.com/company/ipo-uiuc/" },
    funFact: "Every semester ends with a stock pitch competition.",
    funFactSource: "https://one.illinois.edu/InvestmentPortfolioOrganization/" },

  { id: "munuiuc", name: "Illinois Model United Nations", category: "Academic", tags: ["academic", "debate", "social"],
    blurb: "Debates global policy through simulated UN committees, and travels to conferences across the country.",
    cost: "$10/semester dues (travel costs vary)", joinProcess: "General meetings are open to everyone. Making the competitive travel team requires a tryout.",
    selectivity: "moderate", hasInterview: true, timeCommitment: "moderate", beginnerFriendly: true, meetingDay: "Monday", meetingTime: "7:00 PM–8:30 PM", location: "Lincoln Hall 1002", building: "Lincoln Hall",
    logoUrl: "https://one.illinois.edu/upload/urbanachampaign/2024/s2_image_upload_648503_unnamed_428155711.png", links: { website: "https://illinoismun.org/", instagram: "https://www.instagram.com/uiucmun/", linkedin: "https://www.linkedin.com/company/illinois-model-united-nations/" },
    funFact: "Since 1995, the club has run its own Model UN conference for high school students, called MUNI.",
    funFactSource: "https://illinoismun.org/" },

  { id: "forensics", name: "Illini Speech and Debate", category: "Academic", tags: ["academic", "debate"],
    blurb: "Competitive speech and debate team that practices public speaking, interpretation, and argument, and builds a close-knit community.",
    cost: "Free", joinProcess: "Practices are open to anyone. Joining a competitive travel squad involves a coach evaluation.",
    selectivity: "moderate", hasInterview: true, timeCommitment: "serious", beginnerFriendly: true, meetingDay: "Thursday", meetingTime: "6:00 PM–8:00 PM", location: "Gregory Hall 223", building: "Gregory Hall",
    logoUrl: "https://one.illinois.edu/upload/urbanachampaign/2026/s2_image_upload_620027_ISD_Logo_5716343.png", links: { website: "https://one.illinois.edu/IlliniSpeechandDebate/", instagram: "https://www.instagram.com/illinoisspeechdebate/" },
    funFact: "Members don't just argue: they also compete in interpretation, performing pieces of literature.",
    funFactSource: "https://one.illinois.edu/IlliniSpeechandDebate/" },

  { id: "bhangra", name: "Illini Bhangra", category: "Cultural", tags: ["cultural", "arts", "social"],
    blurb: "Competitive Punjabi Bhangra dance team performing at collegiate competitions nationwide.",
    cost: "$50/semester dues", joinProcess: "Open audition workshops each fall. Team placement is based on the audition.",
    selectivity: "selective", hasInterview: true, timeCommitment: "serious", beginnerFriendly: false, meetingDay: "Sunday", meetingTime: "5:00 PM–7:00 PM", location: "ARC Studio 2", building: "Activities and Recreation Center",
    logoUrl: null, links: { website: "https://one.illinois.edu/IlliniBhangra/", instagram: "https://www.instagram.com/illinibhangra/" },
    funFact: "Founded in 2006, the team has won national first place at both Nachde Nashville and the Crossroads of Bhangra competition.",
    funFactSource: "https://www.smilepolitely.com/?p=90510" },

  { id: "isa", name: "Indian Student Association", category: "Cultural", tags: ["cultural", "social"],
    blurb: "One of the largest South Asian cultural orgs on campus, running Diwali, Holi, and a spring cultural show all year.",
    cost: "$15/year dues", joinProcess: "Open — sign up at any event or general meeting.",
    selectivity: "open", hasInterview: false, timeCommitment: "casual", beginnerFriendly: true, meetingDay: "Wednesday", meetingTime: "7:30 PM–8:30 PM", location: "Illini Union", building: "Illini Union",
    logoUrl: null, links: { website: "https://one.illinois.edu/IndianStudentAssociation/", instagram: "https://www.instagram.com/illinois_isa/" },
    funFact: "ISA welcomes everyone curious about South Asian culture, not only Indian students.",
    funFactSource: "https://one.illinois.edu/IndianStudentAssociation/" },

  { id: "csa", name: "Chinese Students and Scholars Association (CSSA)", category: "Cultural", tags: ["cultural", "social"],
    blurb: "The official organization for Chinese international students at UIUC, offering support, cultural events, and connections with the wider campus.",
    cost: "$10/year dues", joinProcess: "Open — no application needed.",
    selectivity: "open", hasInterview: false, timeCommitment: "casual", beginnerFriendly: true, meetingDay: "Friday", meetingTime: "6:00 PM–7:00 PM", location: "Illini Union", building: "Illini Union",
    logoUrl: "https://one.illinois.edu/upload/urbanachampaign/2024/s2_image_upload_636714_CSSA_1015151422.png", links: { website: "https://one.illinois.edu/ChineseStudentsandScholarsAssociation/", instagram: "https://www.instagram.com/uiuc_cssa/" },
    funFact: "CSSA is the official organization for overseas Chinese students at UIUC.",
    funFactSource: "https://one.illinois.edu/ChineseStudentsandScholarsAssociation/" },

  { id: "circlek", name: "Circle K International", category: "Service", tags: ["service", "social"],
    blurb: "Community-service club running weekly volunteering projects with local shelters, schools, and food banks.",
    cost: "$20/semester dues", joinProcess: "Open membership. Show up to a meeting and sign up.",
    selectivity: "open", hasInterview: false, timeCommitment: "moderate", beginnerFriendly: true, meetingDay: "Monday", meetingTime: "7:00 PM–8:00 PM", location: "Illini Union 210", building: "Illini Union",
    logoUrl: "https://one.illinois.edu/upload/urbanachampaign/2024/s2_image_upload_632259_logo_CKI_seal_295Blue_872Gold_PNG_322213531.png", links: { website: "https://one.illinois.edu/CircleKInternational/" },
    funFact: "Members get mentors through Kiwanis, the worldwide service organization behind Circle K.",
    funFactSource: "https://one.illinois.edu/CircleKInternational/" },

  { id: "gmt", name: "Global Medical Training", category: "Service", tags: ["service", "academic"],
    blurb: "Pre-health students who volunteer, learn about patient care, and travel on international medical relief trips.",
    cost: "Check with the club (trips cost extra)", joinProcess: "See the club's OneIllinois page for how to join.",
    selectivity: "moderate", hasInterview: false, timeCommitment: "moderate", beginnerFriendly: true, meetingDay: "Tuesday", meetingTime: "7:30 PM–8:30 PM", location: "Chemistry Annex 100", building: "Chemistry Annex",
    logoUrl: null, links: { website: "https://one.illinois.edu/GlobalMedicalTraining/", instagram: "https://www.instagram.com/gmtillinois/" },
    funFact: "Members can go on international medical relief trips.",
    funFactSource: "https://one.illinois.edu/GlobalMedicalTraining/" },

  { id: "iub", name: "Illini Union Board", category: "Social", tags: ["social", "arts"],
    blurb: "Plans campus-wide events — concerts, movie nights, and Quad Day — for the whole student body.",
    cost: "Free", joinProcess: "Application for a committee seat. No formal interview for most committees.",
    selectivity: "moderate", hasInterview: false, timeCommitment: "moderate", beginnerFriendly: true, meetingDay: "Thursday", meetingTime: "5:00 PM–6:00 PM", location: "Illini Union", building: "Illini Union",
    logoUrl: null, links: { website: "https://union.illinois.edu/iuboard", instagram: "https://www.instagram.com/illiniunionboard/" },
    funFact: "IUB puts on over 160 events a year, planned by 8 different committees.",
    funFactSource: "https://union.illinois.edu/iuboard" },

  { id: "pottedmeat", name: "Potted Meat Sketch Comedy", category: "Arts", tags: ["arts", "social"],
    blurb: "UIUC's sketch comedy team: members write, direct, and perform sketches on video and in live shows.",
    cost: "Check with the club", joinProcess: "See the club's OneIllinois page for how to join.",
    selectivity: "moderate", hasInterview: false, timeCommitment: "moderate", beginnerFriendly: false, meetingDay: "Sunday", meetingTime: "6:00 PM–8:00 PM", location: "Krannert Art Museum", building: null,
    logoUrl: "https://one.illinois.edu/upload/urbanachampaign/2024/s2_image_upload_652669_potted_logo_56173858.jpeg", links: { website: "https://one.illinois.edu/PottedMeatSketchComedy/", instagram: "https://www.instagram.com/pottedmeatsketchcomedy/" },
    funFact: "Besides live shows, the team films and produces its own video sketches.",
    funFactSource: "https://one.illinois.edu/PottedMeatSketchComedy/" },

  { id: "photo", name: "Flashpoint Photography Club", category: "Arts", tags: ["arts"],
    blurb: "Photo walks, workshops, and collaborative projects for students who love photography, at any skill level.",
    cost: "$10/semester dues", joinProcess: "Open — pay dues at any meeting.",
    selectivity: "open", hasInterview: false, timeCommitment: "casual", beginnerFriendly: true, meetingDay: "Wednesday", meetingTime: "5:30 PM–6:30 PM", location: "Array Building", building: null,
    logoUrl: "https://one.illinois.edu/upload/urbanachampaign/2024/s2_image_upload_634855_FPCLogo_228224428.png", links: { website: "https://one.illinois.edu/FlashpointPhotographyClub/", instagram: "https://www.instagram.com/flashpointuiuc/" },
    funFact: "On club photo excursions, the club covers members' travel costs.",
    funFactSource: "https://one.illinois.edu/FlashpointPhotographyClub/" },

  { id: "clubvb", name: "Illinois Women's Volleyball Club", category: "Sports", tags: ["sports"],
    blurb: "Competitive club team for women who want to keep playing volleyball at a high level in college.",
    cost: "$150/year dues", joinProcess: "Tryout required for the competitive roster. The recreational squad is open to all.",
    selectivity: "selective", hasInterview: true, timeCommitment: "serious", beginnerFriendly: false, meetingDay: "Tuesday", meetingTime: "8:00 PM–10:00 PM", location: "ARC Court 3", building: "Activities and Recreation Center",
    logoUrl: "https://one.illinois.edu/upload/urbanachampaign/2024/s2_image_upload_604363_IWVC_LogoPNG_426152253.jpeg", links: { website: "https://one.illinois.edu/IllinoisWomensVolleyballClub/", instagram: "https://www.instagram.com/illinoisclubvolleyball/" },
    funFact: "The team's motto: friendship and hard work are the fundamentals of good volleyball.",
    funFactSource: "https://one.illinois.edu/IllinoisWomensVolleyballClub/" },

  { id: "clubsoccer", name: "Illinois Men's Soccer Club", category: "Sports", tags: ["sports", "social"],
    blurb: "Competitive club team representing Illinois at regional and national club soccer tournaments.",
    cost: "$120/year dues", joinProcess: "Tryouts at the start of each semester.",
    selectivity: "selective", hasInterview: true, timeCommitment: "serious", beginnerFriendly: false, meetingDay: "Saturday", meetingTime: "10:00 AM–12:00 PM", location: "Illinois Soccer Field", building: null,
    logoUrl: "https://one.illinois.edu/upload/urbanachampaign/2025/s2_image_upload_636529_Block_I_png_416195258.png", links: { website: "https://one.illinois.edu/IllinoisMensSoccerClub/" },
    funFact: "The team plays in the Midwest Alliance Soccer Conference and at national club championships.",
    funFactSource: "https://one.illinois.edu/IllinoisMensSoccerClub/" },

  { id: "quiz", name: "Academic Buzzer Team (Quiz Bowl)", category: "Academic", tags: ["academic"],
    blurb: "Competes in quiz bowl tournaments, and hosts and writes question sets for high school and college tournaments.",
    cost: "Free", joinProcess: "Open — anyone can walk into a practice.",
    selectivity: "open", hasInterview: false, timeCommitment: "moderate", beginnerFriendly: true, meetingDay: "Friday", meetingTime: "5:00 PM–7:00 PM", location: "Illini Union 314", building: "Illini Union",
    logoUrl: null, links: { website: "https://one.illinois.edu/AcademicBuzzerTeam/", instagram: "https://www.instagram.com/abt.uiuc/" },
    funFact: "Quiz bowl questions are \"pyramidal\": the hardest clues come first, so whoever knows the most can buzz earliest.",
    funFactSource: "https://one.illinois.edu/AcademicBuzzerTeam/" },
];

export const INTERESTS: { tag: InterestTag; label: string }[] = [
  { tag: "tech", label: "Technology & coding" },
  { tag: "engineering", label: "Engineering & robotics" },
  { tag: "business", label: "Business & entrepreneurship" },
  { tag: "cultural", label: "Cultural & identity" },
  { tag: "service", label: "Community service" },
  { tag: "arts", label: "Arts & performance" },
  { tag: "academic", label: "Academic & debate" },
  { tag: "sports", label: "Sports & fitness" },
  { tag: "social", label: "Meeting people & socials" },
];

export type Commitment = "casual" | "moderate" | "serious";

export const COMMITMENT_OPTIONS: { id: Commitment; label: string; detail: string }[] = [
  { id: "casual", label: "Just exploring", detail: "Low commitment, easy to drop in." },
  { id: "moderate", label: "Regularly involved", detail: "Weekly meetings, some responsibility." },
  { id: "serious", label: "Highly committed", detail: "Willing to apply or interview, real time investment." },
];

export type FocusAnswer = "socializing" | "projects" | "mix";

export const FOCUS_OPTIONS: { id: FocusAnswer; label: string; detail: string }[] = [
  { id: "socializing", label: "Socializing", detail: "Meeting people, events, and community." },
  { id: "projects", label: "Working on projects", detail: "Building, making, or competing as a team." },
  { id: "mix", label: "A mix of both", detail: "No strong preference." },
];

export const SELECTIVITY_META: Record<Selectivity, { label: string; color: string }> = {
  open: { label: "Open to join", color: "var(--selectivity-open)" },
  moderate: { label: "Application needed", color: "var(--selectivity-moderate)" },
  selective: { label: "Interview / audition", color: "var(--selectivity-selective)" },
};

export const DAY_ORDER: Weekday[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

/** What a club's badge says when its listing doesn't say how hard it is to join. */
const UNKNOWN_SELECTIVITY = { label: "See how to join", color: "var(--line)" };

export function selectivityMeta(rso: Pick<Rso, "selectivity">): { label: string; color: string } {
  return rso.selectivity ? SELECTIVITY_META[rso.selectivity] : UNKNOWN_SELECTIVITY;
}

// Every club the app knows: the hand-checked clubs above right away, then the database's clubs
// once they load (see useClubCatalog). A hand-checked club keeps its own, richer details.
const catalog = new Map(RSOS.map((rso) => [rso.id, rso]));

export function findRso(id: string): Rso | undefined {
  return catalog.get(id);
}

/** Every club the app knows so far, hand-checked ones first. */
export function allRsos(): Rso[] {
  return [...catalog.values()];
}

/** Adds clubs to the catalog. Clubs already in it (such as the hand-checked ones) are kept as they are. */
export function addToCatalog(rsos: Rso[]): void {
  for (const rso of rsos) {
    if (!catalog.has(rso.id)) catalog.set(rso.id, rso);
  }
}
