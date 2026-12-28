-- Q&A as a student community: questions and answers can carry the writer's name (or stay
-- anonymous), their writers can edit them, and answers get "Helpful" votes like reviews.
-- Also locks down what students can change, so nobody can move a post or change who wrote it.

alter table public.questions
  add column show_name boolean not null default false;

alter table public.question_answers
  add column show_name boolean not null default false,
  add column updated_at timestamptz not null default now();

create trigger question_answers_set_updated_at before update on public.question_answers
  for each row execute function public.set_updated_at();

create policy "Students edit their own questions" on public.questions
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Students edit their own answers" on public.question_answers
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- One vote per student per answer; voting again removes it. No voting on your own answer.
create table public.answer_helpful_votes (
  answer_id uuid not null references public.question_answers (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (answer_id, user_id)
);

create index answer_helpful_votes_user_id_idx on public.answer_helpful_votes (user_id);

alter table public.answer_helpful_votes enable row level security;

create policy "Students see their own answer votes" on public.answer_helpful_votes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students vote on others' answers" on public.answer_helpful_votes
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and not exists (
      select 1 from public.question_answers a where a.id = answer_id and a.user_id = (select auth.uid())
    )
  );
create policy "Students take back their own answer votes" on public.answer_helpful_votes
  for delete to authenticated using (user_id = (select auth.uid()));

-- ─── What each role may do at all (row level security then decides which rows) ────────────────
-- Supabase grants every table privilege to both roles by default. Signed-out visitors get nothing
-- here, and signed-in students can only update the text, ratings, and name choice: never who
-- wrote a post, which club or question it belongs to, or its timestamps.
revoke all on public.reviews, public.questions, public.question_answers,
  public.review_helpful_votes, public.answer_helpful_votes from anon, authenticated;

grant select, insert, delete on public.reviews, public.questions, public.question_answers,
  public.review_helpful_votes, public.answer_helpful_votes to authenticated;

grant update (rating, review_text, social_rating, learning_rating, inclusivity_rating, workload, show_name)
  on public.reviews to authenticated;
grant update (question, show_name) on public.questions to authenticated;
grant update (answer, show_name) on public.question_answers to authenticated;

-- ─── Everything the pop-up shows ──────────────────────────────────────────────────────────────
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
        'id', q.id, 'question', q.question, 'show_name', q.show_name,
        'author', case when q.show_name then public.review_author_name(q.user_id) end,
        'created_at', q.created_at, 'updated_at', q.updated_at,
        'mine', q.user_id = (select auth.uid()),
        'answers', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', a.id, 'answer', a.answer, 'show_name', a.show_name,
            'author', case when a.show_name then public.review_author_name(a.user_id) end,
            'helpful', (select count(*) from public.answer_helpful_votes h where h.answer_id = a.id),
            'voted', exists (
              select 1 from public.answer_helpful_votes h
              where h.answer_id = a.id and h.user_id = (select auth.uid())
            ),
            'created_at', a.created_at, 'updated_at', a.updated_at,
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
