-- Video AI: persist generation settings/reference images and reserve retries atomically.
alter table public.video_jobs
 add column if not exists seconds integer not null default 5,
 add column if not exists size text not null default '1280x720',
 add column if not exists mode text not null default 'text',
 add column if not exists source_image_path text,
 add column if not exists retry_parent_id uuid references public.video_jobs(id) on delete cascade,
 add column if not exists retry_number integer not null default 0;
alter table public.video_jobs drop constraint if exists video_jobs_cost_vnd_check;
alter table public.video_jobs drop constraint if exists video_jobs_token_cost_check;
alter table public.video_jobs add constraint video_jobs_cost_vnd_check check(cost_vnd>=0);
alter table public.video_jobs add constraint video_jobs_token_cost_check check(token_cost>=0);
alter table public.video_jobs add constraint video_jobs_retry_number_check check(retry_number between 0 and 4);
create index if not exists video_jobs_retry_parent_idx on public.video_jobs(retry_parent_id,retry_number desc);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('video-reference-images','video-reference-images',false,10485760,array['image/jpeg','image/png','image/webp','image/gif'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;

create or replace function public.reserve_video_retry(p_user_id uuid,p_source_job_id uuid,p_request_key uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 v_source public.video_jobs%rowtype;v_root public.video_jobs%rowtype;v_latest public.video_jobs%rowtype;
 v_wallet public.wallets%rowtype;v_retry_number integer;v_token_cost bigint;v_cost_vnd bigint;v_job public.video_jobs%rowtype;
begin
 select * into v_source from public.video_jobs where id=p_source_job_id and user_id=p_user_id;
 if not found then return jsonb_build_object('status','no_job');end if;
 select * into v_root from public.video_jobs where id=coalesce(v_source.retry_parent_id,v_source.id) and user_id=p_user_id for update;
 if not found then return jsonb_build_object('status','no_job');end if;
 select * into v_latest from public.video_jobs where id=v_root.id or retry_parent_id=v_root.id order by retry_number desc,created_at desc limit 1;
 if not found or lower(v_latest.status) not in('completed','succeeded','success','failed','error','cancelled') then return jsonb_build_object('status','in_progress');end if;
 select count(*)::integer into v_retry_number from public.video_jobs where retry_parent_id=v_root.id;
 v_retry_number:=v_retry_number+1;
 if v_retry_number>4 then return jsonb_build_object('status','exhausted');end if;
 v_token_cost:=case v_retry_number when 1 then 0 when 2 then 5 when 3 then 7 when 4 then 9 else 0 end;
 v_cost_vnd:=v_token_cost*250;
 select * into v_wallet from public.wallets where user_id=p_user_id for update;
 if not found then return jsonb_build_object('status','no_wallet');end if;
 if v_wallet.token_balance<v_token_cost then return jsonb_build_object('status','insufficient','token_cost',v_token_cost,'token_balance',v_wallet.token_balance);end if;
 if exists(select 1 from public.video_jobs where request_key=p_request_key) then
  select * into v_job from public.video_jobs where request_key=p_request_key;
  if v_job.user_id<>p_user_id then return jsonb_build_object('status','conflict');end if;
  return jsonb_build_object('status','duplicate','job_id',v_job.id,'provider_job_id',v_job.provider_job_id,'job_status',v_job.status,'retry_number',v_job.retry_number,'token_cost',v_job.token_cost);
 end if;
 update public.wallets set token_balance=token_balance-v_token_cost,balance_vnd=greatest(0,balance_vnd-v_cost_vnd),updated_at=now() where user_id=p_user_id;
 insert into public.video_jobs(user_id,request_key,retry_parent_id,retry_number,model,prompt,status,cost_vnd,token_cost,seconds,size,mode,source_image_path)
 values(p_user_id,p_request_key,v_root.id,v_retry_number,v_root.model,v_root.prompt,'submitting',v_cost_vnd,v_token_cost,v_root.seconds,v_root.size,v_root.mode,v_root.source_image_path) returning * into v_job;
 if v_token_cost>0 then insert into public.wallet_transactions(user_id,amount_vnd,transaction_type,description) values(p_user_id,-v_cost_vnd,'video_retry','Tạo lại video lần '||v_retry_number||': '||v_root.model||' ('||v_token_cost||' Token)');end if;
 return jsonb_build_object('status','reserved','job_id',v_job.id,'retry_number',v_retry_number,'token_cost',v_token_cost,'cost_vnd',v_cost_vnd,'model',v_job.model,'prompt',v_job.prompt,'seconds',v_job.seconds,'size',v_job.size,'mode',v_job.mode,'source_image_path',v_job.source_image_path);
end;$$;
revoke all on function public.reserve_video_retry(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.reserve_video_retry(uuid,uuid,uuid) to service_role;
