create table if not exists public.member_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_key text not null,
  device_name text not null,
  user_agent text,
  platform text,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique(user_id, device_key)
);
create index if not exists member_devices_last_seen_idx on public.member_devices(last_seen_at desc);
alter table public.member_devices enable row level security;
revoke all on public.member_devices from anon, authenticated;
