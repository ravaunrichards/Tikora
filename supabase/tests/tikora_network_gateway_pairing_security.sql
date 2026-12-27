begin;
select plan(29);

select ok(to_regclass('public.tikora_network_pairing_sessions') is not null,
  'One-time gateway pairing sessions table exists');
select ok(to_regclass('public.tikora_network_gateway_request_nonces') is not null,
  'Gateway replay-protection nonce table exists');
select ok(
  (select relrowsecurity from pg_class where oid='public.tikora_network_pairing_sessions'::regclass),
  'Pairing sessions enforce RLS'
);
select ok(
  (select relrowsecurity from pg_class where oid='public.tikora_network_gateway_request_nonces'::regclass),
  'Gateway request nonces enforce RLS'
);
select ok(
  not has_table_privilege('authenticated','public.tikora_network_pairing_sessions','SELECT')
  and not has_table_privilege('anon','public.tikora_network_pairing_sessions','SELECT')
  and not has_table_privilege('authenticated','public.tikora_network_gateway_request_nonces','SELECT'),
  'Browser and anonymous roles cannot inspect pairing credentials or replay nonces'
);
select ok(
  has_function_privilege('authenticated','public.tikora_network_create_pairing_session(uuid,text,timestamp with time zone)','EXECUTE')
  and not has_function_privilege('anon','public.tikora_network_create_pairing_session(uuid,text,timestamp with time zone)','EXECUTE'),
  'Only authenticated TIKORA users can request a pairing code'
);
select ok(
  has_function_privilege('service_role','public.tikora_network_claim_pairing_session(text,text,text,text)','EXECUTE')
  and not has_function_privilege('authenticated','public.tikora_network_claim_pairing_session(text,text,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.tikora_network_claim_pairing_session(text,text,text,text)','EXECUTE'),
  'Only server credentials can claim a pairing code'
);
select ok(
  has_function_privilege('authenticated','public.tikora_network_revoke_gateway(uuid,uuid,text)','EXECUTE')
  and not has_function_privilege('anon','public.tikora_network_revoke_gateway(uuid,uuid,text)','EXECUTE'),
  'Only authenticated users can call the gateway revocation RPC'
);
select ok(
  has_function_privilege('service_role','public.tikora_network_complete_pairing_session(uuid,text,text,text,text,text,jsonb)','EXECUTE')
  and not has_function_privilege('authenticated','public.tikora_network_complete_pairing_session(uuid,text,text,text,text,text,jsonb)','EXECUTE'),
  'Only the signature-verifying server can complete gateway pairing'
);
select ok(
  has_function_privilege('service_role','public.tikora_network_register_gateway_nonce(uuid,uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.tikora_network_register_gateway_nonce(uuid,uuid)','EXECUTE'),
  'Only the signature-verifying server can consume gateway replay nonces'
);
select ok(
  exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='tikora_network_gateways' and column_name='public_key'
  ),
  'Gateway registry stores the public half of its Ed25519 key pair'
);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('7e5f89b2-0d4a-4bc8-a118-3b4d0b330001', 'authenticated', 'authenticated',
   'network-pair-owner@test.invalid', '', now(), '{}'::jsonb,
   '{"username":"network_pair_owner"}'::jsonb, now(), now()),
  ('7e5f89b2-0d4a-4bc8-a118-3b4d0b330002', 'authenticated', 'authenticated',
   'network-pair-other@test.invalid', '', now(), '{}'::jsonb,
   '{"username":"network_pair_other"}'::jsonb, now(), now())
on conflict (id) do nothing;

create temporary table network_pairing_test_context (
  workspace_id uuid,
  pairing_id uuid,
  gateway_id uuid
);
grant all on table pg_temp.network_pairing_test_context to authenticated, service_role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '7e5f89b2-0d4a-4bc8-a118-3b4d0b330001', true);
insert into pg_temp.network_pairing_test_context(workspace_id)
values (public.tikora_network_create_workspace('Gateway Pairing Test Workspace'));
update pg_temp.network_pairing_test_context
set pairing_id = public.tikora_network_create_pairing_session(
  workspace_id,
  repeat('a',64),
  now() + interval '5 minutes'
);

select ok((select pairing_id is not null from pg_temp.network_pairing_test_context),
  'Workspace owner can create a short-lived one-time pairing session');
select set_config('request.jwt.claim.sub', '7e5f89b2-0d4a-4bc8-a118-3b4d0b330002', true);
select is(auth.uid()::text, '7e5f89b2-0d4a-4bc8-a118-3b4d0b330002',
  'The simulated authenticated identity changes to the non-member');
select ok(
  not tikora_network_private.tikora_network_has_workspace_role(
    (select workspace_id from pg_temp.network_pairing_test_context),
    array['owner','admin','operator']::text[]
  ),
  'The non-member fails the gateway-pairing workspace-role check'
);
select throws_ok(
  $$select public.tikora_network_create_pairing_session(
    (select workspace_id from pg_temp.network_pairing_test_context),
    repeat('e',64), now() + interval '5 minutes'
  )$$,
  '42501',
  'You do not have permission to pair gateways in this workspace',
  'A non-member cannot create pairing credentials for another workspace'
);

reset role;
set local role service_role;
select is((select count(*)::integer from public.tikora_network_pairing_sessions
  where code_hash=repeat('a',64) and public_key is null),
  1,
  'Only a one-way code hash is stored before gateway proof');
select ok(
  (select expires_at <= created_at + interval '10 minutes'
   from public.tikora_network_pairing_sessions limit 1),
  'Pairing sessions are time limited');
with claimed as (
  select * from public.tikora_network_claim_pairing_session(
    repeat('a',64),
    'ZmFrZS1wdWJsaWMta2V5LWRlci1ieXRlcy1mb3ItdGVzdGluZw==',
    repeat('b',64),
    repeat('c',64)
  )
)
update pg_temp.network_pairing_test_context c
set gateway_id = public.tikora_network_complete_pairing_session(
  claimed.pairing_id,
  repeat('c',64),
  repeat('b',64),
  'Security test gateway',
  '0.1.1',
  'linux',
  '{"writeAccess":false,"operations":[]}'::jsonb
)
from claimed
where c.pairing_id = claimed.pairing_id;

select ok((select gateway_id is not null from pg_temp.network_pairing_test_context),
  'A claimed challenge and matching proof metadata register a gateway');
select is((select count(*)::integer from public.tikora_network_gateways
  where public_key_fingerprint=repeat('b',64) and status='active'),
  1,
  'A paired gateway is activated with its public key fingerprint');
select ok((select public_key is not null from public.tikora_network_gateways
  where public_key_fingerprint=repeat('b',64)),
  'The gateway public key is retained for subsequent signature verification');
select is((select count(*)::integer from public.tikora_network_pairing_sessions
  where completed_at is not null and gateway_id is not null),
  1,
  'A completed pairing session is permanently marked as consumed');
select is((select count(*)::integer from public.tikora_network_audit_events
  where event_key='gateway.paired'),
  1,
  'Gateway enrollment writes an audit event');

select ok(
  (select gateway_id is not null from public.tikora_network_register_gateway_nonce(
    (select gateway_id from pg_temp.network_pairing_test_context),
    '8e5f89b2-0d4a-4bc8-a118-3b4d0b330001'
  )),
  'A signed gateway request can consume a unique replay nonce'
);
select throws_ok(
  $$select * from public.tikora_network_register_gateway_nonce(
    (select gateway_id from pg_temp.network_pairing_test_context),
    '8e5f89b2-0d4a-4bc8-a118-3b4d0b330001'
  )$$,
  '23505',
  'Gateway request nonce has already been used',
  'Replayed gateway request nonces are rejected'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '7e5f89b2-0d4a-4bc8-a118-3b4d0b330002', true);
select throws_ok(
  $q$select public.tikora_network_revoke_gateway(
    (select workspace_id from pg_temp.network_pairing_test_context),
    (select gateway_id from pg_temp.network_pairing_test_context),
    'Unauthorized test'
  )$q$,
  '42501',
  'You do not have permission to revoke gateways in this workspace',
  'A non-member cannot revoke a gateway'
);
select set_config('request.jwt.claim.sub', '7e5f89b2-0d4a-4bc8-a118-3b4d0b330001', true);
select is(
  public.tikora_network_revoke_gateway(
    (select workspace_id from pg_temp.network_pairing_test_context),
    (select gateway_id from pg_temp.network_pairing_test_context),
    'Security test cleanup'
  ),
  true,
  'A workspace owner can revoke a paired gateway'
);
select is(
  (select status from public.tikora_network_gateways
   where id=(select gateway_id from pg_temp.network_pairing_test_context)),
  'revoked',
  'Gateway state changes to revoked'
);
select is(
  public.tikora_network_revoke_gateway(
    (select workspace_id from pg_temp.network_pairing_test_context),
    (select gateway_id from pg_temp.network_pairing_test_context),
    null
  ),
  false,
  'Repeated gateway revocation is idempotent'
);
select is(
  (select count(*)::integer from public.tikora_network_audit_events
   where gateway_id=(select gateway_id from pg_temp.network_pairing_test_context)
     and event_key='gateway.revoked'),
  1,
  'A single gateway revocation audit event is retained'
);

select * from finish();
rollback;
