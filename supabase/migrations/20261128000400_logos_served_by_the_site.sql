-- Hand-checked logos are saved in the site itself (public/club-logos/), since some clubs' own image
-- links expire. Their address is a path on the site, like /club-logos/eco-illini-supermileage.png.
-- The rule still refuses anything else that isn't a web address (for example javascript: links).
alter table public.rsos drop constraint rsos_logo_url_check;
alter table public.rsos add constraint rsos_logo_url_check
  check (logo_url ~ '^https?://' or logo_url ~ '^/club-logos/[a-z0-9-]+\.png$');
