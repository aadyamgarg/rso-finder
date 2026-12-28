-- Which of the quiz's three top-pick slots a club belongs to, and a function the quiz uses to
-- compare a student's major and hobbies against every club at once.
-- Both are filled by `npm run db:embed` (scripts/embed-clubs.ts), not by the seed.

alter table public.rsos
  add column club_kind text check (club_kind in ('career', 'project', 'social'));

comment on column public.rsos.club_kind is
  'Quiz slot: career (builds skills for a major or career), project (members build something as a team), or social (hobby, creative, or social).';

-- How close every club is in meaning to the student's major and to their hobbies. Returns every
-- club with an embedding (about 1,175 small rows), so the app can combine these with the rest of
-- the quiz answers. A null vector (no hobbies picked, say) gives null similarities.
create function public.quiz_similarities(
  major_embedding extensions.vector(384),
  hobby_embedding extensions.vector(384)
)
returns table (slug text, club_kind text, major_similarity double precision, hobby_similarity double precision)
language sql
stable
set search_path = ''
as $$
  select
    r.slug,
    r.club_kind,
    1 - (r.embedding operator(extensions.<=>) major_embedding),
    1 - (r.embedding operator(extensions.<=>) hobby_embedding)
  from public.rsos r
  where r.embedding is not null;
$$;

grant execute on function public.quiz_similarities(extensions.vector, extensions.vector) to anon, authenticated;
