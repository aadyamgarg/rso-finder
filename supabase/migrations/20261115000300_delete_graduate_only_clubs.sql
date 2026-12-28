-- The owner chose (2026-11-15) to delete clubs only graduate, law, medical, or veterinary school students
-- can join, so they can't be found anywhere in the app. The seed no longer adds them
-- (scripts/build-seed.ts skips them using src/lib/graduateClubs.ts). Deleting a club also deletes its
-- tags, events, saves, reviews, and questions (on delete cascade); none had saves, reviews, or questions.

delete from public.rsos where graduate_only;

-- The quiz function no longer needs to skip them, and the column is no longer needed.
create or replace function public.quiz_similarities(
  major_embedding extensions.vector(384),
  hobby_embedding extensions.vector(384),
  match_count integer default 300
)
returns table (slug text, club_kind text, major_similarity double precision, hobby_similarity double precision)
language sql
stable
set search_path = ''
as $$
  select slug, club_kind, major_similarity, hobby_similarity
  from (
    select
      r.slug,
      r.club_kind,
      1 - (r.embedding operator(extensions.<=>) major_embedding) as major_similarity,
      1 - (r.embedding operator(extensions.<=>) hobby_embedding) as hobby_similarity
    from public.rsos r
    where r.embedding is not null
  ) scored
  order by greatest(coalesce(major_similarity, -1), coalesce(hobby_similarity, -1)) desc, slug
  limit least(greatest(match_count, 1), 1000);
$$;

alter table public.rsos drop column graduate_only;
