-- 218: Reserve and settle user cash for PayPal withdrawals.
-- A payout first moves funds from available cash to a user-specific hold account.
-- Provider success consumes the hold; definitive failure releases it back to the user.

begin;

alter table public.money_movement_accounts
  drop constraint if exists money_movement_accounts_user_id_currency_code_key;
alter table public.money_movement_accounts
  drop constraint if exists money_movement_accounts_account_owner_check;
alter table public.money_movement_accounts
  drop constraint if exists money_movement_accounts_account_type_check;
alter table public.money_movement_accounts
  add constraint money_movement_accounts_account_type_check
    check (account_type in ('customer_liability','provider_clearing','payout_hold'));
alter table public.money_movement_accounts
  add constraint money_movement_accounts_account_owner_check
    check (
      (account_type in ('customer_liability','payout_hold') and user_id is not null) or
      (account_type = 'provider_clearing' and user_id is null)
    );
alter table public.money_movement_accounts
  add constraint money_movement_accounts_user_currency_type_key
  unique(user_id,currency_code,account_type);

create or replace function public.money_movement_account_balance(p_user_id uuid, p_currency_code text)
returns numeric
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select coalesce(sum(case e.entry_side when 'credit' then e.amount else -e.amount end),0)::numeric(18,2)
  from public.money_movement_accounts a
  left join public.money_movement_ledger_entries e on e.account_id = a.id
  where a.user_id = p_user_id and a.currency_code = upper(p_currency_code)
    and a.account_type = 'customer_liability' and a.account_status = 'open'
$$;

create or replace function public.money_movement_send_internal(
  p_recipient_user_id uuid,
  p_amount numeric,
  p_currency_code text,
  p_idempotency_key uuid,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_sender uuid := auth.uid();
  v_sender_account uuid;
  v_recipient_account uuid;
  v_transfer_id uuid;
  v_existing public.money_movement_transfers%rowtype;
  v_sender_profile public.money_movement_profiles%rowtype;
  v_recipient_profile public.money_movement_profiles%rowtype;
  v_balance numeric(18,2);
  v_currency text := upper(p_currency_code);
begin
  if v_sender is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_recipient_user_id is null or p_recipient_user_id = v_sender then raise exception 'Choose another TIKORA user'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000 or p_amount <> round(p_amount,2) then raise exception 'Invalid transfer amount'; end if;
  if v_currency !~ '^[A-Z]{3}$' or p_idempotency_key is null then raise exception 'Currency and request ID are required'; end if;

  select * into v_existing from public.money_movement_transfers
   where sender_user_id = v_sender and idempotency_key = p_idempotency_key;
  if found then
    if v_existing.recipient_user_id <> p_recipient_user_id or v_existing.amount <> p_amount or v_existing.currency_code <> v_currency then
      raise exception 'Request ID was already used for a different transfer';
    end if;
    return v_existing.id;
  end if;

  if not exists (select 1 from public.payment_provider_capabilities
    where provider_id = 'tikora-internal' and capability = 'p2p_transfer' and enabled
      and adapter_available and activation_status = 'verified' and last_test_status = 'passed'
      and verified_at is not null) then
    raise exception 'TIKORA cash transfers are not activated';
  end if;

  select * into v_sender_profile from public.money_movement_profiles where user_id = v_sender;
  if not found or v_sender_profile.compliance_status <> 'verified'
    or v_sender_profile.risk_tier not in ('standard','elevated')
    or v_sender_profile.transfer_restriction_reason is not null
    or (v_sender_profile.review_expires_at is not null and v_sender_profile.review_expires_at <= now()) then
    raise exception 'Sender is not eligible for money transfers';
  end if;

  select * into v_recipient_profile from public.money_movement_profiles where user_id = p_recipient_user_id;
  if not found or v_recipient_profile.compliance_status <> 'verified'
    or v_recipient_profile.risk_tier not in ('standard','elevated')
    or v_recipient_profile.transfer_restriction_reason is not null
    or (v_recipient_profile.review_expires_at is not null and v_recipient_profile.review_expires_at <= now()) then
    raise exception 'Recipient is not eligible for money transfers';
  end if;

  insert into public.money_movement_accounts(user_id,currency_code,account_type)
  values(v_sender,v_currency,'customer_liability') on conflict(user_id,currency_code,account_type) do nothing;
  insert into public.money_movement_accounts(user_id,currency_code,account_type)
  values(p_recipient_user_id,v_currency,'customer_liability') on conflict(user_id,currency_code,account_type) do nothing;

  perform id from public.money_movement_accounts
   where user_id in (v_sender,p_recipient_user_id) and currency_code=v_currency
     and account_type='customer_liability' and account_status='open'
   order by id for update;
  select id into v_sender_account from public.money_movement_accounts
   where user_id=v_sender and currency_code=v_currency and account_type='customer_liability' and account_status='open';
  select id into v_recipient_account from public.money_movement_accounts
   where user_id=p_recipient_user_id and currency_code=v_currency and account_type='customer_liability' and account_status='open';
  if v_sender_account is null or v_recipient_account is null then raise exception 'A transfer account is restricted'; end if;

  v_balance := public.money_movement_account_balance(v_sender,v_currency);
  if v_balance < p_amount then raise exception 'Insufficient settled funds'; end if;

  insert into public.money_movement_transfers(
    sender_user_id,recipient_user_id,transfer_type,direction,provider_id,capability,
    amount,fee_amount,currency_code,status,idempotency_key
  ) values (
    v_sender,p_recipient_user_id,'person_to_person','internal','tikora-internal','p2p_transfer',
    p_amount,0,v_currency,'completed',p_idempotency_key
  ) returning id into v_transfer_id;

  insert into public.money_movement_journals(transfer_id,currency_code,memo)
  values(v_transfer_id,v_currency,coalesce(nullif(left(btrim(p_note),240),''),'TIKORA member transfer'));

  insert into public.money_movement_ledger_entries(journal_id,account_id,entry_side,amount)
  select j.id,v_sender_account,'debit',p_amount from public.money_movement_journals j where j.transfer_id=v_transfer_id;
  insert into public.money_movement_ledger_entries(journal_id,account_id,entry_side,amount)
  select j.id,v_recipient_account,'credit',p_amount from public.money_movement_journals j where j.transfer_id=v_transfer_id;
  return v_transfer_id;
end;
$$;

create or replace function public.money_movement_reserve_payout(
  p_user_id uuid,
  p_destination_id uuid,
  p_recipient_hash text,
  p_amount numeric,
  p_currency_code text,
  p_request_id uuid,
  p_authorization_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_currency text := upper(p_currency_code);
  v_existing public.money_movement_transfers%rowtype;
  v_auth public.money_movement_payout_authorizations%rowtype;
  v_profile public.money_movement_profiles%rowtype;
  v_customer_account uuid;
  v_hold_account uuid;
  v_transfer_id uuid;
  v_journal_id uuid;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode = '42501'; end if;
  if p_user_id is null or p_destination_id is null or p_authorization_id is null or
     p_recipient_hash !~ '^[a-f0-9]{64}$' or p_amount is null or p_amount <= 0 or
     p_amount <> round(p_amount,2) or v_currency !~ '^[A-Z]{3}$' or p_request_id is null then
    raise exception 'Payout reservation details are invalid';
  end if;

  select * into v_existing from public.money_movement_transfers
   where sender_user_id=p_user_id and idempotency_key=p_request_id;
  if found then
    if v_existing.amount <> p_amount or v_existing.currency_code <> v_currency or
       v_existing.destination_id <> p_destination_id or v_existing.payout_authorization_id <> p_authorization_id then
      raise exception 'Request ID was already used for a different payout';
    end if;
    return v_existing.id;
  end if;

  select * into v_profile from public.money_movement_profiles where user_id=p_user_id;
  if not found or v_profile.compliance_status <> 'verified' or
     v_profile.risk_tier not in ('standard','elevated') or v_profile.transfer_restriction_reason is not null or
     (v_profile.review_expires_at is not null and v_profile.review_expires_at <= now()) then
    raise exception 'User is not eligible for payouts';
  end if;

  if not exists(select 1 from public.payment_provider_capabilities
    where provider_id='paypal' and capability='payout' and enabled and adapter_available
      and activation_status='verified' and last_test_status='passed' and verified_at is not null) then
    raise exception 'PayPal payout capability is not activated';
  end if;

  if not exists(select 1 from public.payment_provider_activation
    where provider_id='paypal' and credentials_configured
      and activation_status='verified' and last_test_status='passed' and verified_at is not null) then
    raise exception 'PayPal provider credentials are not verified';
  end if;

  if not exists(select 1 from public.money_movement_destinations
    where id=p_destination_id and user_id=p_user_id and provider_id='paypal'
      and provider_recipient_ref=p_recipient_hash and status in ('pending_verification','verified')) then
    raise exception 'Payout destination does not match the approved recipient';
  end if;

  select * into v_auth from public.money_movement_payout_authorizations
   where id=p_authorization_id and user_id=p_user_id for update;
  if not found or v_auth.consumed_transfer_id is not null or v_auth.recipient_hash <> p_recipient_hash or
     v_auth.amount <> p_amount or v_auth.currency_code <> v_currency or v_auth.expires_at <= now() then
    raise exception 'Payout approval is invalid, expired or already used';
  end if;

  insert into public.money_movement_accounts(user_id,currency_code,account_type)
  values(p_user_id,v_currency,'customer_liability')
  on conflict(user_id,currency_code,account_type) do nothing;
  insert into public.money_movement_accounts(user_id,currency_code,account_type)
  values(p_user_id,v_currency,'payout_hold')
  on conflict(user_id,currency_code,account_type) do nothing;
  insert into public.money_movement_accounts(user_id,currency_code,account_type)
  values(null,v_currency,'provider_clearing')
  on conflict do nothing;

  perform id from public.money_movement_accounts
   where (user_id=p_user_id and currency_code=v_currency) or
         (user_id is null and currency_code=v_currency and account_type='provider_clearing')
   order by id for update;
  select id into v_customer_account from public.money_movement_accounts
   where user_id=p_user_id and currency_code=v_currency and account_type='customer_liability' and account_status='open';
  select id into v_hold_account from public.money_movement_accounts
   where user_id=p_user_id and currency_code=v_currency and account_type='payout_hold' and account_status='open';
  if v_customer_account is null or v_hold_account is null then raise exception 'Payout account is restricted'; end if;
  if public.money_movement_account_balance(p_user_id,v_currency) < p_amount then
    raise exception 'Insufficient settled cash balance for payout';
  end if;

  insert into public.money_movement_transfers(
    sender_user_id,destination_id,transfer_type,direction,provider_id,capability,
    amount,fee_amount,currency_code,status,idempotency_key,payout_authorization_id
  ) values (
    p_user_id,p_destination_id,'provider_wallet_payout','outbound','paypal','payout',
    p_amount,0,v_currency,'created',p_request_id,p_authorization_id
  ) returning id into v_transfer_id;

  update public.money_movement_payout_authorizations
  set consumed_transfer_id=v_transfer_id
  where id=p_authorization_id and consumed_transfer_id is null;
  if not found then raise exception 'Payout approval was already consumed'; end if;

  insert into public.money_movement_journals(transfer_id,currency_code,memo)
  values(v_transfer_id,v_currency,'PayPal payout funds reserved') returning id into v_journal_id;
  insert into public.money_movement_ledger_entries(journal_id,account_id,entry_side,amount)
  values(v_journal_id,v_customer_account,'debit',p_amount),
        (v_journal_id,v_hold_account,'credit',p_amount);
  return v_transfer_id;
end;
$$;

create or replace function public.money_movement_finalize_payout(
  p_transfer_id uuid,
  p_success boolean,
  p_provider_status text
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_transfer public.money_movement_transfers%rowtype;
  v_hold_account uuid;
  v_customer_account uuid;
  v_clearing_account uuid;
  v_journal_id uuid;
  v_hold_balance numeric(18,2);
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode = '42501'; end if;
  if p_transfer_id is null or p_success is null or char_length(coalesce(p_provider_status,'')) > 120 then
    raise exception 'Payout finalization details are invalid';
  end if;
  select * into v_transfer from public.money_movement_transfers where id=p_transfer_id for update;
  if not found or v_transfer.transfer_type <> 'provider_wallet_payout' then raise exception 'Payout transfer not found'; end if;
  if v_transfer.status = 'completed' then return true; end if;
  if v_transfer.status = 'failed' then return not p_success; end if;

  select id into v_hold_account from public.money_movement_accounts
   where user_id=v_transfer.sender_user_id and currency_code=v_transfer.currency_code and account_type='payout_hold';
  select id into v_customer_account from public.money_movement_accounts
   where user_id=v_transfer.sender_user_id and currency_code=v_transfer.currency_code and account_type='customer_liability';
  select id into v_clearing_account from public.money_movement_accounts
   where user_id is null and currency_code=v_transfer.currency_code and account_type='provider_clearing';
  if v_hold_account is null or v_customer_account is null or v_clearing_account is null then
    raise exception 'Payout ledger accounts are missing';
  end if;
  select coalesce(sum(case e.entry_side when 'credit' then e.amount else -e.amount end),0)::numeric(18,2)
    into v_hold_balance
  from public.money_movement_ledger_entries e
  where e.account_id = v_hold_account;
  if v_hold_balance < v_transfer.amount then
    raise exception 'Payout hold balance is insufficient for finalization';
  end if;

  insert into public.money_movement_journals(transfer_id,currency_code,memo)
  values(v_transfer.id,v_transfer.currency_code,
    case when p_success then 'PayPal payout settled' else 'PayPal payout reservation released' end)
  returning id into v_journal_id;

  if p_success then
    insert into public.money_movement_ledger_entries(journal_id,account_id,entry_side,amount)
    values(v_journal_id,v_hold_account,'debit',v_transfer.amount),
          (v_journal_id,v_clearing_account,'credit',v_transfer.amount);
    update public.money_movement_transfers set status='completed',provider_status=p_provider_status,
      completed_at=now(),updated_at=now() where id=v_transfer.id;
  else
    insert into public.money_movement_ledger_entries(journal_id,account_id,entry_side,amount)
    values(v_journal_id,v_hold_account,'debit',v_transfer.amount),
          (v_journal_id,v_customer_account,'credit',v_transfer.amount);
    update public.money_movement_transfers set status='failed',provider_status=p_provider_status,
      failure_code='PROVIDER_PAYOUT_FAILED',
      failure_message_safe='PayPal reported that this payout did not complete.',
      updated_at=now() where id=v_transfer.id;
  end if;
  return true;
end;
$$;

revoke all on function public.money_movement_reserve_payout(uuid,uuid,text,numeric,text,uuid,uuid) from public,anon,authenticated;
revoke all on function public.money_movement_finalize_payout(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.money_movement_reserve_payout(uuid,uuid,text,numeric,text,uuid,uuid) to service_role;
grant execute on function public.money_movement_finalize_payout(uuid,boolean,text) to service_role;

comment on function public.money_movement_reserve_payout(uuid,uuid,text,numeric,text,uuid,uuid) is
  'Service-role-only atomic payout reservation: checks verified eligibility, matching one-use owner approval and available customer cash, then moves funds into payout hold.';
comment on function public.money_movement_finalize_payout(uuid,boolean,text) is
  'Service-role-only payout settlement: consumes held funds on provider success or releases them to the customer on definitive provider failure.';

commit;
