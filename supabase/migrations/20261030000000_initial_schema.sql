-- RSO Finder's database: clubs, their tags and events, and each signed-in student's profile,
-- preferences, saved clubs, reviews, and questions.
--
-- Access rules (row level security):
--   * Anyone, signed in or not, can read clubs, tags, events, reviews, and questions (never who asked).
--   * A signed-in student can read and change only their own profile, preferences, saved clubs,
--     reviews, and questions.
--   * Nobody can change clubs, tags, or events from the website. They are loaded by the seed or
--     edited in the Supabase dashboard, which bypasses these rules.

create extension if not exists citext with schema extensions;   -- case-insensitive text (tag names, emails)
create extension if not exists pg_trgm with schema extensions;  -- fuzzy name search ("solr car" finds Solar Car)
create extension if not exists vector with schema extensions;   -- AI embeddings for semantic search

-- Keeps every updated_at column current without the website having to remember to set it.
create function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ─── Clubs ───────────────────────────────────────────────────────────────────

create table public.rsos (
  id uuid primary key default gen_random_uuid(),
  -- Short readable id used in links and by the app, e.g. "acm".
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- The group's id on OneIllinois, so re-importing updates the same row instead of adding a copy.
  oneillinois_id integer unique,
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  category text not null,
  website text check (website ~ '^https?://'),
  instagram text check (instagram ~ '^https?://'),
  linkedin text check (linkedin ~ '^https?://'),
  contact_email extensions.citext check (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  logo_url text check (logo_url ~ '^https?://'),

  -- Meeting schedule. Null means missing: OneIllinois doesn't list meeting times.
  meeting_day text check (meeting_day in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')),
  meeting_start time,
  meeting_end time,
  meeting_location text,
  -- The building's name in the campus map data, when the meeting place is a mapped building.
  meeting_building text,

  recruitment_status text not null default 'unknown'
    check (recruitment_status in ('open', 'rolling', 'closed', 'unknown')),
  application_link text check (application_link ~ '^https?://'),
  -- Matches the quiz's commitment levels.
  time_commitment text check (time_commitment in ('casual', 'moderate', 'serious')),
  -- How hard it is to get in: open to all, application needed, or interview/audition.
  selectivity text check (selectivity in ('open', 'moderate', 'selective')),
  -- True if any role needs an interview, audition, tryout, or evaluation.
  has_interview boolean,
  beginner_friendly boolean,
  membership_requirements text,
  membership_fees text,
  fun_fact text,
  fun_fact_source text check (fun_fact_source ~ '^https?://'),

  -- When a person last checked these details against the club's own pages.
  last_verified_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- For semantic search and AI recommendations: all-MiniLM-L6-v2 vectors, the same model the
  -- Resume tab runs, so a resume and a club can be compared directly.
  embedding extensions.vector(384),
  -- For keyword search, kept in step with the name and description automatically.
  search_text tsvector generated always as (
    setweight(to_tsvector('english', coalesce(name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'B')
  ) stored,

  check (meeting_end is null or meeting_start is null or meeting_end > meeting_start)
);

create index rsos_name_trgm_idx on public.rsos using gin (name extensions.gin_trgm_ops);
create index rsos_search_text_idx on public.rsos using gin (search_text);
create index rsos_category_idx on public.rsos (category);
create index rsos_recruitment_status_idx on public.rsos (recruitment_status);
create index rsos_meeting_day_idx on public.rsos (meeting_day);
create index rsos_embedding_idx on public.rsos using hnsw (embedding extensions.vector_cosine_ops);

create trigger rsos_set_updated_at before update on public.rsos
  for each row execute function public.set_updated_at();

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  -- citext makes "Technology" and "technology" the same name, so they can't both exist.
  name extensions.citext not null unique check (length(trim(name)) > 0),
  description text,
  created_at timestamptz not null default now()
);

create table public.rso_tags (
  rso_id uuid not null references public.rsos (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  primary key (rso_id, tag_id)  -- a club can't have the same tag twice
);

-- The primary key already finds a club's tags; this finds a tag's clubs.
create index rso_tags_tag_id_idx on public.rso_tags (tag_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  rso_id uuid not null references public.rsos (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text,
  event_type text not null default 'other'
    check (event_type in ('general_meeting', 'info_session', 'social', 'workshop', 'competition', 'service', 'performance', 'other')),
  registration_link text check (registration_link ~ '^https?://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create index events_rso_id_starts_at_idx on public.events (rso_id, starts_at);
create index events_starts_at_idx on public.events (starts_at);

create trigger events_set_updated_at before update on public.events
  for each row execute function public.set_updated_at();

-- ─── Students ────────────────────────────────────────────────────────────────

-- One row per signed-in student. The id is their Supabase Auth id, so signing in is what creates it.
create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  email extensions.citext not null unique,
  year_of_study text check (year_of_study in ('freshman', 'sophomore', 'junior', 'senior', 'graduate', 'other')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger users_set_updated_at before update on public.users
  for each row execute function public.set_updated_at();

-- Creates the profile row when someone signs up. Runs as the table owner, because the new student
-- isn't signed in yet at that moment.
create function public.create_profile_for_new_user() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, email, name)
  values (new.id, new.email, new.raw_user_meta_data ->> 'name');
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

-- What the student is looking for: the quiz answers and more, used to personalize matches.
create table public.user_preferences (
  user_id uuid primary key references public.users (id) on delete cascade,
  preferred_categories text[] not null default '{}',
  interests text[] not null default '{}',
  career_goals text[] not null default '{}',
  desired_community_type text
    check (desired_community_type in ('small_close_knit', 'large_social', 'professional', 'competitive', 'any')),
  time_commitment text check (time_commitment in ('casual', 'moderate', 'serious')),
  -- Free time by weekday, e.g. {"Monday": ["evening"], "Saturday": ["morning", "afternoon"]}.
  weekly_availability jsonb not null default '{}' check (jsonb_typeof(weekly_availability) = 'object'),
  -- The student's resume as a vector, for AI matching against rsos.embedding.
  resume_embedding extensions.vector(384),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger user_preferences_set_updated_at before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- The shortlist: clubs a student saved, and where their application stands.
create table public.saved_rsos (
  user_id uuid not null references public.users (id) on delete cascade,
  rso_id uuid not null references public.rsos (id) on delete cascade,
  saved_at timestamptz not null default now(),
  status text not null default 'interested'
    check (status in ('interested', 'applied', 'interview', 'joined', 'rejected')),
  deadline date,
  interview_date date,
  interview_time time,
  interview_done boolean not null default false,
  notes text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, rso_id)  -- a student can't save the same club twice
);

create index saved_rsos_rso_id_idx on public.saved_rsos (rso_id);

create trigger saved_rsos_set_updated_at before update on public.saved_rsos
  for each row execute function public.set_updated_at();

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  rso_id uuid not null references public.rsos (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  review_text text not null default '' check (length(review_text) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, rso_id)  -- one review per student per club; they edit it instead
);

create index reviews_rso_id_created_at_idx on public.reviews (rso_id, created_at desc);

create trigger reviews_set_updated_at before update on public.reviews
  for each row execute function public.set_updated_at();

-- Anonymous Q&A. Who asked is stored so the asker can edit or delete it, but is never shown:
-- everyone else reads questions through the rso_questions view below, which leaves user_id out.
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  rso_id uuid not null references public.rsos (id) on delete cascade,
  question text not null check (length(trim(question)) between 1 and 1000),
  answer text check (answer is null or length(trim(answer)) between 1 and 2000),
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index questions_rso_id_created_at_idx on public.questions (rso_id, created_at desc);
create index questions_user_id_idx on public.questions (user_id);

create trigger questions_set_updated_at before update on public.questions
  for each row execute function public.set_updated_at();

-- Runs with the view owner's rights so it can read every question, but exposes no asker.
create view public.rso_questions as
  select id, rso_id, question, answer, answered_at, created_at
  from public.questions;

grant select on public.rso_questions to anon, authenticated;

-- ─── Row level security ──────────────────────────────────────────────────────

alter table public.rsos enable row level security;
alter table public.tags enable row level security;
alter table public.rso_tags enable row level security;
alter table public.events enable row level security;
alter table public.users enable row level security;
alter table public.user_preferences enable row level security;
alter table public.saved_rsos enable row level security;
alter table public.reviews enable row level security;
alter table public.questions enable row level security;

create policy "Anyone can read clubs" on public.rsos for select using (true);
create policy "Anyone can read tags" on public.tags for select using (true);
create policy "Anyone can read club tags" on public.rso_tags for select using (true);
create policy "Anyone can read events" on public.events for select using (true);
create policy "Anyone can read reviews" on public.reviews for select using (true);

-- (select auth.uid()) is evaluated once per query instead of once per row.
create policy "Students read their own profile" on public.users
  for select to authenticated using (id = (select auth.uid()));
create policy "Students update their own profile" on public.users
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Students manage their own preferences" on public.user_preferences
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Students manage their own saved clubs" on public.saved_rsos
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Students write their own reviews" on public.reviews
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Students edit their own reviews" on public.reviews
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Students delete their own reviews" on public.reviews
  for delete to authenticated using (user_id = (select auth.uid()));

-- Students see their own questions here (everyone's are in rso_questions). They can ask and
-- delete, but not edit: editing could rewrite a question after it was answered, or fill in an answer.
create policy "Students read their own questions" on public.questions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students ask questions" on public.questions
  for insert to authenticated with check (user_id = (select auth.uid()) and answer is null and answered_at is null);
create policy "Students delete their own questions" on public.questions
  for delete to authenticated using (user_id = (select auth.uid()));

-- ─── Search ──────────────────────────────────────────────────────────────────

-- Clubs closest in meaning to a vector (from a resume, or a search box run through the same model).
create function public.match_rsos(query_embedding extensions.vector(384), match_count integer default 10)
returns table (id uuid, slug text, name text, similarity double precision)
language sql
stable
set search_path = ''
as $$
  select r.id, r.slug, r.name, 1 - (r.embedding operator(extensions.<=>) query_embedding) as similarity
  from public.rsos r
  where r.embedding is not null
  order by r.embedding operator(extensions.<=>) query_embedding
  limit least(greatest(match_count, 1), 50);
$$;
