-- The Unfolding — session storage
-- Anonymous, id-based (no auth). Client generates uuid and keeps it in localStorage.

create extension if not exists "pgcrypto";

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  profile jsonb not null,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists sessions_updated_at_idx
  on public.sessions (updated_at desc);

-- RLS: deny all public access. The /api/session function uses the secret key
-- (service role) which bypasses RLS. Never expose the secret key to the client.
alter table public.sessions enable row level security;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists sessions_set_updated_at on public.sessions;
create trigger sessions_set_updated_at
  before update on public.sessions
  for each row execute function public.set_updated_at();
