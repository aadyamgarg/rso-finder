-- Keeping reviews and Q&A friendly: community guidelines students agree to before their first post,
-- reports on any post, and a moderation queue where moderators hide posts or dismiss reports.
-- Nobody, moderators included, is shown who wrote a post that was posted anonymously.

-- ─── Moderators ───────────────────────────────────────────────────────────────
-- Added by hand in the database (see docs/development.md); students can't read or change this table.
create table public.moderators (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.moderators enable row level security;
revoke all on public.moderators from anon, authenticated;

create function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.moderators m where m.user_id = (select auth.uid()));
$$;
revoke execute on function public.is_moderator() from public, anon;
grant execute on function public.is_moderator() to authenticated;

-- ─── Community guidelines ─────────────────────────────────────────────────────
create table public.guideline_agreements (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  agreed_at timestamptz not null default now()
);
alter table public.guideline_agreements enable row level security;
revoke all on public.guideline_agreements from anon, authenticated;
grant select, insert (user_id) on public.guideline_agreements to authenticated;
create policy "Students see their own agreement" on public.guideline_agreements
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students agree for themselves" on public.guideline_agreements
  for insert to authenticated with check (user_id = (select auth.uid()));

-- Posting needs the agreement, checked by the database rather than only the app.
create function public.agreed_to_guidelines()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.guideline_agreements g where g.user_id = (select auth.uid()));
$$;
revoke execute on function public.agreed_to_guidelines() from public, anon;
grant execute on function public.agreed_to_guidelines() to authenticated;

drop policy "Students write their own reviews" on public.reviews;
create policy "Students write their own reviews" on public.reviews
  for insert to authenticated with check (user_id = (select auth.uid()) and (select public.agreed_to_guidelines()));
drop policy "Students ask questions" on public.questions;
create policy "Students ask questions" on public.questions
  for insert to authenticated with check (user_id = (select auth.uid()) and (select public.agreed_to_guidelines()));
drop policy "Students answer questions" on public.question_answers;
create policy "Students answer questions" on public.question_answers
  for insert to authenticated with check (user_id = (select auth.uid()) and (select public.agreed_to_guidelines()));

-- ─── Hiding ───────────────────────────────────────────────────────────────────
-- Set only by moderate_post() below; students' update permissions don't include it.
alter table public.reviews add column hidden_at timestamptz;
alter table public.questions add column hidden_at timestamptz;
alter table public.question_answers add column hidden_at timestamptz;

-- ─── Reports ──────────────────────────────────────────────────────────────────
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null check (target_type in ('review', 'question', 'answer')),
  target_id uuid not null,
  reason text not null check (reason in ('inappropriate', 'spam', 'misleading', 'abusive', 'other')),
  details text not null default '' check (length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'dismissed', 'hidden')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (reporter_id, target_type, target_id)  -- one report per student per post
);
create index reports_open_idx on public.reports (target_type, target_id) where status = 'open';
alter table public.reports enable row level security;
-- No direct access: students report through report_post(), moderators read through the queue.
revoke all on public.reports from anon, authenticated;

/** The account that wrote a post, or null if the post doesn't exist (or is already hidden). */
create function public.post_writer(kind text, post_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case kind
    when 'review' then (select user_id from public.reviews where id = post_id and hidden_at is null)
    when 'question' then (select user_id from public.questions where id = post_id and hidden_at is null)
    when 'answer' then (select user_id from public.question_answers where id = post_id and hidden_at is null)
  end;
$$;
revoke execute on function public.post_writer(text, uuid) from public, anon, authenticated;

create function public.report_post(kind text, post_id uuid, report_reason text, report_details text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  writer uuid := public.post_writer(kind, post_id);
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in to report a post.';
  end if;
  if writer is null then
    raise exception 'That post no longer exists.';
  end if;
  if writer = (select auth.uid()) then
    raise exception 'You can''t report your own post. You can edit or delete it instead.';
  end if;
  insert into public.reports (reporter_id, target_type, target_id, reason, details)
  values ((select auth.uid()), kind, post_id, report_reason, coalesce(trim(report_details), ''));
exception
  when unique_violation then
    raise exception 'You''ve already reported this post. A moderator will take a look.';
end;
$$;
revoke execute on function public.report_post(text, uuid, text, text) from public, anon;
grant execute on function public.report_post(text, uuid, text, text) to authenticated;

-- ─── Moderation ───────────────────────────────────────────────────────────────
-- Posts with open reports, and hidden posts (so a mistake can be undone). Each shows the club,
-- the text, the public author label ("Anonymous student" when anonymous), and the reasons given,
-- but never who wrote or reported it.
create function public.moderation_queue()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_moderator() then
    raise exception 'Only moderators can see reports.';
  end if;
  return coalesce((
    select jsonb_agg(item order by (item ->> 'hidden')::boolean, item ->> 'reported_at' desc)
    from (
      select jsonb_build_object(
        'type', p.kind, 'id', p.id, 'club', c.name, 'text', p.body, 'context', p.context,
        'author', case when p.show_name then public.review_author_name(p.user_id) end,
        'created_at', p.created_at, 'hidden', p.hidden_at is not null,
        'reported_at', (select max(x.created_at) from public.reports x where x.target_type = p.kind and x.target_id = p.id),
        'reports', coalesce((
          select jsonb_agg(jsonb_build_object('reason', x.reason, 'details', x.details, 'created_at', x.created_at)
            order by x.created_at)
          from public.reports x where x.target_type = p.kind and x.target_id = p.id and x.status = 'open'
        ), '[]'::jsonb)
      ) as item
      from (
        select 'review' as kind, v.id, v.rso_id, v.review_text as body, null::text as context, v.show_name,
          v.user_id, v.created_at, v.hidden_at
        from public.reviews v
        union all
        select 'question', q.id, q.rso_id, q.question, null, q.show_name, q.user_id, q.created_at, q.hidden_at
        from public.questions q
        union all
        select 'answer', a.id, q.rso_id, a.answer, q.question, a.show_name, a.user_id, a.created_at, a.hidden_at
        from public.question_answers a join public.questions q on q.id = a.question_id
      ) p
      join public.rsos c on c.id = p.rso_id
      where p.hidden_at is not null
        or exists (select 1 from public.reports x where x.target_type = p.kind and x.target_id = p.id and x.status = 'open')
    ) items
  ), '[]'::jsonb);
end;
$$;
revoke execute on function public.moderation_queue() from public, anon;
grant execute on function public.moderation_queue() to authenticated;

-- hide: takes the post down and closes its reports. dismiss: keeps it up and closes its reports.
-- restore: puts a hidden post back up.
create function public.moderate_post(kind text, post_id uuid, action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  hidden timestamptz := case action when 'hide' then now() end;
begin
  if not public.is_moderator() then
    raise exception 'Only moderators can do that.';
  end if;
  if action not in ('hide', 'dismiss', 'restore') then
    raise exception 'Unknown moderation action %', action;
  end if;
  if action in ('hide', 'restore') then
    case kind
      when 'review' then update public.reviews set hidden_at = hidden where id = post_id;
      when 'question' then update public.questions set hidden_at = hidden where id = post_id;
      when 'answer' then update public.question_answers set hidden_at = hidden where id = post_id;
      else raise exception 'Unknown post type %', kind;
    end case;
  end if;
  if action in ('hide', 'dismiss') then
    update public.reports set status = case action when 'hide' then 'hidden' else 'dismissed' end, reviewed_at = now()
    where target_type = kind and target_id = post_id and status = 'open';
  end if;
end;
$$;
revoke execute on function public.moderate_post(text, uuid, text) from public, anon;
grant execute on function public.moderate_post(text, uuid, text) to authenticated;

-- ─── What the pop-up shows: now without hidden posts, and with what the viewer reported ───────
create or replace function public.club_discussion(club_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'rso_id', r.id,
    'agreed_guidelines', public.agreed_to_guidelines(),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id, 'rating', v.rating, 'text', v.review_text,
        'social', v.social_rating, 'learning', v.learning_rating,
        'inclusivity', v.inclusivity_rating, 'workload', v.workload,
        'show_name', v.show_name,
        'author', case when v.show_name then public.review_author_name(v.user_id) end,
        'helpful', (select count(*) from public.review_helpful_votes h where h.review_id = v.id),
        'voted', exists (
          select 1 from public.review_helpful_votes h
          where h.review_id = v.id and h.user_id = (select auth.uid())
        ),
        'reported', exists (
          select 1 from public.reports x
          where x.target_type = 'review' and x.target_id = v.id and x.reporter_id = (select auth.uid())
        ),
        'created_at', v.created_at, 'updated_at', v.updated_at,
        'mine', v.user_id = (select auth.uid())
      ) order by v.created_at desc)
      from public.reviews v where v.rso_id = r.id and v.hidden_at is null
    ), '[]'::jsonb),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'question', q.question, 'show_name', q.show_name,
        'author', case when q.show_name then public.review_author_name(q.user_id) end,
        'reported', exists (
          select 1 from public.reports x
          where x.target_type = 'question' and x.target_id = q.id and x.reporter_id = (select auth.uid())
        ),
        'created_at', q.created_at, 'updated_at', q.updated_at,
        'mine', q.user_id = (select auth.uid()),
        'answers', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', a.id, 'answer', a.answer, 'show_name', a.show_name,
            'author', case when a.show_name then public.review_author_name(a.user_id) end,
            'helpful', (select count(*) from public.answer_helpful_votes h where h.answer_id = a.id),
            'voted', exists (
              select 1 from public.answer_helpful_votes h
              where h.answer_id = a.id and h.user_id = (select auth.uid())
            ),
            'reported', exists (
              select 1 from public.reports x
              where x.target_type = 'answer' and x.target_id = a.id and x.reporter_id = (select auth.uid())
            ),
            'created_at', a.created_at, 'updated_at', a.updated_at,
            'mine', a.user_id = (select auth.uid())
          ) order by a.created_at)
          from public.question_answers a where a.question_id = q.id and a.hidden_at is null
        ), '[]'::jsonb)
      ) order by q.created_at desc)
      from public.questions q where q.rso_id = r.id and q.hidden_at is null
    ), '[]'::jsonb)
  )
  from public.rsos r
  where r.slug = club_slug;
$$;
