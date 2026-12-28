-- The stand-out scoring (previous migration) timed out again for long resumes: averaging each line
-- with a window function added a second sort over every club-line pair. Now the closeness numbers
-- are computed once (materialized) and each line's average comes from a plain grouped total.

create or replace function public.resume_matches(line_embeddings text[], match_count integer default 15)
returns table (slug text, line_index integer, similarity double precision, score double precision)
language sql
stable
set search_path = ''
as $$
  with lines as materialized (
    select line::extensions.vector(384) as embedding, (position - 1)::integer as line_index
    from unnest(line_embeddings[1:120]) with ordinality as l(line, position)
  ),
  similarities as materialized (
    select r.slug, lines.line_index, 1 - (r.embedding operator(extensions.<=>) lines.embedding) as similarity
    from public.rsos r
    cross join lines
    where r.embedding is not null
  ),
  line_averages as (
    select line_index, avg(similarity) as average from similarities group by line_index
  ),
  scored as (
    select s.slug, s.line_index, s.similarity, s.similarity - a.average as score
    from similarities s
    join line_averages a using (line_index)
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

