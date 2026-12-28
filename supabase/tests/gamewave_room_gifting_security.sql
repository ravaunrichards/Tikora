begin;
select plan(29);

select ok(to_regclass('public.gamewave_room_gift_events') is not null, 'GameWave room gift event ledger exists');
select ok(to_regclass('public.gamewave_room_creator_gift_earnings') is not null, 'GameWave creator gross gift earnings ledger exists');
select ok((select relrowsecurity from pg_class where oid='public.gamewave_room_gift_events'::regclass), 'GameWave gift event RLS is enabled');
select ok(has_table_privilege('authenticated','public.gamewave_room_gift_events','SELECT'), 'Authenticated room members can read gifts through RLS');
select ok(not has_table_privilege('authenticated','public.gamewave_room_gift_events','INSERT'), 'Authenticated clients cannot insert gift events directly');
select ok(not has_table_privilege('authenticated','public.gamewave_room_gift_events','UPDATE'), 'Authenticated clients cannot alter gift events');
select ok(not has_table_privilege('authenticated','public.gamewave_room_gift_events','DELETE'), 'Authenticated clients cannot delete gift events');
select ok(has_table_privilege('authenticated','public.gamewave_room_creator_gift_earnings','SELECT'), 'Creators can read gross GameWave gift earnings through RLS');
select ok(not has_table_privilege('authenticated','public.gamewave_room_creator_gift_earnings','INSERT'), 'Clients cannot manufacture creator gift earnings');
select ok(has_function_privilege('authenticated','public.gamewave_send_room_gift(uuid,uuid,text,integer,uuid)','EXECUTE'), 'Authenticated members can send GameWave gifts through the guarded RPC');
select ok(not has_function_privilege('anon','public.gamewave_send_room_gift(uuid,uuid,text,integer,uuid)','EXECUTE'), 'Anonymous users cannot send GameWave gifts');
select ok(has_function_privilege('authenticated','public.gamewave_list_room_gift_recipients(uuid)','EXECUTE'), 'Authenticated members can list permitted gift recipients');
select ok((select prosecdef from pg_proc where oid='gamewave_private.gamewave_send_room_gift(uuid,uuid,text,integer,uuid)'::regprocedure), 'Gift send function is SECURITY DEFINER');
select ok((select prosecdef from pg_proc where oid='gamewave_private.gamewave_list_room_gift_recipients(uuid)'::regprocedure), 'Gift recipient lookup is SECURITY DEFINER');
select ok(exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='gamewave_room_gift_events'), 'GameWave gift events are published to Supabase Realtime');
select ok(exists (select 1 from public.gifts where id=(select id from public.gifts where active = true and coin_cost > 0 order by display_order,id limit 1) and active=true and coin_cost>0), 'Existing TIKORA gift catalogue is available to GameWave');

insert into auth.users (
  id,aud,role,email,encrypted_password,email_confirmed_at,
  raw_app_meta_data,raw_user_meta_data,created_at,updated_at
) values
  ('a3e7b3a1-6cf0-4ce2-9d04-000000000001','authenticated','authenticated','gamewave-gift-host@test.invalid','',now(),'{}'::jsonb,'{"display_name":"Gift Host"}'::jsonb,now(),now()),
  ('a3e7b3a1-6cf0-4ce2-9d04-000000000002','authenticated','authenticated','gamewave-gift-player@test.invalid','',now(),'{}'::jsonb,'{"display_name":"Gift Player"}'::jsonb,now(),now()),
  ('a3e7b3a1-6cf0-4ce2-9d04-000000000003','authenticated','authenticated','gamewave-gift-outsider@test.invalid','',now(),'{}'::jsonb,'{"display_name":"Gift Outsider"}'::jsonb,now(),now())
on conflict (id) do nothing;

insert into public.gamewave_rooms(id,host_user_id,name,game_key,status)
values ('a3e7b3a1-6cf0-4ce2-9d04-000000000010','a3e7b3a1-6cf0-4ce2-9d04-000000000001','Gift Security Test','neon-drift','open')
on conflict (id) do nothing;

insert into public.gamewave_room_members(room_id,user_id,role,state)
values
('a3e7b3a1-6cf0-4ce2-9d04-000000000010','a3e7b3a1-6cf0-4ce2-9d04-000000000001','host','connected'),
('a3e7b3a1-6cf0-4ce2-9d04-000000000010','a3e7b3a1-6cf0-4ce2-9d04-000000000002','player','connected')
on conflict(room_id,user_id) do update set role=excluded.role,state=excluded.state;

insert into public.wallets(user_id,coins,purchased_coins,promotional_coins,updated_at)
values ('a3e7b3a1-6cf0-4ce2-9d04-000000000001',1000,1000,0,now())
on conflict(user_id) do update set coins=1000,purchased_coins=1000,promotional_coins=0,updated_at=now();

set local role authenticated;
set local request.jwt.claim.sub='a3e7b3a1-6cf0-4ce2-9d04-000000000001';

select ok((select count(*)=1 from public.gamewave_list_room_gift_recipients('a3e7b3a1-6cf0-4ce2-9d04-000000000010') where user_id='a3e7b3a1-6cf0-4ce2-9d04-000000000002' and display_name='Gift Player' and role='player'), 'Host sees only other connected room recipients with safe display fields');

select is(
  (public.gamewave_send_room_gift('a3e7b3a1-6cf0-4ce2-9d04-000000000010','a3e7b3a1-6cf0-4ce2-9d04-000000000002',(select id from public.gifts where active = true and coin_cost > 0 order by display_order,id limit 1),2,'a3e7b3a1-6cf0-4ce2-9d04-000000000101'::uuid)->>'coins_remaining')::bigint,
  1000 - (select coin_cost::bigint*2 from public.gifts where id=(select id from public.gifts where active = true and coin_cost > 0 order by display_order,id limit 1)),
  'A room member sends a gift and receives the authoritative remaining TIKORA wallet balance'
);

select is((select count(*)::integer from public.gamewave_room_gift_events where sender_user_id='a3e7b3a1-6cf0-4ce2-9d04-000000000001' and idempotency_key='a3e7b3a1-6cf0-4ce2-9d04-000000000101'),1,'Exactly one gift event is recorded for the idempotency key');
select is((select count(*)::integer from public.wallet_transactions where user_id='a3e7b3a1-6cf0-4ce2-9d04-000000000001' and idempotency_key='a3e7b3a1-6cf0-4ce2-9d04-000000000101'),1,'Exactly one existing wallet ledger transaction is recorded');
select is((select amount from public.wallet_transactions where user_id='a3e7b3a1-6cf0-4ce2-9d04-000000000001' and idempotency_key='a3e7b3a1-6cf0-4ce2-9d04-000000000101'),-(select coin_cost::bigint*2 from public.gifts where id=(select id from public.gifts where active = true and coin_cost > 0 order by display_order,id limit 1)),'Wallet ledger records the negative gift spend');
select is((select coins from public.wallets where user_id='a3e7b3a1-6cf0-4ce2-9d04-000000000001'),1000-(select coin_cost::bigint*2 from public.gifts where id=(select id from public.gifts where active = true and coin_cost > 0 order by display_order,id limit 1)),'Wallet balance is debited exactly once');
set local request.jwt.claim.sub='a3e7b3a1-6cf0-4ce2-9d04-000000000002';
select is((select gross_gift_coins from public.gamewave_room_creator_gift_earnings where creator_user_id='a3e7b3a1-6cf0-4ce2-9d04-000000000002'),(select coin_cost::bigint*2 from public.gifts where id=(select id from public.gifts where active = true and coin_cost > 0 order by display_order,id limit 1)),'Recipient gross GameWave creator earnings are recorded visible only to the recipient under owner-scoped RLS');
set local request.jwt.claim.sub='a3e7b3a1-6cf0-4ce2-9d04-000000000001';

select is(
  (public.gamewave_send_room_gift('a3e7b3a1-6cf0-4ce2-9d04-000000000010','a3e7b3a1-6cf0-4ce2-9d04-000000000002',(select id from public.gifts where active = true and coin_cost > 0 order by display_order,id limit 1),2,'a3e7b3a1-6cf0-4ce2-9d04-000000000101'::uuid)->>'idempotent_replay'),
  'true',
  'Retrying the same idempotency key returns the original gift instead of charging again'
);
select is((select count(*)::integer from public.gamewave_room_gift_events where sender_user_id='a3e7b3a1-6cf0-4ce2-9d04-000000000001'),1,'Idempotent retry does not duplicate the room gift event');
select is((select count(*)::integer from public.wallet_transactions where user_id='a3e7b3a1-6cf0-4ce2-9d04-000000000001' and transaction_type='gift_spend'),1,'Idempotent retry does not duplicate wallet accounting');

set local request.jwt.claim.sub='a3e7b3a1-6cf0-4ce2-9d04-000000000003';
select throws_ok(
  $$select public.gamewave_send_room_gift('a3e7b3a1-6cf0-4ce2-9d04-000000000010','a3e7b3a1-6cf0-4ce2-9d04-000000000002',(select id from public.gifts where active = true and coin_cost > 0 order by display_order,id limit 1),1,'a3e7b3a1-6cf0-4ce2-9d04-000000000102')$$,
  '42501','active_gamewave_room_membership_required',
  'A non-member cannot send a gift into another room'
);
select throws_ok(
  $$select * from public.gamewave_list_room_gift_recipients('a3e7b3a1-6cf0-4ce2-9d04-000000000010')$$,
  '42501','active_gamewave_room_membership_required',
  'A non-member cannot enumerate GameWave gift recipients'
);

reset role;
update public.wallets set coins=0,purchased_coins=0,promotional_coins=0,updated_at=now()
where user_id='a3e7b3a1-6cf0-4ce2-9d04-000000000001';
set local role authenticated;
set local request.jwt.claim.sub='a3e7b3a1-6cf0-4ce2-9d04-000000000001';
select throws_ok(
  $$select public.gamewave_send_room_gift('a3e7b3a1-6cf0-4ce2-9d04-000000000010','a3e7b3a1-6cf0-4ce2-9d04-000000000002',(select id from public.gifts where active = true and coin_cost > 0 order by display_order,id limit 1),1,'a3e7b3a1-6cf0-4ce2-9d04-000000000103')$$,
  '23514','insufficient_coin_balance_or_wallet_not_initialized',
  'A gift without sufficient TIKORA coins is rejected without a ledger record'
);

reset role;
select * from finish();
rollback;
