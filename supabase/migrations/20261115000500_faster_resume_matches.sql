-- resume_matches hit Supabase's 3-second limit for public requests once a resume had about 40 lines
-- (a real resume failed). Postgres was converting each line's text to a vector again for every
-- club, and computing each distance twice. Now each line is converted once (a materialized CTE) and
-- each club-line distance is computed once.

create or replace function public.resume_matches(line_embeddings text[], match_count integer default 15)
returns table (slug text, line_index integer, similarity double precision)
language sql
stable
set search_path = ''
as $$
  with lines as materialized (
    select line::extensions.vector(384) as embedding, (position - 1)::integer as line_index
    from unnest(line_embeddings[1:120]) with ordinality as l(line, position)
  ),
  distances as (
    select r.slug, lines.line_index, r.embedding operator(extensions.<=>) lines.embedding as distance
    from public.rsos r
    cross join lines
    where r.embedding is not null
  ),
  best_line as (
    select distinct on (slug) slug, line_index, distance
    from distances
    order by slug, distance
  )
  select slug, line_index, 1 - distance
  from best_line
  order by distance, slug
  limit least(greatest(match_count, 1), 50);
$$;
