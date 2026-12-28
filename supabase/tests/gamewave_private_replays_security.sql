begin;
select plan(26);

select ok(to_regclass('public.gamewave_recordings') is not null, 'GameWave private replay metadata table exists');
select ok((select relrowsecurity from pg_class where oid='public.gamewave_recordings'::regclass), 'GameWave replay metadata RLS is enabled');
select ok(not has_table_privilege('anon','public.gamewave_recordings','SELECT'), 'Anonymous users cannot read GameWave replay metadata');
select ok(not has_table_privilege('anon','public.gamewave_recordings','INSERT'), 'Anonymous users cannot create GameWave replay metadata');
select ok(has_table_privilege('authenticated','public.gamewave_recordings','SELECT'), 'Authenticated hosts can query replay metadata through RLS');
select ok(has_table_privilege('authenticated','public.gamewave_recordings','INSERT'), 'Authenticated hosts can create their own replay metadata through RLS');
select ok(has_table_privilege('authenticated','public.gamewave_recordings','DELETE'), 'Authenticated hosts can delete their own replay metadata through RLS');

select ok(exists(select 1 from storage.buckets where id='gamewave-replays'), 'Private GameWave replay bucket exists');
select is((select public from storage.buckets where id='gamewave-replays'), false, 'GameWave replay bucket is not public');
select is((select file_size_limit from storage.buckets where id='gamewave-replays'), 52428800::bigint, 'GameWave replay bucket enforces the 50 MB file limit');
select ok(array_position((select allowed_mime_types from storage.buckets where id='gamewave-replays'), 'video/webm') is not null, 'Private GameWave bucket accepts WebM');
select ok(array_position((select allowed_mime_types from storage.buckets where id='gamewave-replays'), 'video/mp4') is not null, 'Private GameWave bucket accepts MP4');

select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='gamewave_recordings' and policyname='gamewave_recordings_select_host' and cmd='SELECT'), 'Replay metadata read policy is owner-scoped');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='gamewave_recordings' and policyname='gamewave_recordings_insert_room_host' and cmd='INSERT' and with_check like '%host_user_id%'), 'Replay insert policy requires room ownership');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='gamewave_recordings' and policyname='gamewave_recordings_update_host' and cmd='UPDATE'), 'Replay metadata updates are owner-scoped');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='gamewave_recordings' and policyname='gamewave_recordings_delete_host' and cmd='DELETE'), 'Replay metadata deletion is owner-scoped');

select ok(exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='gamewave_replays_insert_owned_upload' and cmd='INSERT' and with_check like '%uploading%'), 'Storage insert is limited to the owner's pending replay');
select ok(exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='gamewave_replays_update_owned_upload' and cmd='UPDATE' and with_check like '%uploading%'), 'Storage update is limited to the owner's pending replay');
select ok(exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='gamewave_replays_select_owned_ready' and cmd='SELECT' and qual like '%ready%'), 'Storage reads require a ready replay owned by the caller');
select ok(exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='gamewave_replays_delete_owned' and cmd='DELETE'), 'Storage deletion is limited to the owner path');
select ok(not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and cmd='SELECT' and roles @> array['public']::name[] and coalesce(qual,'') like '%gamewave-replays%'), 'No public Storage read policy exposes GameWave replays');

insert into auth.users (
  id,aud,role,email,encrypted_password,email_confirmed_at,
  raw_app_meta_data,raw_user_meta_data,created_at,updated_at
) values
  ('b235b3a1-6cf0-4ce2-9d04-000000000001','authenticated','authenticated','gamewave-replay-host@test.invalid','',now(),'{}'::jsonb,'{"display_name":"Replay Host"}'::jsonb,now(),now()),
  ('b235b3a1-6cf0-4ce2-9d04-000000000002','authenticated','authenticated','gamewave-replay-outsider@test.invalid','',now(),'{}'::jsonb,'{"display_name":"Replay Outsider"}'::jsonb,now(),now())
on conflict (id) do nothing;

insert into public.gamewave_rooms(id,host_user_id,name,game_key,status)
values ('b235b3a1-6cf0-4ce2-9d04-000000000010','b235b3a1-6cf0-4ce2-9d04-000000000001','Replay Security Test','neon-drift','open')
on conflict (id) do nothing;

set local role authenticated;
set local request.jwt.claim.sub='b235b3a1-6cf0-4ce2-9d04-000000000001';

insert into public.gamewave_recordings(
  id,room_id,host_user_id,title,storage_path,mime_type,file_size_bytes,duration_seconds,status
) values (
  'b235b3a1-6cf0-4ce2-9d04-000000000101',
  'b235b3a1-6cf0-4ce2-9d04-000000000010',
  'b235b3a1-6cf0-4ce2-9d04-000000000001',
  'Host replay',
  'b235b3a1-6cf0-4ce2-9d04-000000000001/b235b3a1-6cf0-4ce2-9d04-000000000101.webm',
  'video/webm',1024,15,'uploading'
);
select is((select count(*)::integer from public.gamewave_recordings where room_id='b235b3a1-6cf0-4ce2-9d04-000000000010'),1,'Authenticated room host can create a pending private replay');
update public.gamewave_recordings set status='ready',updated_at=now()
where id='b235b3a1-6cf0-4ce2-9d04-000000000101';
select is((select count(*)::integer from public.gamewave_recordings where status='ready' and host_user_id='b235b3a1-6cf0-4ce2-9d04-000000000001'),1,'Host can confirm a private replay as ready after upload');

set local request.jwt.claim.sub='b235b3a1-6cf0-4ce2-9d04-000000000002';
select is((select count(*)::integer from public.gamewave_recordings where room_id='b235b3a1-6cf0-4ce2-9d04-000000000010'),0,'A different authenticated user cannot read the room host private replays');
select throws_ok(
  $$insert into public.gamewave_recordings(id,room_id,host_user_id,title,storage_path,mime_type,file_size_bytes,duration_seconds,status)
    values ('b235b3a1-6cf0-4ce2-9d04-000000000102','b235b3a1-6cf0-4ce2-9d04-000000000010','b235b3a1-6cf0-4ce2-9d04-000000000002','Not the host','b235b3a1-6cf0-4ce2-9d04-000000000002/b235b3a1-6cf0-4ce2-9d04-000000000102.webm','video/webm',1024,15,'uploading')$$,
  '42501',
  'new row violates row-level security policy for table "gamewave_recordings"',
  'A non-host cannot attach private recording metadata to another host room'
);

set local request.jwt.claim.sub='b235b3a1-6cf0-4ce2-9d04-000000000001';
delete from public.gamewave_recordings where id='b235b3a1-6cf0-4ce2-9d04-000000000101';
select is((select count(*)::integer from public.gamewave_recordings where id='b235b3a1-6cf0-4ce2-9d04-000000000101'),0,'Room host can delete their own replay metadata');

reset role;
select * from finish();
rollback;
