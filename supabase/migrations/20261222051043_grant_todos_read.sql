-- Fix: grant read access required for the anon role (PostgREST).
grant usage on schema public to anon;
grant select on public.todos to anon;
