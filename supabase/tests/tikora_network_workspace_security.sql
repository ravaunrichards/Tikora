begin;
select plan(27);
select ok(to_regclass('public.tikora_network_workspaces') is not null, 'Network workspaces table exists');
select ok(to_regclass('public.tikora_network_workspace_members') is not null, 'Network workspace membership table exists');
select ok(to_regclass('public.tikora_network_gateways') is not null, 'Network gateway registry exists');
select ok(to_regclass('public.tikora_network_devices') is not null, 'Network device inventory exists');
select ok(to_regclass('public.tikora_network_telemetry') is not null, 'Network telemetry table exists');
select ok(to_regclass('public.tikora_network_config_jobs') is not null, 'Network configuration job ledger exists');
select ok(to_regclass('public.tikora_network_audit_events') is not null, 'Network audit table exists');
select ok(
  (select bool_and(c.relrowsecurity) from pg_class c where c.oid in (
    'public.tikora_network_workspaces'::regclass,
    'public.tikora_network_workspace_members'::regclass,
    'public.tikora_network_gateways'::regclass,
    'public.tikora_network_devices'::regclass,
    'public.tikora_network_telemetry'::regclass,
    'public.tikora_network_config_jobs'::regclass,
    'public.tikora_network_audit_events'::regclass
  )),
  'RLS is enabled on every exposed Network table'
);
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""','row_security=off']
   from pg_proc p where p.oid = to_regprocedure('tikora_network_private.tikora_network_has_workspace_role(uuid,text[])')),
  'Workspace authorization helper is hardened SECURITY DEFINER'
);
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""','row_security=off']
   from pg_proc p where p.oid = to_regprocedure('public.tikora_network_create_workspace(text)')),
  'Workspace creation RPC is hardened SECURITY DEFINER'
);
select ok(has_function_privilege('authenticated', 'public.tikora_network_create_workspace(text)', 'EXECUTE'),
  'Signed-in users can create workspaces through the guarded RPC');
select ok(not has_function_privilege('anon', 'public.tikora_network_create_workspace(text)', 'EXECUTE'),
  'Anonymous users cannot create Network workspaces');
select ok(
  has_table_privilege('authenticated', 'public.tikora_network_workspaces', 'SELECT')
  and not has_table_privilege('authenticated', 'public.tikora_network_workspaces', 'INSERT')
  and not has_table_privilege('authenticated', 'public.tikora_network_workspaces', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.tikora_network_workspaces', 'DELETE'),
  'Authenticated users have read-only direct workspace table access'
);
select ok(
  not has_table_privilege('anon', 'public.tikora_network_workspaces', 'SELECT')
  and not has_table_privilege('anon', 'public.tikora_network_gateways', 'SELECT'),
  'Anonymous users cannot read Network workspace or gateway rows'
);
select ok(
  not has_table_privilege('authenticated', 'public.tikora_network_gateways', 'INSERT')
  and not has_table_privilege('authenticated', 'public.tikora_network_devices', 'INSERT')
  and not has_table_privilege('authenticated', 'public.tikora_network_telemetry', 'INSERT')
  and not has_table_privilege('authenticated', 'public.tikora_network_config_jobs', 'INSERT'),
  'Browser clients cannot write gateway, device, telemetry or configuration-job records'
);
select ok(
  (select c.confdeltype = 'c'
   from pg_constraint c
   join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
   where c.conrelid = 'public.tikora_network_workspaces'::regclass
     and c.contype = 'f' and a.attname = 'created_by'),
  'Deleting the workspace owner cleans up their private Network workspace'
);
select ok(
  (select c.confdeltype = 'n'
   from pg_constraint c
   join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
   where c.conrelid = 'public.tikora_network_config_jobs'::regclass
     and c.contype = 'f' and a.attname = 'requested_by'),
  'Deleting a requester preserves the configuration job and nulls its actor reference'
);
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('6e5f89b2-0d4a-4bc8-a118-3b4d0b330001', 'authenticated', 'authenticated',
   'network-owner-1@test.invalid', '', now(), '{}'::jsonb,
   '{"username":"network_owner_one"}'::jsonb, now(), now()),
  ('6e5f89b2-0d4a-4bc8-a118-3b4d0b330002', 'authenticated', 'authenticated',
   'network-owner-2@test.invalid', '', now(), '{}'::jsonb,
   '{"username":"network_owner_two"}'::jsonb, now(), now())
on conflict (id) do nothing;
set local role authenticated;
set local request.jwt.claim.sub = '6e5f89b2-0d4a-4bc8-a118-3b4d0b330001';
select ok(public.tikora_network_create_workspace('Private Home Network') is not null,
  'An authenticated user can create a Network workspace');
select is((select count(*)::integer from public.tikora_network_workspaces), 1,
  'The owner can read the workspace they created');
select is((select count(*)::integer from public.tikora_network_workspace_members
  where role = 'owner' and status = 'active'), 1,
  'Workspace creation automatically creates an active owner membership');
select is((select count(*)::integer from public.tikora_network_audit_events
  where event_key = 'workspace.created'), 1,
  'Workspace creation writes an audit event');
set local request.jwt.claim.sub = '6e5f89b2-0d4a-4bc8-a118-3b4d0b330002';
select is((select count(*)::integer from public.tikora_network_workspaces), 0,
  'A different authenticated user cannot read another user workspace');
select is((select count(*)::integer from public.tikora_network_workspace_members), 0,
  'A different authenticated user cannot read another workspace membership');
select is((select count(*)::integer from public.tikora_network_audit_events), 0,
  'A different authenticated user cannot read another workspace audit history');
select is((select count(*)::integer from public.tikora_network_gateways), 0,
  'A different authenticated user cannot read another workspace gateways');
select ok(public.tikora_network_create_workspace('Separate Workspace') is not null,
  'A second authenticated user can create a separate workspace');
select is((select count(*)::integer from public.tikora_network_workspaces), 1,
  'The second user sees only their own workspace');
select * from finish();
rollback;
