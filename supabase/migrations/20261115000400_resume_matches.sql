-- The Resume tab's matching, for every club. The browser turns each resume line into a vector (the
-- resume text never leaves the computer); this finds, for each club, the line closest to it, and
-- returns the clubs whose closest line is closest of all. Scoring a club by its single best line
-- matched better than averaging lines (see src/lib/resumeMatch.ts).

create function public.resume_matches(line_embeddings text[], match_count integer default 15)
returns table (slug text, line_index integer, similarity double precision)
language sql
stable
set search_path = ''
as $$
  with lines as (
    select line::extensions.vector(384) as embedding, (position - 1)::integer as line_index
    from unnest(line_embeddings[1:120]) with ordinality as l(line, position)
  ),
  best_line as (
    select distinct on (r.slug)
      r.slug,
      lines.line_index,
      1 - (r.embedding operator(extensions.<=>) lines.embedding) as similarity
    from public.rsos r
    cross join lines
    where r.embedding is not null
    order by r.slug, r.embedding operator(extensions.<=>) lines.embedding
  )
  select slug, line_index, similarity
  from best_line
  order by similarity desc, slug
  limit least(greatest(match_count, 1), 50);
$$;

grant execute on function public.resume_matches(text[], integer) to anon, authenticated;
