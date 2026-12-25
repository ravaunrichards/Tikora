-- Phase 7 moderation/report integration test.
-- Synthetic accounts and all test data are rolled back at the end.
begin;
select plan(1);

do $$
declare
  v_host uuid := gen_random_uuid();
  v_player uuid := gen_random_uuid();
  v_spectator uuid := gen_random_uuid();
  v_suffix text := replace(gen_random_uuid()::text, '-', '');
begin
  insert into auth.users (id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,is_anonymous,is_sso_user)
  values
    (v_host,'authenticated','authenticated','gw-mod-host-'||v_suffix||'@example.invalid','',now(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now(),false,false),
    (v_player,'authenticated','authenticated','gw-mod-player-'||v_suffix||'@example.invalid','',now(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now(),false,false),
    (v_spectator,'authenticated','authenticated','gw-mod-spectator-'||v_suffix||'@example.invalid','',now(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now(),false,false);
  perform set_config('gamewave.mod.host',v_host::text,true);
  perform set_config('gamewave.mod.player',v_player::text,true);
  perform set_config('gamewave.mod.spectator',v_spectator::text,true);
end $$;

set local role authenticated;
do $$
declare
  v_host uuid := current_setting('gamewave.mod.host')::uuid;
  v_player uuid := current_setting('gamewave.mod.player')::uuid;
  v_spectator uuid := current_setting('gamewave.mod.spectator')::uuid;
  v_room uuid;
  v_report uuid;
  v_reports jsonb;
  v_bans jsonb;
  v_failed boolean;
begin
  perform set_config('request.jwt.claim.sub',v_host::text,true);
  v_room := public.gamewave_create_room('Moderation integration room','neon-drift','public',4,4);

  perform set_config('request.jwt.claim.sub',v_player::text,true);
  perform public.gamewave_join_public_room(v_room,'player');

  perform set_config('request.jwt.claim.sub',v_spectator::text,true);
  perform public.gamewave_join_public_room(v_room,'spectator');

  perform set_config('request.jwt.claim.sub',v_host::text,true);
  perform public.gamewave_moderate_room_member(v_room,v_player,'kick','Testing kick action',null);
  if exists(select 1 from public.gamewave_room_members where room_id=v_room and user_id=v_player) then
    raise exception 'moderation_kick_did_not_remove_member';
  end if;

  perform set_config('request.jwt.claim.sub',v_player::text,true);
  perform public.gamewave_join_public_room(v_room,'player');

  perform set_config('request.jwt.claim.sub',v_host::text,true);
  perform public.gamewave_moderate_room_member(v_room,v_player,'ban','Testing temporary ban',3600);
  if exists(select 1 from public.gamewave_room_members where room_id=v_room and user_id=v_player) then
    raise exception 'moderation_ban_did_not_remove_member';
  end if;

  v_failed := false;
  perform set_config('request.jwt.claim.sub',v_player::text,true);
  begin
    perform public.gamewave_join_public_room(v_room,'player');
  exception when others then
    if sqlerrm = 'room_member_banned' then v_failed := true; else raise; end if;
  end;
  if not v_failed then raise exception 'active_ban_join_guard_failed'; end if;

  perform set_config('request.jwt.claim.sub',v_host::text,true);
  v_bans := public.gamewave_list_room_bans(v_room);
  if jsonb_array_length(v_bans) <> 1 then raise exception 'moderation_active_ban_list_failed'; end if;
  if v_bans->0->>'user_id' <> v_player::text then raise exception 'moderation_active_ban_user_mismatch'; end if;
  perform public.gamewave_moderate_room_member(v_room,v_player,'unban','Testing unban',null);
  perform set_config('request.jwt.claim.sub',v_player::text,true);
  perform public.gamewave_join_public_room(v_room,'player');

  perform set_config('request.jwt.claim.sub',v_spectator::text,true);
  v_report := public.gamewave_report_room_member(v_room,v_player,'disruptive_behavior','Synthetic report for SQL integration test');
  perform set_config('request.jwt.claim.sub',v_host::text,true);
  v_reports := public.gamewave_list_room_reports(v_room);
  if jsonb_array_length(v_reports) <> 1 then raise exception 'moderation_report_list_failed'; end if;
  if v_reports->0->>'id' <> v_report::text then raise exception 'moderation_report_id_mismatch'; end if;

  perform public.gamewave_review_room_report(v_report,'reviewing');
  perform public.gamewave_review_room_report(v_report,'resolved');

  v_failed := false;
  perform set_config('request.jwt.claim.sub',v_spectator::text,true);
  begin
    perform public.gamewave_moderate_room_member(v_room,v_player,'kick','Unauthorized test',null);
  exception when others then
    if sqlerrm = 'host_permission_required' then v_failed := true; else raise; end if;
  end;
  if not v_failed then raise exception 'moderation_non_host_guard_failed'; end if;
end $$;

reset role;
do $$
begin
  if has_table_privilege('authenticated','public.gamewave_room_bans','select') then
    raise exception 'moderation_bans_table_exposed_to_authenticated';
  end if;
  if has_table_privilege('authenticated','public.gamewave_room_reports','select') then
    raise exception 'moderation_reports_table_exposed_to_authenticated';
  end if;
  if has_table_privilege('authenticated','public.gamewave_room_reports','insert') then
    raise exception 'moderation_reports_insert_exposed_to_authenticated';
  end if;
end $$;

select ok(true, 'GameWave moderation and access-control assertions completed without exception');
select * from finish();
rollback;
