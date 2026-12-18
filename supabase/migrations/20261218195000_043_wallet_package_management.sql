-- Administrator-managed wallet packages and custom coin pricing.
begin;

alter table public.wallet_topup_orders
  alter column package_id drop not null;

create table if not exists public.wallet_topup_settings (
  id boolean primary key default true check (id = true),
  currency_code text not null default 'USD' check (currency_code ~ '^[A-Z]{3}$'),
  price_per_coin numeric(12,6),
  min_custom_coins bigint not null default 100 check (min_custom_coins > 0),
  max_custom_coins bigint not null default 100000 check (max_custom_coins >= min_custom_coins),
  custom_enabled boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  check (price_per_coin is null or price_per_coin > 0),
  check (not custom_enabled or price_per_coin is not null)
);

insert into public.wallet_topup_settings (id)
values (true)
on conflict (id) do nothing;

alter table public.wallet_topup_settings enable row level security;
revoke all on public.wallet_topup_settings from anon, authenticated;
grant select on public.wallet_topup_settings to authenticated;
drop policy if exists "signed-in users can read public coin pricing" on public.wallet_topup_settings;
create policy "signed-in users can read public coin pricing"
  on public.wallet_topup_settings for select to authenticated
  using (true);

create or replace function public.admin_list_wallet_topup_packages()
returns table (
  id uuid, label text, coins bigint, amount numeric, currency_code text,
  display_order integer, active boolean, created_at timestamptz, updated_at timestamptz
)
language plpgsql stable security definer
set search_path = '' set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  return query
    select p.id,p.label,p.coins,p.amount,p.currency_code,p.display_order,p.active,p.created_at,p.updated_at
    from public.wallet_topup_packages p
    order by p.display_order,p.coins;
end;
$$;
revoke all on function public.admin_list_wallet_topup_packages() from public, anon;
grant execute on function public.admin_list_wallet_topup_packages() to authenticated;

create or replace function public.admin_save_wallet_topup_package(
  p_id uuid,
  p_label text,
  p_coins bigint,
  p_amount numeric,
  p_currency_code text,
  p_display_order integer,
  p_active boolean
)
returns uuid
language plpgsql security definer
set search_path = '' set row_security = off
as $$
declare v_id uuid;
begin
  perform public.require_tikora_admin();
  if nullif(trim(coalesce(p_label,'')),'') is null or char_length(p_label)>80
     or p_coins is null or p_coins<=0 or p_amount is null or p_amount<=0
     or p_currency_code is null or p_currency_code !~ '^[A-Z]{3}
    raise exception 'Enter a valid package name, coin quantity, price, currency and display order';
  end if;

  if p_id is null then
    insert into public.wallet_topup_packages(label,coins,amount,currency_code,display_order,active)
    values(trim(p_label),p_coins,p_amount,p_currency_code,p_display_order,coalesce(p_active,false))
    returning id into v_id;
  else
    update public.wallet_topup_packages
    set label=trim(p_label),coins=p_coins,amount=p_amount,currency_code=p_currency_code,
        display_order=p_display_order,active=coalesce(p_active,false),updated_at=now()
    where id=p_id returning id into v_id;
    if v_id is null then raise exception 'Coin package was not found'; end if;
  end if;

  insert into public.tikora_admin_audit_log(actor_user_id,action,target_record_id,details)
  values(auth.uid(),'wallet_package_saved',v_id,jsonb_build_object(
    'label',trim(p_label),'coins',p_coins,'amount',p_amount,
    'currency_code',p_currency_code,'active',coalesce(p_active,false)));
  return v_id;
end;
$$;
revoke all on function public.admin_save_wallet_topup_package(uuid,text,bigint,numeric,text,integer,boolean) from public, anon;
grant execute on function public.admin_save_wallet_topup_package(uuid,text,bigint,numeric,text,integer,boolean) to authenticated;

create or replace function public.admin_save_wallet_topup_settings(
  p_currency_code text,
  p_price_per_coin numeric,
  p_min_custom_coins bigint,
  p_max_custom_coins bigint,
  p_custom_enabled boolean
)
returns boolean
language plpgsql security definer
set search_path = '' set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  if p_currency_code is null or p_currency_code !~ '^[A-Z]{3}
     or p_min_custom_coins is null or p_min_custom_coins<=0
     or p_max_custom_coins is null or p_max_custom_coins<p_min_custom_coins
     or p_max_custom_coins>100000000
     or (coalesce(p_custom_enabled,false) and (p_price_per_coin is null or p_price_per_coin<=0))
     or (p_price_per_coin is not null and p_price_per_coin<=0) then
    raise exception 'Enter valid custom coin pricing, currency and minimum/maximum quantities';
  end if;

  update public.wallet_topup_settings
  set currency_code=p_currency_code,
      price_per_coin=p_price_per_coin,
      min_custom_coins=p_min_custom_coins,
      max_custom_coins=p_max_custom_coins,
      custom_enabled=coalesce(p_custom_enabled,false),
      updated_by=auth.uid(),
      updated_at=now()
  where id=true;

  insert into public.tikora_admin_audit_log(actor_user_id,action,details)
  values(auth.uid(),'wallet_custom_pricing_updated',jsonb_build_object(
    'currency_code',p_currency_code,'price_per_coin',p_price_per_coin,
    'min_custom_coins',p_min_custom_coins,'max_custom_coins',p_max_custom_coins,
    'custom_enabled',coalesce(p_custom_enabled,false)));
  return true;
end;
$$;
revoke all on function public.admin_save_wallet_topup_settings(text,numeric,bigint,bigint,boolean) from public, anon;
grant execute on function public.admin_save_wallet_topup_settings(text,numeric,bigint,bigint,boolean) to authenticated;

commit;
 or p_display_order is null then
    raise exception 'Enter a valid package name, coin quantity, price, currency and display order';
  end if;

  if p_id is null then
    insert into public.wallet_topup_packages(label,coins,amount,currency_code,display_order,active)
    values(trim(p_label),p_coins,p_amount,p_currency_code,p_display_order,coalesce(p_active,false))
    returning id into v_id;
  else
    update public.wallet_topup_packages
    set label=trim(p_label),coins=p_coins,amount=p_amount,currency_code=p_currency_code,
        display_order=p_display_order,active=coalesce(p_active,false),updated_at=now()
    where id=p_id returning id into v_id;
    if v_id is null then raise exception 'Coin package was not found'; end if;
  end if;

  insert into public.tikora_admin_audit_log(actor_user_id,action,target_record_id,details)
  values(auth.uid(),'wallet_package_saved',v_id,jsonb_build_object(
    'label',trim(p_label),'coins',p_coins,'amount',p_amount,
    'currency_code',p_currency_code,'active',coalesce(p_active,false)));
  return v_id;
end;
$$;
revoke all on function public.admin_save_wallet_topup_package(uuid,text,bigint,numeric,text,integer,boolean) from public, anon;
grant execute on function public.admin_save_wallet_topup_package(uuid,text,bigint,numeric,text,integer,boolean) to authenticated;

create or replace function public.admin_save_wallet_topup_settings(
  p_currency_code text,
  p_price_per_coin numeric,
  p_min_custom_coins bigint,
  p_max_custom_coins bigint,
  p_custom_enabled boolean
)
returns boolean
language plpgsql security definer
set search_path = '' set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  if p_currency_code !~ '^[A-Z]{3}$'
     or p_min_custom_coins is null or p_min_custom_coins<=0
     or p_max_custom_coins is null or p_max_custom_coins<p_min_custom_coins
     or p_max_custom_coins>100000000
     or (coalesce(p_custom_enabled,false) and (p_price_per_coin is null or p_price_per_coin<=0))
     or (p_price_per_coin is not null and p_price_per_coin<=0) then
    raise exception 'Enter valid custom coin pricing, currency and minimum/maximum quantities';
  end if;

  update public.wallet_topup_settings
  set currency_code=p_currency_code,
      price_per_coin=p_price_per_coin,
      min_custom_coins=p_min_custom_coins,
      max_custom_coins=p_max_custom_coins,
      custom_enabled=coalesce(p_custom_enabled,false),
      updated_by=auth.uid(),
      updated_at=now()
  where id=true;

  insert into public.tikora_admin_audit_log(actor_user_id,action,details)
  values(auth.uid(),'wallet_custom_pricing_updated',jsonb_build_object(
    'currency_code',p_currency_code,'price_per_coin',p_price_per_coin,
    'min_custom_coins',p_min_custom_coins,'max_custom_coins',p_max_custom_coins,
    'custom_enabled',coalesce(p_custom_enabled,false)));
  return true;
end;
$$;
revoke all on function public.admin_save_wallet_topup_settings(text,numeric,bigint,bigint,boolean) from public, anon;
grant execute on function public.admin_save_wallet_topup_settings(text,numeric,bigint,bigint,boolean) to authenticated;

commit;

     or p_min_custom_coins is null or p_min_custom_coins<=0
     or p_max_custom_coins is null or p_max_custom_coins<p_min_custom_coins
     or p_max_custom_coins>100000000
     or (coalesce(p_custom_enabled,false) and (p_price_per_coin is null or p_price_per_coin<=0))
     or (p_price_per_coin is not null and p_price_per_coin<=0) then
    raise exception 'Enter valid custom coin pricing, currency and minimum/maximum quantities';
  end if;

  update public.wallet_topup_settings
  set currency_code=p_currency_code,
      price_per_coin=p_price_per_coin,
      min_custom_coins=p_min_custom_coins,
      max_custom_coins=p_max_custom_coins,
      custom_enabled=coalesce(p_custom_enabled,false),
      updated_by=auth.uid(),
      updated_at=now()
  where id=true;

  insert into public.tikora_admin_audit_log(actor_user_id,action,details)
  values(auth.uid(),'wallet_custom_pricing_updated',jsonb_build_object(
    'currency_code',p_currency_code,'price_per_coin',p_price_per_coin,
    'min_custom_coins',p_min_custom_coins,'max_custom_coins',p_max_custom_coins,
    'custom_enabled',coalesce(p_custom_enabled,false)));
  return true;
end;
$$;
revoke all on function public.admin_save_wallet_topup_settings(text,numeric,bigint,bigint,boolean) from public, anon;
grant execute on function public.admin_save_wallet_topup_settings(text,numeric,bigint,bigint,boolean) to authenticated;

commit;
 or p_display_order is null then
    raise exception 'Enter a valid package name, coin quantity, price, currency and display order';
  end if;

  if p_id is null then
    insert into public.wallet_topup_packages(label,coins,amount,currency_code,display_order,active)
    values(trim(p_label),p_coins,p_amount,p_currency_code,p_display_order,coalesce(p_active,false))
    returning id into v_id;
  else
    update public.wallet_topup_packages
    set label=trim(p_label),coins=p_coins,amount=p_amount,currency_code=p_currency_code,
        display_order=p_display_order,active=coalesce(p_active,false),updated_at=now()
    where id=p_id returning id into v_id;
    if v_id is null then raise exception 'Coin package was not found'; end if;
  end if;

  insert into public.tikora_admin_audit_log(actor_user_id,action,target_record_id,details)
  values(auth.uid(),'wallet_package_saved',v_id,jsonb_build_object(
    'label',trim(p_label),'coins',p_coins,'amount',p_amount,
    'currency_code',p_currency_code,'active',coalesce(p_active,false)));
  return v_id;
end;
$$;
revoke all on function public.admin_save_wallet_topup_package(uuid,text,bigint,numeric,text,integer,boolean) from public, anon;
grant execute on function public.admin_save_wallet_topup_package(uuid,text,bigint,numeric,text,integer,boolean) to authenticated;

create or replace function public.admin_save_wallet_topup_settings(
  p_currency_code text,
  p_price_per_coin numeric,
  p_min_custom_coins bigint,
  p_max_custom_coins bigint,
  p_custom_enabled boolean
)
returns boolean
language plpgsql security definer
set search_path = '' set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  if p_currency_code !~ '^[A-Z]{3}$'
     or p_min_custom_coins is null or p_min_custom_coins<=0
     or p_max_custom_coins is null or p_max_custom_coins<p_min_custom_coins
     or p_max_custom_coins>100000000
     or (coalesce(p_custom_enabled,false) and (p_price_per_coin is null or p_price_per_coin<=0))
     or (p_price_per_coin is not null and p_price_per_coin<=0) then
    raise exception 'Enter valid custom coin pricing, currency and minimum/maximum quantities';
  end if;

  update public.wallet_topup_settings
  set currency_code=p_currency_code,
      price_per_coin=p_price_per_coin,
      min_custom_coins=p_min_custom_coins,
      max_custom_coins=p_max_custom_coins,
      custom_enabled=coalesce(p_custom_enabled,false),
      updated_by=auth.uid(),
      updated_at=now()
  where id=true;

  insert into public.tikora_admin_audit_log(actor_user_id,action,details)
  values(auth.uid(),'wallet_custom_pricing_updated',jsonb_build_object(
    'currency_code',p_currency_code,'price_per_coin',p_price_per_coin,
    'min_custom_coins',p_min_custom_coins,'max_custom_coins',p_max_custom_coins,
    'custom_enabled',coalesce(p_custom_enabled,false)));
  return true;
end;
$$;
revoke all on function public.admin_save_wallet_topup_settings(text,numeric,bigint,bigint,boolean) from public, anon;
grant execute on function public.admin_save_wallet_topup_settings(text,numeric,bigint,bigint,boolean) to authenticated;

commit;
