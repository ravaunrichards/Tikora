begin;

select plan(14);

select ok(
  (select relrowsecurity from pg_class where oid='public.account_verification_applications'::regclass),
  'verification applications enforce row-level security'
);
select ok(
  (select relrowsecurity from pg_class where oid='public.account_verification_appeals'::regclass),
  'verification appeals enforce row-level security'
);
select ok(
  (select relrowsecurity from pg_class where oid='public.live_pro_applications'::regclass),
  'LIVE PRO applications enforce row-level security'
);
select ok(
  (select relrowsecurity from pg_class where oid='public.live_pro_memberships'::regclass),
  'LIVE PRO memberships enforce row-level security'
);
select ok(
  (select relrowsecurity from pg_class where oid='public.live_pro_appeals'::regclass),
  'LIVE PRO appeals enforce row-level security'
);
select ok(
  not has_table_privilege('authenticated','public.account_verification_applications','select'),
  'authenticated users cannot directly read verification application records'
);
select ok(
  not has_table_privilege('authenticated','public.live_pro_memberships','select'),
  'authenticated users cannot directly read LIVE PRO membership records'
);
select ok(
  exists(select 1 from storage.buckets where id='tikora-verification-evidence' and public=false),
  'verification evidence bucket is private'
);
select ok(
  exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='verification evidence owner upload'),
  'evidence upload policy is present'
);
select ok(
  exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='verification evidence owner read'),
  'evidence owner-read policy is present'
);
select ok(
  exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='verification evidence owner delete'),
  'evidence owner-delete policy is present'
);
select ok(
  to_regprocedure('public.submit_account_verification_application(text,text,text,text,text,text[])') is not null,
  'authenticated verification submission RPC exists'
);
select ok(
  to_regprocedure('public.admin_list_phase8_applications()') is not null,
  'admin review queue RPC exists'
);
select ok(
  to_regprocedure('public.get_my_phase8_status()') is not null,
  'account status RPC exists'
);

select * from finish();
rollback;
