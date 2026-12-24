begin;

create table if not exists public.admin_promotional_coin_campaigns (
  id uuid primary key,
  sender_id uuid not null references public.profiles(id),
  coins_per_user bigint not null check (coins_per_user between 1 and 1000000000),
  recipient_count bigint not null check (recipient_count > 0),
  total_coins bigint not null check (total_coins > 0),
  admin_note text,
  created_at timestamptz not null default now()
);
create index if not exists admin_promotional_coin_campaigns_sender_created_idx
  on public.admin_promotional_coin_campaigns(sender_id, created_at desc);
alter table public.admin_promotional_coin_campaigns enable row level security;
revoke all on public.admin_promotional_coin_campaigns from public, anon, authenticated;

create or replace function public.admin_count_active_promotional_coin_recipients()
returns bigint
language plpgsql
stable
security definer
set search_path = ''
set row_security = 'off'
as $$
declare
  v_sender_id uuid := auth.uid();
  v_role text;
  v_username text;
  v_count bigint;
begin
  perform public.require_tikora_admin();
  select a.role,p.username into v_role,v_username
  from public.tikora_admins a
  join public.profiles p on p.id=a.user_id
  where a.user_id=v_sender_id;
  if v_role <> 'super_admin' or v_username <> 'tikora.administrator' then
    raise exception 'Only the official Tikora Super Admin account can run promotional coin campaigns'
      using errcode='42501';
  end if;
  select count(*) into v_count
  from public.profiles p
  left join public.account_lifecycle l on l.user_id=p.id
  where p.id <> v_sender_id
    and coalesce(l.status,'active')='active'
    and public.is_tikora_account_active(p.id);
  return coalesce(v_count,0);
end;
$$;
revoke all on function public.admin_count_active_promotional_coin_recipients() from public, anon;
grant execute on function public.admin_count_active_promotional_coin_recipients() to authenticated;

create or replace function public.admin_send_promotional_coins_to_all(
  p_campaign_id uuid,
  p_coins_per_user bigint,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $$
declare
  v_sender_id uuid := auth.uid();
  v_role text;
  v_username text;
  v_sender_name text;
  v_recipient_count bigint;
  v_total_numeric numeric;
  v_total bigint;
  v_remaining bigint;
  v_promotional_remaining bigint;
  v_created_id uuid;
  v_existing public.admin_promotional_coin_campaigns%rowtype;
  v_note text := nullif(left(btrim(coalesce(p_note,'')),240),'');
begin
  perform public.require_tikora_admin();
  select a.role,p.username,p.display_name
    into v_role,v_username,v_sender_name
  from public.tikora_admins a
  join public.profiles p on p.id=a.user_id
  where a.user_id=v_sender_id;
  if v_role <> 'super_admin' or v_username <> 'tikora.administrator' then
    raise exception 'Only the official Tikora Super Admin account can send promotional coins to all users'
      using errcode='42501';
  end if;
  if p_campaign_id is null then raise exception 'A campaign id is required'; end if;
  if p_coins_per_user is null or p_coins_per_user < 1 or p_coins_per_user > 1000000000 then
    raise exception 'Promotional coins per user must be between 1 and 1000000000';
  end if;

  insert into public.admin_promotional_coin_campaigns(
    id,sender_id,coins_per_user,recipient_count,total_coins,admin_note
  ) values (p_campaign_id,v_sender_id,p_coins_per_user,1,p_coins_per_user,v_note)
  on conflict (id) do nothing
  returning id into v_created_id;

  if v_created_id is null then
    select * into v_existing from public.admin_promotional_coin_campaigns
    where id=p_campaign_id for update;
    if v_existing.sender_id <> v_sender_id or v_existing.coins_per_user <> p_coins_per_user then
      raise exception 'Campaign id was already used for a different request';
    end if;
    return jsonb_build_object(
      'campaign_id',v_existing.id,'recipient_count',v_existing.recipient_count,
      'coins_per_user',v_existing.coins_per_user,'total_coins',v_existing.total_coins,
      'coins_remaining',null,'already_processed',true
    );
  end if;

  select count(*) into v_recipient_count
  from public.profiles p
  left join public.account_lifecycle l on l.user_id=p.id
  where p.id <> v_sender_id
    and coalesce(l.status,'active')='active'
    and public.is_tikora_account_active(p.id);

  if v_recipient_count < 1 then raise exception 'There are no eligible active users to receive promotional coins'; end if;
  v_total_numeric := p_coins_per_user::numeric * v_recipient_count::numeric;
  if v_total_numeric > 9223372036854775807 then raise exception 'Campaign total exceeds the supported wallet limit'; end if;
  v_total := v_total_numeric::bigint;

  update public.wallets
  set coins=coins-v_total,promotional_coins=promotional_coins-v_total,updated_at=now()
  where user_id=v_sender_id and promotional_coins>=v_total
  returning wallets.coins,wallets.promotional_coins into v_remaining,v_promotional_remaining;
  if v_remaining is null then
    raise exception 'Insufficient promotional reserve. This campaign requires % coins.',v_total;
  end if;

  update public.admin_promotional_coin_campaigns
  set recipient_count=v_recipient_count,total_coins=v_total
  where id=p_campaign_id;

  insert into public.wallets(user_id,coins,purchased_coins,promotional_coins)
  select p.id,p_coins_per_user,0,p_coins_per_user
  from public.profiles p
  left join public.account_lifecycle l on l.user_id=p.id
  where p.id <> v_sender_id
    and coalesce(l.status,'active')='active'
    and public.is_tikora_account_active(p.id)
  on conflict (user_id) do update
    set coins=public.wallets.coins+excluded.coins,
        promotional_coins=public.wallets.promotional_coins+excluded.promotional_coins,
        updated_at=now();

  insert into public.wallet_transactions(user_id,transaction_type,amount,reference_id,note,idempotency_key)
  select p.id,'promotional_credit',p_coins_per_user,p_campaign_id,
    'Tikora promotional coin campaign: '||p_coins_per_user::text||' coins',
    md5(p_campaign_id::text||':'||p.id::text)::uuid
  from public.profiles p
  left join public.account_lifecycle l on l.user_id=p.id
  where p.id <> v_sender_id
    and coalesce(l.status,'active')='active'
    and public.is_tikora_account_active(p.id);

  insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
  select p.id,'promotional_coins','Tikora sent you promotional coins',
    coalesce(v_sender_name,'Tikora Administrator')||' credited '||p_coins_per_user::text||
      ' promotional coins to your wallet.'||
      case when v_note is null then '' else ' Note: '||v_note end,
    p_campaign_id
  from public.profiles p
  left join public.account_lifecycle l on l.user_id=p.id
  where p.id <> v_sender_id
    and coalesce(l.status,'active')='active'
    and public.is_tikora_account_active(p.id);

  insert into public.wallet_transactions(user_id,transaction_type,amount,reference_id,note,idempotency_key)
  values(v_sender_id,'promotional_campaign_spend',-v_total,p_campaign_id,
    'Promotional coin campaign to '||v_recipient_count::text||' active users',
    p_campaign_id);

  insert into public.tikora_admin_audit_log(actor_user_id,action,target_record_id,details)
  values(v_sender_id,'promotional_coins_sent_to_all',p_campaign_id,
    jsonb_build_object(
      'campaign_id',p_campaign_id,'recipient_count',v_recipient_count,
      'coins_per_user',p_coins_per_user,'total_coins',v_total,
      'promotional_coins_remaining',v_promotional_remaining,'admin_note',v_note
    ));

  return jsonb_build_object(
    'campaign_id',p_campaign_id,'recipient_count',v_recipient_count,
    'coins_per_user',p_coins_per_user,'total_coins',v_total,
    'coins_remaining',v_remaining,'promotional_coins_remaining',v_promotional_remaining,
    'already_processed',false
  );
end;
$$;
revoke all on function public.admin_send_promotional_coins_to_all(uuid,bigint,text) from public, anon;
grant execute on function public.admin_send_promotional_coins_to_all(uuid,bigint,text) to authenticated;

commit;