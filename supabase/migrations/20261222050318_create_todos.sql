-- Demo table to verify the Supabase connection (created by setup).
-- Safe to drop after the connection check.
create table if not exists public.todos (
  id bigint primary key generated always as identity,
  title text not null,
  created_at timestamptz not null default now()
);

insert into public.todos (title)
values ('Hello from Supabase');

-- Enable Row Level Security
alter table public.todos enable row level security;

-- Allow anyone (anon) to read todos
create policy "public can read todos"
on public.todos
for select
to anon
using (true);
