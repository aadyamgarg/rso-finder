import { useCallback, useEffect, useState } from "react";
import { addToCatalog, type Commitment, type Selectivity, type Weekday } from "../data/rsos";
import { clubToRso } from "./clubCatalog";
import type { ClubKind } from "./clubKinds";
import type { ClubSimilarity } from "./matching";
import type { Club } from "./clubSearch";
import { supabase } from "./supabaseClient";

/** Supabase returns at most this many rows per request, so larger tables are read in pages. */
const PAGE_SIZE = 1000;

const COLUMNS = [
  "slug", "name", "description", "category", "website", "instagram", "linkedin", "logo_url",
  "meeting_day", "meeting_start", "meeting_end", "meeting_location", "recruitment_status",
  "time_commitment", "beginner_friendly", "selectivity", "has_interview", "membership_fees",
  "membership_requirements", "summary", "summary_sources", "fun_fact", "fun_fact_source", "rso_tags(tags(name))",
].join(",");

interface ClubRow {
  slug: string;
  name: string;
  description: string;
  summary: string | null;
  summary_sources: string[] | null;
  fun_fact: string | null;
  fun_fact_source: string | null;
  category: string;
  website: string | null;
  instagram: string | null;
  linkedin: string | null;
  logo_url: string | null;
  meeting_day: Weekday | null;
  meeting_start: string | null;
  meeting_end: string | null;
  meeting_location: string | null;
  recruitment_status: Club["recruitmentStatus"];
  time_commitment: Commitment | null;
  beginner_friendly: boolean | null;
  selectivity: Selectivity | null;
  has_interview: boolean | null;
  membership_fees: string | null;
  membership_requirements: string | null;
  rso_tags: { tags: { name: string } | null }[];
}

/** "18:30:00" → "6:30 PM". */
function displayTime(time: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

function toClub(row: ClubRow): Club {
  return {
    slug: row.slug,
    name: row.name,
    // A fuller summary, when the club's own text was too short to match well, is shown and matched instead.
    description: row.summary ?? row.description,
    descriptionSources: row.summary ? (row.summary_sources ?? []) : null,
    funFact: row.fun_fact,
    funFactSource: row.fun_fact_source,
    category: row.category,
    tags: row.rso_tags.flatMap(({ tags }) => (tags ? [tags.name] : [])).sort(),
    links: {
      website: row.website ?? "",
      ...(row.instagram && { instagram: row.instagram }),
      ...(row.linkedin && { linkedin: row.linkedin }),
    },
    logoUrl: row.logo_url,
    meetingDay: row.meeting_day,
    meetingTime:
      row.meeting_start && row.meeting_end ? `${displayTime(row.meeting_start)}–${displayTime(row.meeting_end)}` : null,
    meetingLocation: row.meeting_location,
    recruitmentStatus: row.recruitment_status,
    timeCommitment: row.time_commitment,
    beginnerFriendly: row.beginner_friendly,
    selectivity: row.selectivity,
    hasInterview: row.has_interview,
    membershipFees: row.membership_fees,
    membershipRequirements: row.membership_requirements,
  };
}

async function fetchAllClubs(): Promise<Club[]> {
  if (!supabase) throw new Error("Supabase isn't set up: VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY is missing.");
  const clubs: Club[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("rsos")
      .select(COLUMNS)
      .order("name")
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const rows = data as unknown as ClubRow[];
    clubs.push(...rows.map(toClub));
    if (rows.length < PAGE_SIZE) {
      // So the Shortlist, Home, and Schedule can find any club, not only the hand-checked ones.
      addToCatalog(clubs.map(clubToRso));
      return clubs;
    }
  }
}

// Shared across the app, so switching tabs doesn't download the clubs again.
let clubsPromise: Promise<Club[]> | null = null;

export type ClubsState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; clubs: Club[] };

/** Every club in the database, loaded once. `retry` tries again after an error. */
export function useClubs(): ClubsState & { retry: () => void } {
  const [state, setState] = useState<ClubsState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    clubsPromise ??= fetchAllClubs();
    clubsPromise.then(
      (clubs) => !cancelled && setState({ status: "ready", clubs }),
      (error: Error) => {
        clubsPromise = null;
        if (!cancelled) setState({ status: "error", message: error.message });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, retry };
}

interface SimilarityRow {
  slug: string;
  club_kind: ClubKind | null;
  major_similarity: number;
  hobby_similarity: number;
}

/**
 * The clubs closest in meaning to a student's major and hobbies, from their AI vectors (see the
 * quiz_similarities database function). About 300 rows, closest first.
 */
export async function fetchQuizSimilarities(majorVector: number[], hobbyVector: number[]): Promise<ClubSimilarity[]> {
  if (!supabase) throw new Error("Supabase isn't set up: VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY is missing.");
  const { data, error } = await supabase.rpc("quiz_similarities", {
    major_embedding: vectorText(majorVector),
    hobby_embedding: vectorText(hobbyVector),
  });
  if (error) throw new Error(error.message);
  return (data as SimilarityRow[]).map((row) => ({
    slug: row.slug,
    kind: row.club_kind,
    major: row.major_similarity,
    hobby: row.hobby_similarity,
  }));
}

/** Vectors are sent with 5 decimals: plenty for matching, and about half the upload. */
function vectorText(vector: number[]): string {
  return `[${vector.map((value) => value.toFixed(5)).join(",")}]`;
}

/** Where a shortlisted club ranks for the student's resume, and the resume line it connects to. */
export interface ResumeValueRow {
  slug: string;
  lineIndex: number;
  /** 0–1 among every club on campus for this resume (1 = the best fit). */
  percentile: number;
}

/**
 * How well each of `slugs` builds on a resume (see the resume_value database function). Only the
 * lines' vectors are sent, not the resume text.
 */
export async function fetchResumeValue(lineVectors: number[][], slugs: string[]): Promise<ResumeValueRow[]> {
  if (!supabase) throw new Error("Supabase isn't set up: VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY is missing.");
  const { data, error } = await supabase.rpc("resume_value", {
    line_embeddings: lineVectors.map(vectorText),
    club_slugs: slugs,
  });
  if (error) throw new Error(error.message);
  return (data as { slug: string; line_index: number; percentile: number }[]).map((row) => ({
    slug: row.slug,
    lineIndex: row.line_index,
    percentile: row.percentile,
  }));
}
