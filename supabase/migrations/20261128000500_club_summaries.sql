-- Fuller descriptions for clubs whose OneIllinois text is too short to match well, written from the
-- club's own pages and other sources (data/club-summaries.json). The club's own text stays in
-- description; the site shows the summary instead, marked as one, with the sources it came from.
alter table public.rsos
  add column summary text check (summary is null or length(trim(summary)) between 1 and 1200),
  add column summary_sources text[] check (summary_sources is null or cardinality(summary_sources) between 1 and 6);
