-- A student deletes their own account from Profile, and everything in it goes with it: their saved data,
-- reviews, questions (and the answers under them), answers, votes, reports they filed, and guideline
-- agreement all reference auth.users with `on delete cascade`. Reports *about* their posts point at the
-- posts without a foreign key, so they are removed here first.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'Sign in to delete your account.';
  end if;

  delete from public.reports
  where (target_type = 'review' and target_id in (select id from public.reviews where user_id = me))
     or (target_type = 'question' and target_id in (select id from public.questions where user_id = me))
     or (target_type = 'answer' and target_id in (
          select a.id from public.question_answers a
          where a.user_id = me or a.question_id in (select id from public.questions where user_id = me)));

  delete from auth.users where id = me;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
