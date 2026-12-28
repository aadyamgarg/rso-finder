-- Reviews and Q&A in each club's pop-up. Both are anonymous: a student sees which reviews,
-- questions, and answers are their own (to edit or delete them), but never who wrote anyone else's.
-- A question can now get many answers from any signed-in student, instead of one answer column.

-- Reviews were readable by anyone with the writer's account id; now students read only their own
-- rows directly, and everyone's through club_discussion() below, which leaves the writer out.
drop policy "Anyone can read reviews" on public.reviews;
create policy "Students read their own reviews" on public.reviews
  for select to authenticated using (user_id = (select auth.uid()));

-- The single answer column is replaced by question_answers. Nothing used it, and it was empty.
drop view public.rso_questions;
drop policy "Students ask questions" on public.questions;
alter table public.questions drop column answer, drop column answered_at;
create policy "Students ask questions" on public.questions
  for insert to authenticated with check (user_id = (select auth.uid()));

create table public.question_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  answer text not null check (length(trim(answer)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index question_answers_question_id_idx on public.question_answers (question_id, created_at);
create index question_answers_user_id_idx on public.question_answers (user_id);

alter table public.question_answers enable row level security;

create policy "Students read their own answers" on public.question_answers
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students answer questions" on public.question_answers
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Students delete their own answers" on public.question_answers
  for delete to authenticated using (user_id = (select auth.uid()));

-- Everything the pop-up shows for one club, in one request: its database id (needed to post),
-- reviews newest first, and questions newest first with their answers oldest first.
-- "mine" marks the signed-in student's own rows. Runs with the owner's rights so it can read
-- everyone's rows, which is why it returns no account ids.
create function public.club_discussion(club_slug text)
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

revoke execute on function public.club_discussion(text) from public, anon;
grant execute on function public.club_discussion(text) to authenticated;
