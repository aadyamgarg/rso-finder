-- Marks clubs only graduate, law, medical, or veterinary school students can join (set by the seed,
-- from src/lib/graduateClubs.ts), so the quiz never suggests them to undergrads and Browse can hide them.

alter table public.rsos add column graduate_only boolean not null default false;

comment on column public.rsos.graduate_only is
  'True for clubs only graduate or professional school students can join. The quiz skips them; Browse hides them unless asked.';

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
    where r.embedding is not null and not r.graduate_only
  ) scored
  order by greatest(coalesce(major_similarity, -1), coalesce(hobby_similarity, -1)) desc, slug
  limit least(greatest(match_count, 1), 1000);
$$;
