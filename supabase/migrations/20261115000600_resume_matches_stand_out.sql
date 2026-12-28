-- A real resume was matched on lines like its school name and graduation date, which are a
-- little close to nearly every club (most club descriptions mention UIUC). Now each club-line pair is
-- scored by how much that club stands out for the line: its closeness minus the line's average
-- closeness to all clubs. A line that's equally close to everything counts for little; a robotics
-- line still picks out robotics teams. Tried on a stand-in resume on 2026-11-15: raw closeness gave
-- Traveling Illini and similar; stand-out scoring gave robotics, AI, and medical-tech clubs.

drop function public.resume_matches(text[], integer);

create function public.resume_matches(line_embeddings text[], match_count integer default 15)
returns table (slug text, line_index integer, similarity double precision, score double precision)
language sql
stable
set search_path = ''
as $$
  with lines as materialized (
    select line::extensions.vector(384) as embedding, (position - 1)::integer as line_index
    from unnest(line_embeddings[1:120]) with ordinality as l(line, position)
  ),
  similarities as (
    select r.slug, lines.line_index, 1 - (r.embedding operator(extensions.<=>) lines.embedding) as similarity
    from public.rsos r
    cross join lines
    where r.embedding is not null
  ),
  scored as (
    select slug, line_index, similarity, similarity - avg(similarity) over (partition by line_index) as score
    from similarities
  ),
  best_line as (
    select distinct on (slug) slug, line_index, similarity, score
    from scored
    order by slug, score desc
  )
  select slug, line_index, similarity, score
  from best_line
  order by score desc, slug
  limit least(greatest(match_count, 1), 50);
$$;

grant execute on function public.resume_matches(text[], integer) to anon, authenticated;
