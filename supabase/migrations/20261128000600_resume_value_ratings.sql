-- The resume moves from its own tab into the student's profile: its lines and their AI fingerprints
-- are saved to the account (only the student can read them, like the rest of student_data), and each
-- shortlisted club gets a "resume value" rating from them.

alter table public.student_data drop constraint student_data_key_check;
alter table public.student_data add constraint student_data_key_check
  check (key in ('profile', 'shortlist', 'classes', 'answers', 'quiz-results', 'resume'));

-- How well each of `club_slugs` builds on a resume. For every club on campus, its best resume line is
-- the one it stands out most for (closeness to the line minus that line's average closeness to all
-- clubs, as the old Resume tab did); percentile then places the club among all clubs for this resume
-- (1 = the best fit on campus, 0 = the worst), so ratings mean the same thing for any resume.
create function public.resume_value(line_embeddings text[], club_slugs text[])
returns table (slug text, line_index integer, score double precision, percentile double precision)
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
  best_line as (
    select distinct on (s.slug) s.slug, s.line_index, s.similarity - a.average as score
    from similarities s
    join line_averages a using (line_index)
    order by s.slug, s.similarity - a.average desc
  ),
  ranked as (
    select b.slug, b.line_index, b.score, percent_rank() over (order by b.score) as percentile
    from best_line b
  )
  select ranked.slug, ranked.line_index, ranked.score, ranked.percentile
  from ranked
  where ranked.slug = any(club_slugs[1:200]);
$$;

revoke execute on function public.resume_value(text[], text[]) from public, anon;
grant execute on function public.resume_value(text[], text[]) to authenticated;

-- The Resume tab's top-5 search is gone; nothing calls it any more.
drop function if exists public.resume_matches(text[], integer);
