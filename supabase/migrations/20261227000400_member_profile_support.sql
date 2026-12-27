-- Member profile, avatar storage, preferences, and support inbox.
-- Additive migration: does not modify wallet balances, deposits, or video jobs.

alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists preferences jsonb not null default '{"email_notifications": true}'::jsonb;

create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('support','bug_report')),
  subject text not null check (char_length(subject) between 3 and 160),
  message text not null check (char_length(message) between 10 and 5000),
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  created_at timestamptz not null default now()
);
create index if not exists support_requests_user_created_idx
  on public.support_requests(user_id, created_at desc);
alter table public.support_requests enable row level security;
-- No client insert/read policy: requests are accepted through the authenticated server API.
-- Service role is used only after verifying the caller's access token.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars','avatars',true,2097152,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true, file_size_limit=2097152,
  allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists "Users can upload own avatar" on storage.objects;
create policy "Users can upload own avatar" on storage.objects
  for insert to authenticated with check (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Users can update own avatar" on storage.objects;
create policy "Users can update own avatar" on storage.objects
  for update to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text)
  with check (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Public can view avatars" on storage.objects;
create policy "Public can view avatars" on storage.objects
  for select to public using (bucket_id='avatars');
