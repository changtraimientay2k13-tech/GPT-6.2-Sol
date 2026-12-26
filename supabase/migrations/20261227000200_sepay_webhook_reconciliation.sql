-- Fix SePay webhook reconciliation: allow a previously unmatched bank event
-- to be matched later, while keeping credited/ignored/mismatch events idempotent.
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
  v_event public.sepay_webhook_events%rowtype;
begin
  insert into public.sepay_webhook_events (
    id, account_number, transfer_type, transfer_amount, transfer_code, payload
  ) values (
    p_sepay_transaction_id, p_account_number, p_transfer_type, p_amount_vnd,
    upper(trim(p_transfer_code)), p_payload
  )
  on conflict (id) do nothing;

  -- Serialize retries for the same SePay transaction.
  select * into v_event
    from public.sepay_webhook_events
    where id = p_sepay_transaction_id
    for update;

  if not found then
    raise exception 'Webhook event could not be recorded';
  end if;

  if v_event.status = 'credited' then
    return jsonb_build_object('status', 'duplicate');
  end if;

  if v_event.status = 'ignored' then
    return jsonb_build_object('status', 'ignored');
  end if;

  -- An unmatched event may be replayed after its deposit order is recovered.
  -- Other rejected states remain blocked and require explicit reconciliation.
  if v_event.status not in ('received', 'unmatched') then
    return jsonb_build_object('status', v_event.status);
  end if;

  update public.sepay_webhook_events
    set account_number = p_account_number,
        transfer_type = p_transfer_type,
        transfer_amount = p_amount_vnd,
        transfer_code = upper(trim(p_transfer_code)),
        payload = p_payload,
        status = 'received',
        processed_at = null
    where id = p_sepay_transaction_id;

  if lower(trim(p_transfer_type)) <> 'in' then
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
    update public.sepay_webhook_events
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
