-- Persist Pixazo polling URL and detailed provider error fields for the job UI.
alter table public.video_jobs
 add column if not exists error_code text,
 add column if not exists polling_url text,
 add column if not exists provider_status text;
