-- 217: Provider-funded cash-in intents and ledger posting boundary.
-- Only a verified provider capture may be posted by the service role. Creating an intent
-- never credits a balance. Tikora coin top-ups remain separate.

begin;

alter table public.money_movement_accounts
  alter column user_id drop not null,
  add column if not exists account_type text not null default 'customer_liability'
    check (account_type in ('customer_liability','provider_clearing'));

alter table public.money_movement_accounts
  drop constraint if exists money_movement_accounts_check;
alter table public.money_movement_accounts
  add constraint money_movement_accounts_account_owner_check
  check (
    (account_type = 'customer_liability' and user_id is not null) or
    (account_type = 'provider_clearing' and user_id is null)
  );

create unique index if not exists money_movement_provider_clearing_account_uidx
  on public.money_movement_accounts(currency_code, account_type)
  where user_id is null and account_type = 'provider_clearing';

alter table public.money_movement_transfers
  drop constraint if exists money_movement_transfers_transfer_type_check;
alter table public.money_movement_transfers
  add constraint money_movement_transfers_transfer_type_check
  check (transfer_type in (
    'person_to_person','bank_payout','mobile_money_payout','provider_wallet_payout',
    'merchant_settlement','refund','provider_deposit'
  ));

create table if not exists public.money_movement_funding_intents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  provider_id text not null references public.payment_provider_activation(provider_id),
  amount numeric(18,2) not null check (amount > 0),
  currency_code char(3) not null check (currency_code ~ '^[A-Z]{3}$'),
  status text not null default 'created'
    check (status in ('created','approved','capture_pending','completed','failed','cancelled','under_review')),
  idempotency_key uuid not null,
  provider_order_ref text,
  provider_capture_ref text,
  approval_url text,
  transfer_id uuid unique references public.money_movement_transfers(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,idempotency_key),
  unique(provider_id,provider_order_ref),
  unique(provider_id,provider_capture_ref)
);

alter table public.money_movement_funding_intents enable row level security;
alter table public.money_movement_funding_intents force row level security;
revoke all on public.money_movement_funding_intents from public, anon, authenticated;
grant select on public.money_movement_funding_intents to authenticated;
grant all on public.money_movement_funding_intents to service_role;
drop policy if exists "users read own funding intents" on public.money_movement_funding_intents;
create policy "users read own funding intents"
  on public.money_movement_funding_intents for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.money_movement_post_confirmed_payin(
  p_funding_intent_id uuid,
  p_provider_capture_ref text
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_intent public.money_movement_funding_intents%rowtype;
  v_transfer_id uuid;
  v_customer_account uuid;
  v_clearing_account uuid;
  v_journal_id uuid;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_funding_intent_id is null or p_provider_capture_ref is null or
     char_length(p_provider_capture_ref) not between 4 and 200 then
    raise exception 'Funding intent and provider capture reference are required';
  end if;

  select * into v_intent from public.money_movement_funding_intents
   where id = p_funding_intent_id for update;
  if not found then raise exception 'Funding intent not found'; end if;
  if v_intent.status = 'completed' and v_intent.transfer_id is not null then
    if v_intent.provider_capture_ref <> p_provider_capture_ref then
      raise exception 'Funding intent already completed with a different capture reference';
    end if;
    return v_intent.transfer_id;
  end if;
  if v_intent.status not in ('approved','capture_pending') then
    raise exception 'Funding intent is not eligible for capture posting';
  end if;

  if not exists (
    select 1 from public.payment_provider_capabilities c
    where c.provider_id = v_intent.provider_id and c.capability = 'payin'
      and c.enabled and c.adapter_available and c.activation_status = 'verified'
      and c.last_test_status = 'passed' and c.verified_at is not null
  ) then
    raise exception 'Provider pay-in capability is not activated';
  end if;

  insert into public.money_movement_accounts(user_id,currency_code,account_type)
  values(v_intent.user_id,v_intent.currency_code,'customer_liability')
  on conflict(user_id,currency_code,account_type) do nothing;
  insert into public.money_movement_accounts(user_id,currency_code,account_type)
  values(null,v_intent.currency_code,'provider_clearing')
  on conflict do nothing;

  select id into v_customer_account from public.money_movement_accounts
   where user_id=v_intent.user_id and currency_code=v_intent.currency_code and account_type='customer_liability';
  select id into v_clearing_account from public.money_movement_accounts
   where user_id is null and currency_code=v_intent.currency_code and account_type='provider_clearing';

  insert into public.money_movement_transfers(
    recipient_user_id,transfer_type,direction,provider_id,capability,amount,fee_amount,
    currency_code,status,idempotency_key,provider_transfer_ref,provider_status,initiated_at,completed_at
  ) values (
    v_intent.user_id,'provider_deposit','inbound',v_intent.provider_id,'payin',
    v_intent.amount,0,v_intent.currency_code,'completed',v_intent.idempotency_key,
    p_provider_capture_ref,'CAPTURE_COMPLETED',now(),now()
  ) returning id into v_transfer_id;

  insert into public.money_movement_journals(transfer_id,currency_code,memo)
  values(v_transfer_id,v_intent.currency_code,'Confirmed provider cash-in')
  returning id into v_journal_id;

  insert into public.money_movement_ledger_entries(journal_id,account_id,entry_side,amount)
  values(v_journal_id,v_clearing_account,'debit',v_intent.amount),
        (v_journal_id,v_customer_account,'credit',v_intent.amount);

  update public.money_movement_funding_intents
  set status='completed', provider_capture_ref=p_provider_capture_ref,
      transfer_id=v_transfer_id, updated_at=now()
  where id=v_intent.id;

  return v_transfer_id;
exception
  when unique_violation then
    raise exception 'Provider capture reference has already been posted; reconcile the existing transaction';
end;
$$;

revoke all on function public.money_movement_post_confirmed_payin(uuid,text) from public, anon, authenticated;
grant execute on function public.money_movement_post_confirmed_payin(uuid,text) to service_role;

comment on table public.money_movement_funding_intents is
  'Cash funding intents. A created/approved intent never credits funds; only the service-role confirmed-capture function can post the ledger.';
comment on function public.money_movement_post_confirmed_payin(uuid,text) is
  'Service-role-only idempotent cash-in posting after verified provider capture. Does not touch Tikora coins.';

commit;
