-- Sellout database setup. Paste into Supabase > SQL Editor and press Run.
-- Safe to run more than once.

create table if not exists public.sellout_rooms (
  code text primary key,
  version integer not null,
  data jsonb not null,
  expires_at timestamptz not null
);

create table if not exists public.sellout_rate_limits (
  bucket text primary key,
  hits integer not null,
  resets_at timestamptz not null
);

-- Row level security with no policies: only the server's secret key can read
-- these tables. Rooms hold players' seat tokens, so this must stay on.
alter table public.sellout_rooms enable row level security;
alter table public.sellout_rate_limits enable row level security;

create or replace function public.sellout_hit(p_bucket text, p_window_seconds integer)
returns integer
language sql
set search_path = ''
as $$
  insert into public.sellout_rate_limits as r (bucket, hits, resets_at)
  values (p_bucket, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (bucket) do update set
    hits = case when r.resets_at <= now() then 1 else r.hits + 1 end,
    resets_at = case when r.resets_at <= now() then excluded.resets_at else r.resets_at end
  returning r.hits;
$$;

revoke all on table public.sellout_rooms, public.sellout_rate_limits from anon, authenticated;
revoke execute on function public.sellout_hit(text, integer) from public, anon, authenticated;
grant select, insert, update, delete on table public.sellout_rooms, public.sellout_rate_limits to service_role;
grant execute on function public.sellout_hit(text, integer) to service_role;
