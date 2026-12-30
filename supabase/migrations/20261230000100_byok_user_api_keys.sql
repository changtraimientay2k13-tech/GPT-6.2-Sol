-- BYOK: per-user provider API keys stored encrypted on the server.
create table if not exists public.user_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  encrypted_key text not null,
  key_mask text,
  base_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);
create index if not exists user_api_keys_user_active_idx on public.user_api_keys(user_id, is_active, updated_at desc);
alter table public.user_api_keys enable row level security;

alter table public.video_jobs
  add column if not exists byok_provider text,
  add column if not exists byok_key_id uuid references public.user_api_keys(id) on delete set null;
