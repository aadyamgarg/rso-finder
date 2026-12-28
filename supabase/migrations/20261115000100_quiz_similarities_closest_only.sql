-- quiz_similarities returned every club, but Supabase's API returns at most 1,000 rows, so 175
-- clubs were silently left out. Return only the clubs closest to the student's major or hobbies,
-- closest first; a few hundred is plenty for three top picks and a "more" list.

drop function public.quiz_similarities(extensions.vector, extensions.vector);

create function public.quiz_similarities(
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

grant execute on function public.quiz_similarities(extensions.vector, extensions.vector, integer) to anon, authenticated;
