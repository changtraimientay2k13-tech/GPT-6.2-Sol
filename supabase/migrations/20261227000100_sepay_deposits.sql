-- SePay wallet deposits. Apply this migration in Supabase before enabling the webhook.
-- Only the trusted service role can create orders or execute the crediting function.

create table if not exists public.deposit_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_vnd bigint not null check (amount_vnd in (50000, 100000, 200000, 500000, 1000000)),
  token_amount bigint not null check (token_amount > 0),
  transfer_code text not null unique,
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired', 'review')),
  expires_at timestamptz not null,
  paid_at timestamptz,
  sepay_transaction_id bigint unique,
  created_at timestamptz not null default now()
);

create index if not exists deposit_orders_user_created_idx
  on public.deposit_orders (user_id, created_at desc);

alter table public.deposit_orders enable row level security;

create table if not exists public.sepay_webhook_events (
  id bigint primary key,
  account_number text not null,
  transfer_type text not null,
  transfer_amount bigint not null,
  transfer_code text,
  status text not null default 'received',
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

alter table public.sepay_webhook_events enable row level security;

create or replace function public.process_sepay_deposit(
  p_sepay_transaction_id bigint,
  p_transfer_code text,
  p_amount_vnd bigint,
  p_account_number text,
  p_transfer_type text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.deposit_orders%rowtype;
  v_inserted integer;
begin
  insert into public.sepay_webhook_events (
    id, account_number, transfer_type, transfer_amount, transfer_code, payload
  ) values (
    p_sepay_transaction_id, p_account_number, p_transfer_type, p_amount_vnd,
    upper(trim(p_transfer_code)), p_payload
  )
  on conflict (id) do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return jsonb_build_object('status', 'duplicate');
  end if;

  if p_transfer_type <> 'in' then
    update public.sepay_webhook_events
      set status = 'ignored', processed_at = now()
      where id = p_sepay_transaction_id;
    return jsonb_build_object('status', 'ignored');
  end if;

  select * into v_order
    from public.deposit_orders
    where transfer_code = upper(trim(p_transfer_code))
    for update;

  if not found then
    update public.sepay_webhook_events
      set status = 'unmatched', processed_at = now()
      where id = p_sepay_transaction_id;
    return jsonb_build_object('status', 'unmatched');
  end if;

  if v_order.amount_vnd <> p_amount_vnd then
    update public.deposit_webhook_events
      set status = 'amount_mismatch', processed_at = now()
      where id = p_sepay_transaction_id;
    return jsonb_build_object('status', 'amount_mismatch');
  end if;

  if v_order.status <> 'pending' or v_order.expires_at < now() then
    update public.sepay_webhook_events
      set status = 'order_not_payable', processed_at = now()
      where id = p_sepay_transaction_id;
    return jsonb_build_object('status', 'order_not_payable');
  end if;

  insert into public.wallets (user_id, balance_vnd, token_balance)
    values (v_order.user_id, 0, 0)
    on conflict (user_id) do nothing;

  update public.wallets
    set balance_vnd = balance_vnd + v_order.amount_vnd,
        token_balance = token_balance + v_order.token_amount,
        updated_at = now()
    where user_id = v_order.user_id;

  insert into public.wallet_transactions (
    user_id, amount_vnd, transaction_type, description
  ) values (
    v_order.user_id, v_order.amount_vnd, 'deposit',
    'SePay deposit ' || v_order.transfer_code
  );

  update public.deposit_orders
    set status = 'paid',
        paid_at = now(),
        sepay_transaction_id = p_sepay_transaction_id
    where id = v_order.id;

  update public.sepay_webhook_events
    set status = 'credited', processed_at = now()
    where id = p_sepay_transaction_id;

  return jsonb_build_object(
    'status', 'credited',
    'order_id', v_order.id,
    'user_id', v_order.user_id,
    'amount_vnd', v_order.amount_vnd,
    'token_amount', v_order.token_amount
  );
end;
$$;

revoke all on function public.process_sepay_deposit(bigint, text, bigint, text, text, jsonb) from public;
revoke all on function public.process_sepay_deposit(bigint, text, bigint, text, text, jsonb) from anon;
revoke all on function public.process_sepay_deposit(bigint, text, bigint, text, text, jsonb) from authenticated;
grant execute on function public.process_sepay_deposit(bigint, text, bigint, text, text, jsonb) to service_role;

-- Service role bypasses RLS. No client-side policies are created for these tables.
