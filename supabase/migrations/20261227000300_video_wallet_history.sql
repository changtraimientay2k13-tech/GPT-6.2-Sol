-- Persistent video history and atomic Token reservation.
create table if not exists public.video_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_key uuid not null unique,
  provider_job_id text unique,
  model text not null,
  prompt text not null,
  status text not null default 'submitting',
  cost_vnd bigint not null check (cost_vnd > 0),
  token_cost bigint not null check (token_cost > 0),
  video_url text,
  error_message text,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists video_jobs_user_created_idx on public.video_jobs(user_id, created_at desc);
alter table public.video_jobs enable row level security;

create or replace function public.reserve_video_tokens(
  p_user_id uuid, p_request_key uuid, p_model text, p_prompt text,
  p_cost_vnd bigint, p_token_cost bigint
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_wallet public.wallets%rowtype; v_job public.video_jobs%rowtype;
begin
  select * into v_job from public.video_jobs where request_key=p_request_key;
  if found then
    if v_job.user_id <> p_user_id then return jsonb_build_object('status','conflict'); end if;
    return jsonb_build_object('status','duplicate','job_id',v_job.id,'provider_job_id',v_job.provider_job_id,'job_status',v_job.status,'token_cost',v_job.token_cost);
  end if;
  select * into v_wallet from public.wallets where user_id=p_user_id for update;
  if not found then return jsonb_build_object('status','no_wallet'); end if;
  if v_wallet.token_balance < p_token_cost then
    return jsonb_build_object('status','insufficient','token_balance',v_wallet.token_balance);
  end if;
  update public.wallets set token_balance=token_balance-p_token_cost,
    balance_vnd=greatest(0,balance_vnd-p_cost_vnd), updated_at=now()
    where user_id=p_user_id;
  insert into public.video_jobs(user_id,request_key,model,prompt,status,cost_vnd,token_cost)
    values(p_user_id,p_request_key,p_model,p_prompt,'submitting',p_cost_vnd,p_token_cost)
    returning * into v_job;
  insert into public.wallet_transactions(user_id,amount_vnd,transaction_type,description)
    values(p_user_id,-p_cost_vnd,'video_generation','Tạo video: '||p_model||' ('||p_token_cost||' Token)');
  return jsonb_build_object('status','reserved','job_id',v_job.id,'token_cost',p_token_cost);
end; $$;

create or replace function public.finish_video_submission(
  p_request_key uuid, p_provider_job_id text, p_status text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_job public.video_jobs%rowtype;
begin
  update public.video_jobs set provider_job_id=p_provider_job_id,status=p_status,updated_at=now()
    where request_key=p_request_key and status='submitting' returning * into v_job;
  if not found then return jsonb_build_object('status','not_found_or_finalized'); end if;
  return jsonb_build_object('status','updated','job_id',v_job.id);
end; $$;

create or replace function public.refund_video_reservation(
  p_request_key uuid, p_reason text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_job public.video_jobs%rowtype;
begin
  select * into v_job from public.video_jobs where request_key=p_request_key for update;
  if not found then return jsonb_build_object('status','not_found'); end if;
  if v_job.status <> 'submitting' then return jsonb_build_object('status','not_refundable'); end if;
  update public.wallets set token_balance=token_balance+v_job.token_cost,
    balance_vnd=balance_vnd+v_job.cost_vnd,updated_at=now() where user_id=v_job.user_id;
  insert into public.wallet_transactions(user_id,amount_vnd,transaction_type,description)
    values(v_job.user_id,v_job.cost_vnd,'video_refund','Hoàn Token do lỗi gửi video: '||v_job.model);
  update public.video_jobs set status='failed',error_message=left(p_reason,500),updated_at=now() where id=v_job.id;
  return jsonb_build_object('status','refunded');
end; $$;

revoke all on function public.reserve_video_tokens(uuid,uuid,text,text,bigint,bigint) from public,anon,authenticated;
revoke all on function public.finish_video_submission(uuid,text,text) from public,anon,authenticated;
revoke all on function public.refund_video_reservation(uuid,text) from public,anon,authenticated;
grant execute on function public.reserve_video_tokens(uuid,uuid,text,text,bigint,bigint) to service_role;
grant execute on function public.finish_video_submission(uuid,text,text) to service_role;
grant execute on function public.refund_video_reservation(uuid,text) to service_role;

create or replace function public.refund_failed_video_job(
  p_provider_job_id text, p_reason text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_job public.video_jobs%rowtype;
begin
  select * into v_job from public.video_jobs where provider_job_id=p_provider_job_id for update;
  if not found then return jsonb_build_object('status','not_found'); end if;
  if lower(v_job.status) not in ('failed','error','cancelled') then return jsonb_build_object('status','not_failed'); end if;
  if v_job.refunded_at is not null then return jsonb_build_object('status','already_refunded'); end if;
  update public.wallets set token_balance=token_balance+v_job.token_cost,
    balance_vnd=balance_vnd+v_job.cost_vnd,updated_at=now() where user_id=v_job.user_id;
  insert into public.wallet_transactions(user_id,amount_vnd,transaction_type,description)
    values(v_job.user_id,v_job.cost_vnd,'video_refund','Hoàn Token video thất bại: '||v_job.model);
  update public.video_jobs set refunded_at=now(),error_message=coalesce(left(p_reason,500),error_message),updated_at=now() where id=v_job.id;
  return jsonb_build_object('status','refunded');
end; $$;
revoke all on function public.refund_failed_video_job(text,text) from public,anon,authenticated;
grant execute on function public.refund_failed_video_job(text,text) to service_role;
