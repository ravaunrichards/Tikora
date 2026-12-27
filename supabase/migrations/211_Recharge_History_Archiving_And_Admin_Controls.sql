-- 211: Recharge history archiving and Super Admin visibility controls.
-- Financial records are retained; successful orders and recent/active orders are never archived.
begin;

alter table public.wallet_topup_orders
  add column if not exists archived_at timestamptz,
  add column if not exists archived_by uuid references auth.users(id) on delete set null,
  add column if not exists archive_reason text;

create index if not exists wallet_topup_orders_unarchived_status_created_idx
  on public.wallet_topup_orders(status, created_at)
  where archived_at is null;

create table if not exists public.wallet_payment_history_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  hide_payment_history boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.wallet_payment_history_preferences enable row level security;
revoke all on public.wallet_payment_history_preferences from anon, authenticated;
grant select, insert, update on public.wallet_payment_history_preferences to authenticated;
drop policy if exists wallet_payment_history_preferences_read_own on public.wallet_payment_history_preferences;
create policy wallet_payment_history_preferences_read_own
  on public.wallet_payment_history_preferences for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists wallet_payment_history_preferences_write_own on public.wallet_payment_history_preferences;
create policy wallet_payment_history_preferences_write_own
  on public.wallet_payment_history_preferences for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create or replace function public.admin_list_recharge_history(
  p_user_id uuid default null,
  p_include_archived boolean default true,
  p_limit integer default 200
)
returns table (
  id uuid, user_id uuid, display_name text, username text,
  amount numeric, currency_code text, coins bigint, status text, provider text,
  provider_order_id text, provider_capture_id text, created_at timestamptz,
  credited_at timestamptz, archived_at timestamptz, archive_reason text
)
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  if not exists (
    select 1 from public.tikora_admins a
    where a.user_id = auth.uid() and a.role = 'super_admin'
  ) then
    raise exception 'Super Admin authorization required';
  end if;
  return query
  select o.id, o.user_id, p.display_name, p.username,
         o.amount, o.currency_code, o.coins, o.status, o.provider,
         o.provider_order_id, o.provider_capture_id, o.created_at,
         o.credited_at, o.archived_at, o.archive_reason
  from public.wallet_topup_orders o
  left join public.profiles p on p.id = o.user_id
  where (p_user_id is null or o.user_id = p_user_id)
    and (p_include_archived or o.archived_at is null)
  order by o.created_at desc
  limit greatest(1, least(coalesce(p_limit, 200), 500));
end;
$$;
revoke all on function public.admin_list_recharge_history(uuid,boolean,integer) from public, anon;
grant execute on function public.admin_list_recharge_history(uuid,boolean,integer) to authenticated;

create or replace function public.admin_archive_recharge_history(
  p_user_id uuid default null,
  p_archive_stale_created boolean default true
)
returns table(archived_count integer, protected_active_count integer)
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_archived integer := 0;
  v_protected integer := 0;
begin
  if not exists (
    select 1 from public.tikora_admins a
    where a.user_id = auth.uid() and a.role = 'super_admin'
  ) then
    raise exception 'Super Admin authorization required';
  end if;

  update public.wallet_topup_orders o
  set archived_at = now(),
      archived_by = auth.uid(),
      archive_reason = case
        when o.status in ('failed','cancelled') then 'Administrative archive: unsuccessful recharge'
        else 'Administrative archive: abandoned recharge older than 24 hours'
      end,
      updated_at = now()
  where o.archived_at is null
    and (p_user_id is null or o.user_id = p_user_id)
    and (
      o.status in ('failed','cancelled')
      or (p_archive_stale_created and o.status = 'created' and o.created_at < now() - interval '24 hours')
    );
  get diagnostics v_archived = row_count;

  select count(*)::integer into v_protected
  from public.wallet_topup_orders o
  where o.archived_at is null
    and (p_user_id is null or o.user_id = p_user_id)
    and (o.status = 'completed' or (o.status = 'created' and o.created_at >= now() - interval '24 hours'));

  insert into public.wallet_financial_audit(actor_user_id, action, details)
  values (auth.uid(), 'recharge_history_archived',
    jsonb_build_object('scope_user_id', p_user_id, 'archived_count', v_archived,
      'protected_active_or_successful_count', v_protected,
      'stale_created_archived', p_archive_stale_created));
  return query select v_archived, v_protected;
end;
$$;
revoke all on function public.admin_archive_recharge_history(uuid,boolean) from public, anon;
grant execute on function public.admin_archive_recharge_history(uuid,boolean) to authenticated;

create or replace function public.set_wallet_payment_history_visibility(
  p_user_id uuid,
  p_hidden boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_is_super_admin boolean;
begin
  if p_user_id is null or p_hidden is null then
    raise exception 'A user and visibility value are required';
  end if;
  select exists (
    select 1 from public.tikora_admins a
    where a.user_id = auth.uid() and a.role = 'super_admin'
  ) into v_is_super_admin;
  if auth.uid() is distinct from p_user_id and not v_is_super_admin then
    raise exception 'You may only change your own payment-history visibility';
  end if;
  insert into public.wallet_payment_history_preferences(user_id, hide_payment_history, updated_by, updated_at)
  values (p_user_id, p_hidden, auth.uid(), now())
  on conflict (user_id) do update
    set hide_payment_history = excluded.hide_payment_history,
        updated_by = excluded.updated_by,
        updated_at = now();
  if v_is_super_admin then
    insert into public.wallet_financial_audit(actor_user_id, action, details)
    values (auth.uid(), 'payment_history_visibility_changed',
      jsonb_build_object('target_user_id', p_user_id, 'hidden', p_hidden));
  end if;
  return true;
end;
$$;
revoke all on function public.set_wallet_payment_history_visibility(uuid,boolean) from public, anon;
grant execute on function public.set_wallet_payment_history_visibility(uuid,boolean) to authenticated;

commit;
