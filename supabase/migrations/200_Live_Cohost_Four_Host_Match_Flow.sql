-- Four-host Co-Host capacity is independent of the selected match format.
-- Match invitations/Co-Host invitations remain distinct: accepting a Co-Host invitation
-- joins the LIVE stage only; a match starts only when the LIVE owner starts it.

alter table public.live_battles
  add column if not exists winner_user_id uuid references public.profiles(id) on delete set null;

alter table public.live_battle_results
  add column if not exists winner_user_id uuid references public.profiles(id) on delete set null;

comment on column public.live_battles.winner_user_id is
  'Winning creator UUID for an individual LIVE match; null for team matches or a tied individual match.';
comment on column public.live_battle_results.winner_user_id is
  'Winning creator UUID for an individual LIVE match; null for team matches or a tied individual match.';

-- Individual scores change on each qualifying gift. Publish the participant table
-- so each LIVE client can refresh its per-host leaderboard without polling.
do $$
declare
  v_table text;
begin
  foreach v_table in array array['live_battles','live_battle_participants'] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I',v_table);
    end if;
  end loop;
end;
$$;

-- Four active/pending Co-Host places, including the primary LIVE owner.
create or replace function public.send_tikora_cohost_invitation(
  p_room_id uuid,
  p_invited_user uuid,
  p_team text default 'a'
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_host_id uuid;
  v_enabled boolean;
  v_current_hosts integer;
  v_pending_invites integer;
  v_invite_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_team is null or p_team not in ('a','b') then raise exception 'Invalid team'; end if;
  if p_invited_user is null or p_invited_user = auth.uid() then
    raise exception 'Choose another creator to invite as a Co-Host';
  end if;

  select host_id, cohost_enabled
    into v_host_id, v_enabled
  from public.live_rooms
  where id = p_room_id and status = 'live'
  for update;

  if v_host_id is null or v_host_id <> auth.uid() then
    raise exception 'Only the LIVE host can invite Co-Hosts';
  end if;
  if not v_enabled then raise exception 'Co-Host invitations are disabled for this LIVE'; end if;
  if exists (
    select 1 from public.live_battles
    where room_id = p_room_id and status in ('active','scheduled')
  ) then
    raise exception 'A match has started or is scheduled. New Co-Hosts can join after it ends.';
  end if;

  if exists (
    select 1 from public.live_guest_participants
    where room_id = p_room_id and user_id = p_invited_user
  ) then
    raise exception 'This creator is already a Multi-Guest participant';
  end if;
  if exists (
    select 1 from public.live_participants
    where room_id = p_room_id and user_id = p_invited_user
  ) then
    raise exception 'This creator is already a host or Co-Host in this LIVE';
  end if;

  select id into v_invite_id
  from public.live_invitations
  where room_id = p_room_id
    and invited_user = p_invited_user
    and status = 'pending'
    and expires_at > now()
  limit 1;

  if v_invite_id is not null then
    update public.live_invitations
    set invited_by = auth.uid(),
        team = p_team,
        created_at = now(),
        expires_at = now() + interval '10 minutes'
    where id = v_invite_id;
    return v_invite_id;
  end if;

  update public.live_invitations
  set status = 'expired', responded_at = now()
  where room_id = p_room_id
    and status = 'pending'
    and expires_at <= now();

  select count(*) into v_current_hosts
  from (
    select r.host_id as user_id
    from public.live_rooms r
    where r.id = p_room_id
    union
    select lp.user_id
    from public.live_participants lp
    where lp.room_id = p_room_id and lp.role in ('host','co_host')
  ) as active_host_roster;

  select count(*) into v_pending_invites
  from public.live_invitations
  where room_id = p_room_id and status = 'pending' and expires_at > now();

  if v_current_hosts + v_pending_invites >= 4 then
    raise exception 'This LIVE already has four active or invited hosts';
  end if;

  insert into public.live_invitations(room_id, invited_by, invited_user, team)
  values (p_room_id, auth.uid(), p_invited_user, p_team)
  returning id into v_invite_id;

  return v_invite_id;
end;
$$;

revoke all on function public.send_tikora_cohost_invitation(uuid,uuid,text) from public, anon;
grant execute on function public.send_tikora_cohost_invitation(uuid,uuid,text) to authenticated;

-- Joining a LIVE as Co-Host is allowed until the first match is created.
create or replace function public.respond_to_tikora_cohost_invitation(
  p_invitation_id uuid,
  p_accept boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_invite public.live_invitations%rowtype;
  v_host_id uuid;
  v_enabled boolean;
  v_current_hosts integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into v_invite
  from public.live_invitations
  where id = p_invitation_id and invited_user = auth.uid();
  if not found then raise exception 'Invitation not found'; end if;

  perform 1 from public.live_rooms where id = v_invite.room_id for update;

  select * into v_invite
  from public.live_invitations
  where id = p_invitation_id and invited_user = auth.uid()
  for update;
  if not found then raise exception 'Invitation not found'; end if;
  if v_invite.status <> 'pending' then raise exception 'Invitation is no longer pending'; end if;

  if v_invite.expires_at <= now() then
    update public.live_invitations
    set status = 'expired', responded_at = now()
    where id = p_invitation_id;
    return jsonb_build_object('invitation_id', p_invitation_id, 'status', 'expired');
  end if;

  if not p_accept then
    update public.live_invitations
    set status = 'declined', responded_at = now()
    where id = p_invitation_id;
    return jsonb_build_object('invitation_id', p_invitation_id, 'status', 'declined');
  end if;

  select host_id, cohost_enabled
    into v_host_id, v_enabled
  from public.live_rooms
  where id = v_invite.room_id and status = 'live';

  if v_host_id is null or v_host_id <> v_invite.invited_by then
    raise exception 'LIVE room is no longer active';
  end if;
  if not v_enabled then raise exception 'Co-Host invitations are disabled for this LIVE'; end if;
  if exists (
    select 1 from public.live_battles
    where room_id = v_invite.room_id and status in ('active','scheduled')
  ) then
    raise exception 'A match has started. New Co-Hosts cannot join until the match ends.';
  end if;
  if exists (
    select 1 from public.live_guest_participants
    where room_id = v_invite.room_id and user_id = auth.uid()
  ) then
    raise exception 'Leave Multi-Guest participation before joining as a Co-Host';
  end if;
  if exists (
    select 1 from public.live_participants
    where room_id = v_invite.room_id and user_id = auth.uid()
  ) then
    raise exception 'You are already participating in this LIVE';
  end if;

  select count(*) into v_current_hosts
  from (
    select r.host_id as user_id
    from public.live_rooms r
    where r.id = v_invite.room_id
    union
    select lp.user_id
    from public.live_participants lp
    where lp.room_id = v_invite.room_id and lp.role in ('host','co_host')
  ) as active_host_roster;

  if v_current_hosts >= 4 then
    raise exception 'This LIVE already has the maximum of four hosts';
  end if;

  insert into public.live_participants(room_id,user_id,role,team)
  values (v_invite.room_id,auth.uid(),'co_host',v_invite.team);

  update public.live_invitations
  set status = 'accepted', responded_at = now()
  where id = p_invitation_id;

  return jsonb_build_object('invitation_id',p_invitation_id,'status','accepted');
end;
$$;

revoke all on function public.respond_to_tikora_cohost_invitation(uuid,boolean) from public, anon;
grant execute on function public.respond_to_tikora_cohost_invitation(uuid,boolean) to authenticated;

-- Create a match only after the Co-Host roster is established. Individual is the
-- default for 2-4 hosts; Team 2v2 requires exactly four hosts.
create or replace function public.create_tikora_live_match(
  p_room_id uuid,
  p_battle_type text default 'individual',
  p_duration_seconds integer default 300,
  p_scheduled_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_host uuid;
  v_id uuid;
  v_status text;
  v_host_count integer;
  v_pending_invites integer;
  v_participant_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_battle_type not in ('individual','team') then raise exception 'Invalid battle type'; end if;
  if p_duration_seconds not between 30 and 3600 then
    raise exception 'Match duration must be 30 to 3600 seconds';
  end if;

  select host_id into v_host
  from public.live_rooms
  where id = p_room_id and status = 'live'
  for update;

  if v_host is null or v_host <> auth.uid() then
    raise exception 'Only the LIVE host can create a match';
  end if;
  if exists (
    select 1 from public.live_battles
    where room_id = p_room_id and status in ('active','scheduled')
  ) then
    raise exception 'A LIVE match already exists for this room';
  end if;

  select count(*) into v_pending_invites
  from public.live_invitations
  where room_id = p_room_id and status = 'pending' and expires_at > now();
  if v_pending_invites > 0 then
    raise exception 'Resolve or cancel all pending Co-Host invitations before starting a match';
  end if;

  select count(*) into v_host_count
  from (
    select r.host_id as user_id
    from public.live_rooms r
    where r.id = p_room_id
    union
    select lp.user_id
    from public.live_participants lp
    where lp.room_id = p_room_id and lp.role in ('host','co_host')
  ) as active_host_roster;

  if v_host_count < 2 or v_host_count > 4 then
    raise exception 'A match requires between two and four active LIVE hosts';
  end if;
  if p_battle_type = 'team' and v_host_count <> 4 then
    raise exception 'Team 2v2 requires exactly four active LIVE hosts';
  end if;

  v_status := case
    when p_scheduled_at is not null and p_scheduled_at > now() then 'scheduled'
    else 'active'
  end;

  -- Keep the live Co-Host roster's visible A/B labels aligned with the 2v2
  -- stage: the primary host plus the second host are Team A; hosts C and D
  -- are Team B. This also normalizes older pre-existing room assignments.
  if p_battle_type = 'team' then
    with ordered_cohosts as (
      select lp.user_id,
        row_number() over(order by lp.joined_at,lp.user_id) + 1 as host_position
      from public.live_participants lp
      where lp.room_id = p_room_id and lp.role = 'co_host'
    )
    update public.live_participants lp
    set team = case when ordered_cohosts.host_position <= 2 then 'a' else 'b' end
    from ordered_cohosts
    where lp.room_id = p_room_id and lp.user_id = ordered_cohosts.user_id;
  end if;

  insert into public.live_battles(
    room_id,started_by,status,battle_type,duration_seconds,scheduled_at,started_at,ends_at
  )
  values (
    p_room_id,auth.uid(),v_status,p_battle_type,p_duration_seconds,p_scheduled_at,
    case when v_status = 'active' then now() else p_scheduled_at end,
    case when v_status = 'active' then now() + make_interval(secs => p_duration_seconds) else null end
  )
  returning id into v_id;

  with cohost_order as (
    select lp.user_id,
      row_number() over(order by lp.joined_at,lp.user_id) + 1 as host_position
    from public.live_participants lp
    where lp.room_id = p_room_id and lp.role = 'co_host'
  ),
  roster as (
    select v_host as user_id, 1::bigint as host_position
    union all
    select user_id,host_position from cohost_order
  ),
  numbered_roster as (
    select user_id,row_number() over(order by host_position,user_id) as host_position
    from roster
  )
  insert into public.live_battle_participants(
    battle_id,room_id,user_id,team,is_captain
  )
  select
    v_id,
    p_room_id,
    user_id,
    case
      when p_battle_type = 'team' then case when host_position <= 2 then 'a' else 'b' end
      else case when mod(host_position,2) = 1 then 'a' else 'b' end
    end,
    host_position = 1
  from numbered_roster
  on conflict (battle_id,user_id) do update
    set team = excluded.team, is_captain = excluded.is_captain;

  select count(*) into v_participant_count
  from public.live_battle_participants
  where battle_id = v_id;

  if v_participant_count <> v_host_count then
    raise exception 'The active Co-Host roster changed while the match was being created. Try again.';
  end if;

  update public.live_battles
  set last_event_sequence = 1
  where id = v_id;

  insert into public.live_battle_event_log(
    battle_id,sequence,event_type,actor_id,payload
  )
  values (
    v_id,1,'match_created',auth.uid(),
    jsonb_build_object(
      'battle_type',p_battle_type,
      'duration_seconds',p_duration_seconds,
      'status',v_status,
      'host_count',v_host_count,
      'score_rule','1 point per coin'
    )
  );

  return v_id;
end;
$$;

revoke all on function public.create_tikora_live_match(uuid,text,integer,timestamptz) from public, anon;
grant execute on function public.create_tikora_live_match(uuid,text,integer,timestamptz) to authenticated;

-- Preserve the legacy start RPC while applying the same host-count and match-mode rules.
create or replace function public.start_tikora_live_battle(p_room_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_host uuid;
  v_id uuid;
  v_status text;
  v_type text;
  v_count integer;
  v_duration integer;
  v_scheduled timestamptz;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select host_id into v_host
  from public.live_rooms
  where id = p_room_id and status = 'live'
  for update;

  if v_host is null or v_host <> auth.uid() then
    raise exception 'Only the LIVE host can start a match';
  end if;

  select id,status,battle_type,duration_seconds,scheduled_at
    into v_id,v_status,v_type,v_duration,v_scheduled
  from public.live_battles
  where room_id = p_room_id and status in ('scheduled','active')
  order by started_at desc
  limit 1
  for update;

  if v_id is null then
    return public.create_tikora_live_match(p_room_id,'individual',300,null);
  end if;
  if v_status = 'active' then return v_id; end if;
  if v_scheduled is not null and v_scheduled > now() then
    raise exception 'Match is scheduled for a later time';
  end if;

  select count(*) into v_count
  from public.live_battle_participants
  where battle_id = v_id;

  if v_type = 'individual' and v_count not between 2 and 4 then
    raise exception 'Individual matches require two to four accepted hosts';
  end if;
  if v_type = 'team' and v_count <> 4 then
    raise exception 'Team 2v2 requires exactly four accepted hosts';
  end if;

  update public.live_battles
  set status = 'active',
      started_at = now(),
      ends_at = now() + make_interval(secs => v_duration)
  where id = v_id;

  return v_id;
end;
$$;

revoke all on function public.start_tikora_live_battle(uuid) from public, anon;
grant execute on function public.start_tikora_live_battle(uuid) to authenticated;

-- End an individual match with a creator winner (or a tie), not a Team A/Team B winner.
create or replace function public.end_tikora_live_battle(p_battle_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_b public.live_battles%rowtype;
  v_winner_team text;
  v_winner_user_id uuid;
  v_top_score bigint;
  v_top_count integer;
  v_snapshot jsonb;
  v_seq bigint;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select b.* into v_b
  from public.live_battles b
  join public.live_rooms r on r.id = b.room_id
  where b.id = p_battle_id and r.host_id = auth.uid()
  for update of b;

  if not found then raise exception 'Match not found or you are not the host'; end if;
  if v_b.status <> 'active' then raise exception 'Match has already ended'; end if;

  select coalesce(jsonb_agg(
    jsonb_build_object('user_id',user_id,'team',team,'score',individual_score)
    order by individual_score desc,user_id
  ),'[]'::jsonb)
  into v_snapshot
  from public.live_battle_participants
  where battle_id = p_battle_id;

  if v_b.battle_type = 'individual' then
    select individual_score into v_top_score
    from public.live_battle_participants
    where battle_id = p_battle_id
    order by individual_score desc,user_id
    limit 1;

    select count(*) into v_top_count
    from public.live_battle_participants
    where battle_id = p_battle_id and individual_score = coalesce(v_top_score,0);

    if v_top_count = 1 then
      select user_id into v_winner_user_id
      from public.live_battle_participants
      where battle_id = p_battle_id and individual_score = v_top_score
      limit 1;
      v_winner_team := null;
    else
      v_winner_team := 'tie';
    end if;
  else
    v_winner_team := case
      when v_b.team_a_score > v_b.team_b_score then 'a'
      when v_b.team_b_score > v_b.team_a_score then 'b'
      else 'tie'
    end;
  end if;

  update public.live_battles
  set status = 'completed',
      winner_team = v_winner_team,
      winner_user_id = v_winner_user_id,
      ended_at = now(),
      final_snapshot = v_snapshot,
      last_event_sequence = last_event_sequence + 1
  where id = p_battle_id
  returning last_event_sequence into v_seq;

  insert into public.live_battle_results(
    battle_id,room_id,battle_type,winner_team,winner_user_id,
    team_a_score,team_b_score,participant_snapshot
  )
  values(
    p_battle_id,v_b.room_id,v_b.battle_type,v_winner_team,v_winner_user_id,
    v_b.team_a_score,v_b.team_b_score,v_snapshot
  )
  on conflict(battle_id) do nothing;

  insert into public.live_battle_event_log(
    battle_id,sequence,event_type,actor_id,payload
  )
  values(
    p_battle_id,v_seq,'match_completed',auth.uid(),
    jsonb_build_object(
      'battle_type',v_b.battle_type,
      'winner_team',v_winner_team,
      'winner_user_id',v_winner_user_id,
      'team_a_score',v_b.team_a_score,
      'team_b_score',v_b.team_b_score
    )
  );

  return jsonb_build_object(
    'battle_id',p_battle_id,
    'battle_type',v_b.battle_type,
    'winner_team',v_winner_team,
    'winner_user_id',v_winner_user_id,
    'team_a_score',v_b.team_a_score,
    'team_b_score',v_b.team_b_score,
    'participants',v_snapshot
  );
end;
$$;

revoke all on function public.end_tikora_live_battle(uuid) from public, anon;
grant execute on function public.end_tikora_live_battle(uuid) to authenticated;

-- Scheduled and timed matches use the same winner rules as a host-ended match.
create or replace function public.complete_expired_tikora_live_battles()
returns integer
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_b public.live_battles%rowtype;
  v_winner_team text;
  v_winner_user_id uuid;
  v_top_score bigint;
  v_top_count integer;
  v_snapshot jsonb;
  v_seq bigint;
  v_count integer := 0;
begin
  for v_b in
    select *
    from public.live_battles
    where (status = 'scheduled' and scheduled_at <= now())
       or (status = 'active' and ends_at <= now())
    order by coalesce(scheduled_at,ends_at)
    for update skip locked
  loop
    if v_b.status = 'scheduled' then
      update public.live_battles
      set status = 'active',
          started_at = now(),
          ends_at = now() + make_interval(secs => duration_seconds),
          last_event_sequence = last_event_sequence + 1
      where id = v_b.id
      returning last_event_sequence into v_seq;

      insert into public.live_battle_event_log(battle_id,sequence,event_type,payload)
      values(
        v_b.id,v_seq,'match_started',
        jsonb_build_object('ends_at',now() + make_interval(secs => v_b.duration_seconds))
      );
    else
      v_winner_user_id := null;
      v_winner_team := null;

      select coalesce(jsonb_agg(
        jsonb_build_object('user_id',user_id,'team',team,'score',individual_score)
        order by individual_score desc,user_id
      ),'[]'::jsonb)
      into v_snapshot
      from public.live_battle_participants
      where battle_id = v_b.id;

      if v_b.battle_type = 'individual' then
        select individual_score into v_top_score
        from public.live_battle_participants
        where battle_id = v_b.id
        order by individual_score desc,user_id
        limit 1;

        select count(*) into v_top_count
        from public.live_battle_participants
        where battle_id = v_b.id and individual_score = coalesce(v_top_score,0);

        if v_top_count = 1 then
          select user_id into v_winner_user_id
          from public.live_battle_participants
          where battle_id = v_b.id and individual_score = v_top_score
          limit 1;
        else
          v_winner_team := 'tie';
        end if;
      else
        v_winner_team := case
          when v_b.team_a_score > v_b.team_b_score then 'a'
          when v_b.team_b_score > v_b.team_a_score then 'b'
          else 'tie'
        end;
      end if;

      update public.live_battles
      set status = 'completed',
          winner_team = v_winner_team,
          winner_user_id = v_winner_user_id,
          ended_at = now(),
          final_snapshot = v_snapshot,
          last_event_sequence = last_event_sequence + 1
      where id = v_b.id
      returning last_event_sequence into v_seq;

      insert into public.live_battle_results(
        battle_id,room_id,battle_type,winner_team,winner_user_id,
        team_a_score,team_b_score,participant_snapshot
      )
      values(
        v_b.id,v_b.room_id,v_b.battle_type,v_winner_team,v_winner_user_id,
        v_b.team_a_score,v_b.team_b_score,v_snapshot
      )
      on conflict(battle_id) do nothing;

      insert into public.live_battle_event_log(battle_id,sequence,event_type,payload)
      values(
        v_b.id,v_seq,'match_completed',
        jsonb_build_object(
          'battle_type',v_b.battle_type,
          'winner_team',v_winner_team,
          'winner_user_id',v_winner_user_id,
          'team_a_score',v_b.team_a_score,
          'team_b_score',v_b.team_b_score,
          'automatic',true
        )
      );

      if v_b.battle_type = 'individual' and v_winner_user_id is not null then
        insert into public.live_battle_achievements(battle_id,user_id,achievement_key)
        values(v_b.id,v_winner_user_id,'first_match_win')
        on conflict do nothing;
      elsif v_b.battle_type = 'team' and v_winner_team in ('a','b') then
        insert into public.live_battle_achievements(battle_id,user_id,achievement_key)
        select v_b.id,user_id,'first_match_win'
        from public.live_battle_participants
        where battle_id = v_b.id and team = v_winner_team
        on conflict do nothing;

        if v_b.comeback_count > 0 then
          insert into public.live_battle_achievements(battle_id,user_id,achievement_key)
          select v_b.id,user_id,'comeback_win'
          from public.live_battle_participants
          where battle_id = v_b.id and team = v_winner_team
          on conflict do nothing;
        end if;
      end if;
    end if;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.complete_expired_tikora_live_battles() from public, anon, authenticated;
grant execute on function public.complete_expired_tikora_live_battles() to postgres;

-- Keep admin force-end/cancel behavior consistent with automatic and host completion.
create or replace function public.admin_manage_tikora_live_battle(
  p_battle_id uuid,
  p_action text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_b public.live_battles%rowtype;
  v_winner_team text;
  v_winner_user_id uuid;
  v_top_score bigint;
  v_top_count integer;
  v_snapshot jsonb;
  v_seq bigint;
begin
  perform public.require_tikora_admin();
  if p_action not in ('force_end','cancel') then
    raise exception 'Unsupported administrative battle action';
  end if;

  select * into v_b
  from public.live_battles
  where id = p_battle_id
  for update;

  if not found or v_b.status not in ('scheduled','active') then
    raise exception 'Open match not found';
  end if;

  if p_action = 'cancel' then
    update public.live_battles
    set status = 'cancelled',
        ended_at = now(),
        last_event_sequence = last_event_sequence + 1
    where id = p_battle_id
    returning last_event_sequence into v_seq;

    insert into public.live_battle_event_log(
      battle_id,sequence,event_type,actor_id,payload
    )
    values(
      p_battle_id,v_seq,'match_cancelled',auth.uid(),
      jsonb_build_object('admin_action',true)
    );

    return jsonb_build_object('battle_id',p_battle_id,'status','cancelled');
  end if;

  v_winner_user_id := null;
  v_winner_team := null;

  select coalesce(jsonb_agg(
    jsonb_build_object('user_id',user_id,'team',team,'score',individual_score)
    order by individual_score desc,user_id
  ),'[]'::jsonb)
  into v_snapshot
  from public.live_battle_participants
  where battle_id = p_battle_id;

  if v_b.battle_type = 'individual' then
    select individual_score into v_top_score
    from public.live_battle_participants
    where battle_id = p_battle_id
    order by individual_score desc,user_id
    limit 1;

    select count(*) into v_top_count
    from public.live_battle_participants
    where battle_id = p_battle_id and individual_score = coalesce(v_top_score,0);

    if v_top_count = 1 then
      select user_id into v_winner_user_id
      from public.live_battle_participants
      where battle_id = p_battle_id and individual_score = v_top_score
      limit 1;
    else
      v_winner_team := 'tie';
    end if;
  else
    v_winner_team := case
      when v_b.team_a_score > v_b.team_b_score then 'a'
      when v_b.team_b_score > v_b.team_a_score then 'b'
      else 'tie'
    end;
  end if;

  update public.live_battles
  set status = 'completed',
      winner_team = v_winner_team,
      winner_user_id = v_winner_user_id,
      ended_at = now(),
      final_snapshot = v_snapshot,
      last_event_sequence = last_event_sequence + 1
  where id = p_battle_id
  returning last_event_sequence into v_seq;

  insert into public.live_battle_results(
    battle_id,room_id,battle_type,winner_team,winner_user_id,
    team_a_score,team_b_score,participant_snapshot
  )
  values(
    p_battle_id,v_b.room_id,v_b.battle_type,v_winner_team,v_winner_user_id,
    v_b.team_a_score,v_b.team_b_score,v_snapshot
  )
  on conflict(battle_id) do nothing;

  insert into public.live_battle_event_log(
    battle_id,sequence,event_type,actor_id,payload
  )
  values(
    p_battle_id,v_seq,'match_force_ended',auth.uid(),
    jsonb_build_object(
      'winner_team',v_winner_team,
      'winner_user_id',v_winner_user_id,
      'admin_action',true
    )
  );

  return jsonb_build_object(
    'battle_id',p_battle_id,
    'status','completed',
    'winner_team',v_winner_team,
    'winner_user_id',v_winner_user_id
  );
end;
$$;

revoke all on function public.admin_manage_tikora_live_battle(uuid,text) from public, anon;
grant execute on function public.admin_manage_tikora_live_battle(uuid,text) to authenticated;

create or replace function public.use_tikora_live_battle_powerup(p_battle_id uuid,p_powerup_id text)
returns jsonb
language plpgsql security definer
set search_path = ''
set row_security = off
as $$
declare
  v_b public.live_battles%rowtype;
  v_p public.live_battle_powerups%rowtype;
  v_team text;
  v_score_a bigint;
  v_score_b bigint;
  v_seq bigint;
  v_use uuid;
  v_level integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into v_b from public.live_battles where id = p_battle_id for update;
  if not found or v_b.status <> 'active' then raise exception 'Match is not active'; end if;
  if v_b.battle_type <> 'team' then raise exception 'Power-Ups are only available in Team 2v2 matches'; end if;
  if v_b.ends_at is not null and v_b.ends_at <= now() then raise exception 'Match duration has elapsed'; end if;

  select bp.team,p.creator_level into v_team,v_level
  from public.live_battle_participants bp
  join public.profiles p on p.id = bp.user_id
  where bp.battle_id = p_battle_id and bp.user_id = auth.uid();

  if v_team is null then raise exception 'Only match participants can use Power-Ups'; end if;

  select * into v_p
  from public.live_battle_powerups
  where id = p_powerup_id and enabled;
  if not found then raise exception 'Power-Up is unavailable'; end if;
  if v_level < v_p.min_participant_level then raise exception 'Participant level requirement not met'; end if;

  if exists (
    select 1 from public.live_battle_powerup_uses
    where battle_id = p_battle_id
      and actor_id = auth.uid()
      and powerup_id = p_powerup_id
      and created_at > now() - interval '60 seconds'
  ) then
    raise exception 'Power-Up is on cooldown';
  end if;

  select team_a_score,team_b_score into v_score_a,v_score_b
  from public.live_battles
  where id = p_battle_id;

  if p_powerup_id = 'comeback_surge'
     and not ((v_team = 'a' and v_score_a < v_score_b) or (v_team = 'b' and v_score_b < v_score_a)) then
    raise exception 'Comeback Surge is only available to the trailing team';
  end if;

  insert into public.live_battle_powerup_uses(battle_id,powerup_id,actor_id,team,points_awarded)
  values(p_battle_id,p_powerup_id,auth.uid(),v_team,v_p.points_bonus)
  returning id into v_use;

  update public.live_battles
  set team_a_score = team_a_score + case when v_team = 'a' then v_p.points_bonus else 0 end,
      team_b_score = team_b_score + case when v_team = 'b' then v_p.points_bonus else 0 end,
      last_event_sequence = last_event_sequence + 1
  where id = p_battle_id
  returning last_event_sequence into v_seq;

  update public.live_battle_participants
  set individual_score = individual_score + v_p.points_bonus
  where battle_id = p_battle_id and user_id = auth.uid();

  insert into public.live_battle_event_log(battle_id,sequence,event_type,actor_id,payload)
  values(
    p_battle_id,v_seq,'powerup_used',auth.uid(),
    jsonb_build_object('powerup_id',p_powerup_id,'team',v_team,'points',v_p.points_bonus,'use_id',v_use)
  );

  return jsonb_build_object('use_id',v_use,'points_awarded',v_p.points_bonus,'team',v_team);
end;
$$;

revoke all on function public.use_tikora_live_battle_powerup(uuid,text) from public, anon;
grant execute on function public.use_tikora_live_battle_powerup(uuid,text) to authenticated;

-- Individual match wins are recorded against a creator, while Team 2v2 wins
-- are recorded against every participant on the winning side.
create or replace view public.live_battle_leaderboard
with (security_invoker = true) as
select
  bp.user_id,
  count(*) filter (where b.status = 'completed')::bigint as matches_played,
  count(*) filter (
    where b.status = 'completed'
      and (
        (b.battle_type = 'individual' and b.winner_user_id = bp.user_id)
        or
        (b.battle_type = 'team' and (
          (bp.team = 'a' and b.winner_team = 'a')
          or (bp.team = 'b' and b.winner_team = 'b')
        ))
      )
  )::bigint as matches_won,
  coalesce(sum(bp.individual_score),0)::bigint as total_points
from public.live_battle_participants bp
join public.live_battles b on b.id = bp.battle_id
group by bp.user_id;

create or replace view public.live_battle_team_leaderboard
with (security_invoker = true) as
select
  team,
  count(*)::bigint as matches_played,
  count(*) filter (
    where (team = 'a' and winner_team = 'a')
       or (team = 'b' and winner_team = 'b')
  )::bigint as matches_won,
  coalesce(sum(case when team = 'a' then team_a_score else team_b_score end),0)::bigint as total_points
from public.live_battles
cross join (values ('a'::text),('b'::text)) t(team)
where status = 'completed' and battle_type = 'team'
group by team;

grant select on public.live_battle_leaderboard, public.live_battle_team_leaderboard to authenticated;
