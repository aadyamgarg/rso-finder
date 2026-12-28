-- Replaces the original per-student tables (users, user_preferences, saved_rsos) with one table,
-- student_data, that stores each thing the app saves exactly as the app saves it in the browser:
-- the profile, the shortlist with its application tracking, classes, quiz answers, and quiz results.
-- The old tables were designed before the Profile tab, classes, and quiz results existed, and had no
-- place for most of them. They were empty when this ran (nobody had signed up yet).

-- reviews and questions pointed at public.users. Point them at the Supabase account instead, so
-- they keep working without the table.
alter table public.reviews drop constraint reviews_user_id_fkey;
alter table public.reviews
  add constraint reviews_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade;
alter table public.questions drop constraint questions_user_id_fkey;
alter table public.questions
  add constraint questions_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade;

drop trigger on_auth_user_created on auth.users;
drop function public.create_profile_for_new_user();
drop table public.saved_rsos;
drop table public.user_preferences;
drop table public.users;

-- One row per student per saved item. key is the name the app uses ("profile", "shortlist",
-- "classes", "answers", "quiz-results"); value is that item as JSON.
create table public.student_data (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null check (key in ('profile', 'shortlist', 'classes', 'answers', 'quiz-results')),
  value jsonb not null check (pg_column_size(value) <= 500000),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create trigger student_data_set_updated_at before update on public.student_data
  for each row execute function public.set_updated_at();

alter table public.student_data enable row level security;

-- A signed-in student can read and change only their own rows. Signed-out visitors see nothing.
create policy "Students manage their own data" on public.student_data
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
