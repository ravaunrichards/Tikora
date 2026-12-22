-- Tikora LIVE Goody Bag and Treasure Box rewards.
-- All funding and payouts are performed in atomic server-side transactions.
begin;

create table if not exists public.live_reward_drops (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  drop_type text not null check (drop_type in ('goody_bag','treasure_box')),
  title text not null check (char_length(title) between 1 and 60),
  reward_per_winner bigint not null check (reward_per_winner between 1 and 1000000),
  winner_count integer not null check (winner_count between 1 and 100),
  winners_selected integer not null default 0 check (winners_selected between 0 and 100),
  ends_at timestamptz not null,
  status text not null default 'active' check (status in ('active','completed','cancelled')),
  funded_coins bigint not null check (funded_coins > 0),
  refunded_coins bigint not null default 0 check (refunded_coins >= 0),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint live_reward_drop_funding_check check (funded_coins = reward_per_winner * winner_count),
  constraint live_reward_drop_refund_check check (refunded_coins <= funded_coins)
);
create index if not exists live_reward_drops_room_status_idx on public.live_reward_drops(room_id,status,ends_at desc);
create table if not exists public.live_reward_entries (
  id uuid primary key default gen_random_uuid(),
  drop_id uuid not null references public.live_reward_drops(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'entered' check (status in ('entered','winner','claimed')),
  reward_coins bigint not null default 0 check (reward_coins >= 0),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  unique(drop_id,user_id)
);
create index if not exists live_reward_entries_drop_status_idx on public.live_reward_entries(drop_id,status,created_at);
alter table public.live_reward_drops enable row level security;
alter table public.live_reward_entries enable row level security;
revoke all on public.live_reward_drops, public.live_reward_entries from anon, authenticated;
grant select on public.live_reward_drops, public.live_reward_entries to authenticated;
drop policy if exists "authorized LIVE viewers can read reward drops" on public.live_reward_drops;
create policy "authorized LIVE viewers can read reward drops" on public.live_reward_drops
 for select to authenticated using (public.can_view_tikora_live_room(room_id));
drop policy if exists "users can read their own reward entries and hosts can inspect entries" on public.live_reward_entries;
create policy "users can read their own reward entries and hosts can inspect entries" on public.live_reward_entries
 for select to authenticated using (
   user_id = (select auth.uid()) or exists (
     select 1 from public.live_reward_drops d where d.id = drop_id and d.creator_id = (select auth.uid())
   )
);

alter table public.wallet_transactions drop constraint if exists wallet_transactions_transaction_type_check;
alter table public.wallet_transactions add constraint wallet_transactions_transaction_type_check
 check (transaction_type = any (array[
  'purchase','gift_spend','refund','admin_adjustment','promotional_credit','chargeback',
  'live_reward_fund','live_reward_payout','live_reward_refund'
 ]::text[]));

create or replace function public.get_tikora_live_reward_drops(p_room_id uuid)
returns table(
 id uuid, room_id uuid, creator_id uuid, drop_type text, title text,
 reward_per_winner bigint, winner_count integer, winners_selected integer,
 ends_at timestamptz, status text, created_at timestamptz,
 participant_count bigint, claimed_count bigint
)
language plpgsql security definer stable
set search_path = '' set row_security = off
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not public.can_view_tikora_live_room(p_room_id) then raise exception 'You cannot view this LIVE room'; end if;
 return query select d.id,d.room_id,d.creator_id,d.drop_type,d.title,d.reward_per_winner,d.winner_count,d.winners_selected,d.ends_at,d.status,d.created_at,
  (select count(*) from public.live_reward_entries e where e.drop_id=d.id),
  (select count(*) from public.live_reward_entries e where e.drop_id=d.id and e.status in ('winner','claimed'))
 from public.live_reward_drops d where d.room_id=p_room_id and d.status='active'
 order by d.created_at desc limit 10;
end; $$;
revoke all on function public.get_tikora_live_reward_drops(uuid) from public,anon;
grant execute on function public.get_tikora_live_reward_drops(uuid) to authenticated;

create or replace function public.create_tikora_live_reward_drop(
 p_room_id uuid,p_drop_type text,p_title text,p_reward_per_winner bigint,p_winner_count integer,p_duration_seconds integer
) returns jsonb
language plpgsql security definer
set search_path = '' set row_security = off
as $$
declare v_user uuid:=auth.uid(); v_host uuid; v_total bigint; v_balance bigint; v_id uuid;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if p_drop_type not in ('goody_bag','treasure_box') then raise exception 'Invalid reward type'; end if;
 if p_reward_per_winner not between 1 and 1000000 or p_winner_count not between 1 and 100 then raise exception 'Invalid reward configuration'; end if;
 if p_duration_seconds not in (30,60,120,180,300) then raise exception 'Invalid duration'; end if;
 if nullif(trim(p_title),'') is null or char_length(p_title)>60 then raise exception 'Enter a title up to 60 characters'; end if;
 select host_id into v_host from public.live_rooms where id=p_room_id and status='live' for update;
 if v_host is distinct from v_user then raise exception 'Only the LIVE host can launch a reward'; end if;
 if not exists(select 1 from public.wallets where user_id=v_user) then raise exception 'Host wallet is not initialized'; end if;
 v_total:=p_reward_per_winner::bigint*p_winner_count::bigint;
 update public.wallets set coins=coins-v_total,updated_at=now() where user_id=v_user and coins>=v_total returning coins into v_balance;
 if v_balance is null then raise exception 'Insufficient coin balance'; end if;
 insert into public.live_reward_drops(room_id,creator_id,drop_type,title,reward_per_winner,winner_count,ends_at,funded_coins)
 values(p_room_id,v_user,p_drop_type,trim(p_title),p_reward_per_winner,p_winner_count,now()+make_interval(secs=>p_duration_seconds),v_total) returning id into v_id;
 insert into public.wallet_transactions(user_id,transaction_type,amount,reference_id,note)
 values(v_user,'live_reward_fund',-v_total,v_id,'Funded LIVE '||replace(p_drop_type,'_',' '));
 return jsonb_build_object('drop_id',v_id,'coins_remaining',v_balance,'funded_coins',v_total);
end; $$;
revoke all on function public.create_tikora_live_reward_drop(uuid,text,text,bigint,integer,integer) from public,anon;
grant execute on function public.create_tikora_live_reward_drop(uuid,text,text,bigint,integer,integer) to authenticated;

create or replace function public.enter_tikora_live_goody_bag(p_drop_id uuid)
returns jsonb language plpgsql security definer
set search_path = '' set row_security = off
as $$
declare v_user uuid:=auth.uid(); v_drop public.live_reward_drops%rowtype;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 select * into v_drop from public.live_reward_drops where id=p_drop_id for update;
 if not found or v_drop.drop_type<>'goody_bag' or v_drop.status<>'active' or v_drop.ends_at<=now() then raise exception 'Goody Bag entry is closed'; end if;
 if v_user=v_drop.creator_id then raise exception 'The host cannot enter their own Goody Bag'; end if;
 if not public.can_view_tikora_live_room(v_drop.room_id) then raise exception 'You cannot participate in this LIVE'; end if;
 insert into public.live_reward_entries(drop_id,user_id) values(p_drop_id,v_user) on conflict(drop_id,user_id) do nothing;
 if not found then return jsonb_build_object('entered',true,'already_entered',true); end if;
 return jsonb_build_object('entered',true,'already_entered',false);
end; $$;
revoke all on function public.enter_tikora_live_goody_bag(uuid) from public,anon;
grant execute on function public.enter_tikora_live_goody_bag(uuid) to authenticated;

create or replace function public.claim_tikora_live_treasure_box(p_drop_id uuid)
returns jsonb language plpgsql security definer
set search_path = '' set row_security = off
as $$
declare v_user uuid:=auth.uid(); v_drop public.live_reward_drops%rowtype; v_count integer; v_balance bigint; v_entry uuid;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 select * into v_drop from public.live_reward_drops where id=p_drop_id for update;
 if not found or v_drop.drop_type<>'treasure_box' or v_drop.status<>'active' or v_drop.ends_at<=now() then raise exception 'Treasure Box is closed'; end if;
 if v_user=v_drop.creator_id then raise exception 'The host cannot claim their own Treasure Box'; end if;
 if not public.can_view_tikora_live_room(v_drop.room_id) then raise exception 'You cannot participate in this LIVE'; end if;
 select count(*) into v_count from public.live_reward_entries where drop_id=p_drop_id and status='claimed';
 if v_count>=v_drop.winner_count then raise exception 'All Treasure Box rewards have been claimed'; end if;
 insert into public.live_reward_entries(drop_id,user_id,status,reward_coins,paid_at)
 values(p_drop_id,v_user,'claimed',v_drop.reward_per_winner,now())
 on conflict(drop_id,user_id) do nothing returning id into v_entry;
 if v_entry is null then raise exception 'You have already claimed or entered this reward'; end if;
 update public.wallets set coins=coins+v_drop.reward_per_winner,promotional_coins=promotional_coins+v_drop.reward_per_winner,updated_at=now()
 where user_id=v_user returning coins into v_balance;
 if v_balance is null then raise exception 'Your wallet is not initialized'; end if;
 insert into public.wallet_transactions(user_id,transaction_type,amount,reference_id,note)
 values(v_user,'live_reward_payout',v_drop.reward_per_winner,p_drop_id,'LIVE Treasure Box reward');
 update public.live_reward_drops set winners_selected=winners_selected+1,
 status=case when winners_selected+1>=winner_count then 'completed' else status end,
 completed_at=case when winners_selected+1>=winner_count then now() else completed_at end
 where id=p_drop_id;
 return jsonb_build_object('claimed',true,'coins_awarded',v_drop.reward_per_winner,'coins_remaining',v_balance);
end; $$;
revoke all on function public.claim_tikora_live_treasure_box(uuid) from public,anon;
grant execute on function public.claim_tikora_live_treasure_box(uuid) to authenticated;

create or replace function public.draw_tikora_live_goody_bag_winners(p_drop_id uuid)
returns jsonb language plpgsql security definer
set search_path = '' set row_security = off
as $$
declare v_user uuid:=auth.uid(); v_drop public.live_reward_drops%rowtype; v_count integer:=0; v_balance bigint; v_entry record; v_refund bigint;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 select * into v_drop from public.live_reward_drops where id=p_drop_id for update;
 if not found or v_drop.drop_type<>'goody_bag' or v_drop.status<>'active' then raise exception 'Goody Bag is not active'; end if;
 if v_drop.creator_id<>v_user then raise exception 'Only the host can draw winners'; end if;
 if v_drop.ends_at>now() then raise exception 'The Goody Bag timer has not ended'; end if;
 if exists(select 1 from public.live_reward_entries where drop_id=p_drop_id and status='winner') then raise exception 'Winners have already been selected'; end if;
 for v_entry in
  select id,user_id from public.live_reward_entries where drop_id=p_drop_id and status='entered'
  order by gen_random_uuid() limit v_drop.winner_count
 loop
  update public.wallets set coins=coins+v_drop.reward_per_winner,promotional_coins=promotional_coins+v_drop.reward_per_winner,updated_at=now()
   where user_id=v_entry.user_id returning coins into v_balance;
  if v_balance is null then raise exception 'A winner wallet is not initialized; draw was rolled back'; end if;
  update public.live_reward_entries set status='winner',reward_coins=v_drop.reward_per_winner,paid_at=now() where id=v_entry.id;
  insert into public.wallet_transactions(user_id,transaction_type,amount,reference_id,note)
   values(v_entry.user_id,'live_reward_payout',v_drop.reward_per_winner,p_drop_id,'LIVE Goody Bag prize');
  v_count:=v_count+1;
 end loop;
 v_refund:=v_drop.funded_coins-(v_count*v_drop.reward_per_winner);
 if v_refund>0 then
  update public.wallets set coins=coins+v_refund,updated_at=now() where user_id=v_user returning coins into v_balance;
  if v_balance is null then raise exception 'Host wallet unavailable for unused reward refund'; end if;
  insert into public.wallet_transactions(user_id,transaction_type,amount,reference_id,note)
   values(v_user,'live_reward_refund',v_refund,p_drop_id,'Unused LIVE Goody Bag reward refund');
 end if;
 update public.live_reward_drops set winners_selected=v_count,refunded_coins=v_refund,status='completed',completed_at=now() where id=p_drop_id;
 return jsonb_build_object('winner_count',v_count,'refunded_coins',v_refund);
end; $$;
revoke all on function public.draw_tikora_live_goody_bag_winners(uuid) from public,anon;
grant execute on function public.draw_tikora_live_goody_bag_winners(uuid) to authenticated;

-- Return unclaimed Treasure Box funding to the creator when the countdown has expired.
create or replace function public.expire_tikora_live_treasure_box(p_drop_id uuid)
returns jsonb language plpgsql security definer
set search_path = '' set row_security = off
as $$
declare v_user uuid:=auth.uid(); v_drop public.live_reward_drops%rowtype; v_claimed integer; v_refund bigint; v_balance bigint;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 select * into v_drop from public.live_reward_drops where id=p_drop_id for update;
 if not found or v_drop.drop_type<>'treasure_box' or v_drop.status<>'active' then raise exception 'Treasure Box is not active'; end if;
 if v_drop.creator_id<>v_user then raise exception 'Only the host can close this Treasure Box'; end if;
 if v_drop.ends_at>now() then raise exception 'The Treasure Box timer has not ended'; end if;
 select count(*) into v_claimed from public.live_reward_entries where drop_id=p_drop_id and status='claimed';
 v_refund:=v_drop.funded_coins-(v_claimed*v_drop.reward_per_winner);
 if v_refund>0 then
  update public.wallets set coins=coins+v_refund,updated_at=now() where user_id=v_user returning coins into v_balance;
  if v_balance is null then raise exception 'Host wallet unavailable for unused reward refund'; end if;
  insert into public.wallet_transactions(user_id,transaction_type,amount,reference_id,note)
   values(v_user,'live_reward_refund',v_refund,p_drop_id,'Unclaimed LIVE Treasure Box refund');
 end if;
 update public.live_reward_drops set refunded_coins=v_refund,status='completed',completed_at=now() where id=p_drop_id;
 return jsonb_build_object('claimed_count',v_claimed,'refunded_coins',v_refund);
end; $$;
revoke all on function public.expire_tikora_live_treasure_box(uuid) from public,anon;
grant execute on function public.expire_tikora_live_treasure_box(uuid) to authenticated;

-- Realtime changes expose only safe aggregate state through the read RPC; entries remain row-protected.
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='live_reward_drops') then
  alter publication supabase_realtime add table public.live_reward_drops;
 end if;
end $$;
commit;
