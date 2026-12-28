-- Richer reviews: optional aspect ratings, posting with your name, and "Helpful" votes.

-- Social environment, learning opportunities, and inclusivity are 1–5 stars (higher is better).
-- Workload is a scale from 1 (light) to 5 (heavy), not a score, so a demanding club doesn't look bad.
-- show_name: the review shows "First name · Year", looked up from the writer's profile when it's
-- read, so nobody can post under someone else's name and a renamed profile updates old reviews.
alter table public.reviews
  add column social_rating smallint check (social_rating between 1 and 5),
  add column learning_rating smallint check (learning_rating between 1 and 5),
  add column inclusivity_rating smallint check (inclusivity_rating between 1 and 5),
  add column workload smallint check (workload between 1 and 5),
  add column show_name boolean not null default false;

-- One vote per student per review; voting again removes it. Students can't vote on their own review.
create table public.review_helpful_votes (
  review_id uuid not null references public.reviews (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);

create index review_helpful_votes_user_id_idx on public.review_helpful_votes (user_id);

alter table public.review_helpful_votes enable row level security;

create policy "Students see their own votes" on public.review_helpful_votes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students vote on others' reviews" on public.review_helpful_votes
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and not exists (
      select 1 from public.reviews r where r.id = review_id and r.user_id = (select auth.uid())
    )
  );
create policy "Students take back their own votes" on public.review_helpful_votes
  for delete to authenticated using (user_id = (select auth.uid()));

-- "Jordan · Sophomore": the first word of the profile name (or the sign-up name), plus the
-- profile's year when set. null when the student has no name anywhere, shown as anonymous.
create function public.review_author_name(writer uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with source as (
    select
      coalesce(
        nullif(split_part(trim(p.value ->> 'name'), ' ', 1), ''),
        nullif(split_part(trim(u.raw_user_meta_data ->> 'name'), ' ', 1), '')
      ) as first_name,
      nullif(trim(p.value ->> 'year'), '') as year
    from auth.users u
    left join public.student_data p on p.user_id = u.id and p.key = 'profile'
    where u.id = writer
  )
  select case
    when first_name is null then null
    when year is null then left(first_name, 40)
    else left(first_name, 40) || ' · ' || left(year, 30)
  end
  from source;
$$;

revoke execute on function public.review_author_name(uuid) from public, anon, authenticated;

create or replace function public.club_discussion(club_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'rso_id', r.id,
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id, 'rating', v.rating, 'text', v.review_text,
        'social', v.social_rating, 'learning', v.learning_rating,
        'inclusivity', v.inclusivity_rating, 'workload', v.workload,
        'show_name', v.show_name,
        'author', case when v.show_name then public.review_author_name(v.user_id) end,
        'helpful', (select count(*) from public.review_helpful_votes h where h.review_id = v.id),
        'voted', exists (
          select 1 from public.review_helpful_votes h
          where h.review_id = v.id and h.user_id = (select auth.uid())
        ),
        'created_at', v.created_at, 'updated_at', v.updated_at,
        'mine', v.user_id = (select auth.uid())
      ) order by v.created_at desc)
      from public.reviews v where v.rso_id = r.id
    ), '[]'::jsonb),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'question', q.question, 'created_at', q.created_at,
        'mine', q.user_id = (select auth.uid()),
        'answers', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', a.id, 'answer', a.answer, 'created_at', a.created_at,
            'mine', a.user_id = (select auth.uid())
          ) order by a.created_at)
          from public.question_answers a where a.question_id = q.id
        ), '[]'::jsonb)
      ) order by q.created_at desc)
      from public.questions q where q.rso_id = r.id
    ), '[]'::jsonb)
  )
  from public.rsos r
  where r.slug = club_slug;
$$;
