-- Some saved items are null on purpose: retaking the quiz clears the saved answers and results.
-- Allow that, so the account can store it the same way the browser does.
alter table public.student_data alter column value drop not null;
