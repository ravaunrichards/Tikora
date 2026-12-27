-- 215: Append-only cash ledger and guarded TIKORA-to-TIKORA transfers.
-- A transfer can spend only previously settled ledger funds. This migration does not
-- create funds, credit deposits, convert coins, or enable P2P capability automatically.

begin;

insert into public.payment_provider_activation(provider_id)
values ('tikora-internal')
on conflict (provider_id) do nothing;

insert into public.payment_provider_capabilities(provider_id, capability, adapter_available, enabled)
values ('tikora-internal', 'p2p_transfer', true, false)
on conflict (provider_id, capability) do update
set adapter_available = true, enabled = false, updated_at = now();

create table if not exists public.money_movement_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  currency_code char(3) not null check (currency_code ~ '^[A-Z]{3}$'),
  account_status text not null default 'open'
    check (account_status in ('open','restricted','closed')),
  created_at timestamptz not null default now(),
  unique(user_id, currency_code)
);

create table if not exists public.money_movement_journals (
  id uuid primary key default gen_random_uuid(),
  transfer_id uuid not null unique references public.money_movement_transfers(id) on delete restrict,
  currency_code char(3) not null check (currency_code ~ '^[A-Z]{3}$'),
  memo text not null check (char_length(memo) between 1 and 240),
  created_at timestamptz not null default now()
);

create table if not exists public.money_movement_ledger_entries (
  id bigint generated always as identity primary key,
  journal_id uuid not null references public.money_movement_journals(id) on delete restrict,
  account_id uuid not null references public.money_movement_accounts(id) on delete restrict,
  entry_side text not null check (entry_side in ('debit','credit')),
  amount numeric(18,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

create index if not exists money_movement_ledger_entries_account_idx
  on public.money_movement_ledger_entries(account_id, created_at desc);
create index if not exists money_movement_journals_created_idx
  on public.money_movement_journals(created_at desc);

alter table public.money_movement_accounts enable row level security;
alter table public.money_movement_accounts force row level security;
alter table public.money_movement_journals enable row level security;
alter table public.money_movement_journals force row level security;
alter table public.money_movement_ledger_entries enable row level security;
alter table public.money_movement_ledger_entries force row level security;

revoke all on public.money_movement_accounts, public.money_movement_journals,
  public.money_movement_ledger_entries from public, anon, authenticated;
grant select on public.money_movement_accounts, public.money_movement_journals,
  public.money_movement_ledger_entries to authenticated;
grant all on public.money_movement_accounts, public.money_movement_journals,
  public.money_movement_ledger_entries to service_role;

drop policy if exists "users read own money movement accounts" on public.money_movement_accounts;
create policy "users read own money movement accounts"
  on public.money_movement_accounts for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "users read own money movement journals" on public.money_movement_journals;
create policy "users read own money movement journals"
  on public.money_movement_journals for select to authenticated
  using (exists (
    select 1 from public.money_movement_transfers t
    where t.id = transfer_id
      and (t.sender_user_id = (select auth.uid()) or t.recipient_user_id = (select auth.uid()))
  ));

drop policy if exists "users read own money movement ledger entries" on public.money_movement_ledger_entries;
create policy "users read own money movement ledger entries"
  on public.money_movement_ledger_entries for select to authenticated
  using (exists (
    select 1 from public.money_movement_accounts a
    where a.id = account_id and a.user_id = (select auth.uid())
  ));


create or replace function public.money_movement_reject_journal_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  raise exception 'Money movement journal headers are immutable';
end;
$function$;

drop trigger if exists money_movement_journal_immutable on public.money_movement_journals;
create trigger money_movement_journal_immutable
before update or delete on public.money_movement_journals
for each row execute function public.money_movement_reject_journal_mutation();

create or replace function public.money_movement_reject_ledger_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  raise exception 'Money movement ledger entries are immutable';
end;
$function$;

drop trigger if exists money_movement_ledger_immutable on public.money_movement_ledger_entries;
create trigger money_movement_ledger_immutable
before update or delete on public.money_movement_ledger_entries
for each row execute function public.money_movement_reject_ledger_mutation();

create or replace function public.money_movement_assert_journal_balanced()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_journal_id uuid := coalesce(new.journal_id, old.journal_id);
  v_debits numeric(18,2);
  v_credits numeric(18,2);
begin
  select coalesce(sum(amount) filter (where entry_side = 'debit'),0),
         coalesce(sum(amount) filter (where entry_side = 'credit'),0)
    into v_debits, v_credits
  from public.money_movement_ledger_entries
  where journal_id = v_journal_id;

  if v_debits <> v_credits then
    raise exception 'Money movement journal must balance';
  end if;
  return null;
end;
$$;

drop trigger if exists money_movement_ledger_balance_check on public.money_movement_ledger_entries;
create constraint trigger money_movement_ledger_balance_check
after insert or update or delete on public.money_movement_ledger_entries
deferrable initially deferred
for each row execute function public.money_movement_assert_journal_balanced();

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
    and a.account_status = 'open'
$$;

create or replace function public.money_movement_my_balance(p_currency_code text)
returns numeric
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_currency_code !~ '^[A-Za-z]{3}$' then raise exception 'Invalid currency code'; end if;
  return public.money_movement_account_balance(auth.uid(), upper(p_currency_code));
end;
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

  insert into public.money_movement_accounts(user_id,currency_code)
  values(v_sender,v_currency) on conflict(user_id,currency_code) do nothing;
  insert into public.money_movement_accounts(user_id,currency_code)
  values(p_recipient_user_id,v_currency) on conflict(user_id,currency_code) do nothing;

  -- Lock both accounts in stable UUID order to avoid reciprocal-transfer deadlocks.
  perform id from public.money_movement_accounts
   where user_id in (v_sender,p_recipient_user_id) and currency_code=v_currency and account_status='open'
   order by id for update;
  select id into v_sender_account from public.money_movement_accounts
   where user_id=v_sender and currency_code=v_currency and account_status='open';
  select id into v_recipient_account from public.money_movement_accounts
   where user_id=p_recipient_user_id and currency_code=v_currency and account_status='open';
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
  select j.id,v_sender_account,'debit',p_amount
  from public.money_movement_journals j where j.transfer_id=v_transfer_id;

  insert into public.money_movement_ledger_entries(journal_id,account_id,entry_side,amount)
  select j.id,v_recipient_account,'credit',p_amount
  from public.money_movement_journals j where j.transfer_id=v_transfer_id;

  return v_transfer_id;
end;
$$;

revoke all on function public.money_movement_account_balance(uuid,text) from public, anon, authenticated;
revoke all on function public.money_movement_my_balance(text) from public, anon;
revoke all on function public.money_movement_send_internal(uuid,numeric,text,uuid,text) from public, anon;
grant execute on function public.money_movement_my_balance(text) to authenticated;
grant execute on function public.money_movement_send_internal(uuid,numeric,text,uuid,text) to authenticated;

comment on table public.money_movement_accounts is
  'Per-user fiat currency accounts; balances are derived from immutable double-entry ledger entries, never stored as mutable balance fields.';
comment on table public.money_movement_journals is
  'Append-only balanced journal headers for money movement transactions.';
comment on table public.money_movement_ledger_entries is
  'Append-only debit/credit ledger entries. Direct client writes are revoked.';
comment on function public.money_movement_send_internal(uuid,numeric,text,uuid,text) is
  'Atomic, idempotent internal cash transfer. Requires verified sender/recipient profiles, an enabled internal P2P capability and previously settled ledger funds. Tikora coins are never accepted.';

commit;
