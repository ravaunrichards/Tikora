-- Unify the host and co-hosts with Multi-Guest participants in one reference-matched grid.
-- Capacities represent total visible seats, including the primary LIVE host.
-- Co-hosts and guests reserve positions in that same selected layout.
-- Roundtable 1 matches its supplied reference: four seats on each side (8 total).

do $migration$
declare
  v_definition text;
begin
  -- Room-wide seat settings reserve one position for the host and count all occupied/reserved seats.
  v_definition := pg_get_functiondef('public.set_tikora_multi_guest_settings(uuid,boolean,integer)'::regprocedure);
  v_definition := replace(v_definition,
    'v_pending integer;',
    'v_pending integer; v_cohosts integer; v_pending_cohosts integer;'
  );
  v_definition := replace(v_definition,
    '  if p_limit < v_guests + v_pending then',
    '  select count(*) into v_cohosts from public.live_participants where room_id=p_room_id and role=''co_host'';' || E'\n' ||
    '  select count(*) into v_pending_cohosts from public.live_invitations where room_id=p_room_id and status=''pending'' and expires_at>now();' || E'\n' ||
    '  if p_enabled and p_limit - 1 < v_guests + v_pending + v_cohosts + v_pending_cohosts then'
  );
  if position('p_limit - 1 < v_guests + v_pending + v_cohosts + v_pending_cohosts' in v_definition) = 0 then
    raise exception 'Could not update room-wide Multi-Guest seat accounting';
  end if;
  v_definition := replace(v_definition,
    'Capacity cannot be lower than the current guest roster plus pending invitations',
    'Total seats must include the LIVE host, active and pending co-hosts, guests and pending guest invitations'
  );
  execute v_definition;

  -- Per-layout settings use total seat positions, including the primary host.
  v_definition := pg_get_functiondef('public.set_tikora_multi_guest_layout_settings(uuid,text,jsonb)'::regprocedure);
  v_definition := replace(v_definition,
    'v_capacity integer; v_active integer; v_pending integer; v_max integer;',
    'v_capacity integer; v_active integer; v_pending integer; v_cohosts integer; v_pending_cohosts integer; v_enabled boolean; v_max integer;'
  );
  v_definition := replace(v_definition,
    'select host_id,multi_guest_layout,multi_guest_layout_settings,multi_guest_limit',
    'select host_id,multi_guest_layout,multi_guest_layout_settings,multi_guest_limit,multi_guest_enabled'
  );
  v_definition := replace(v_definition,
    'into v_host_id,v_current_layout,v_existing,v_global_limit',
    'into v_host_id,v_current_layout,v_existing,v_global_limit,v_enabled'
  );
  v_definition := replace(v_definition, 'when ''Roundtable 1'' then 9', 'when ''Roundtable 1'' then 8');
  v_definition := replace(v_definition,
    'if v_capacity < v_active+v_pending then',
    'select count(*) into v_cohosts from public.live_participants where room_id=p_room_id and role=''co_host'';' || E'\n' ||
    '    select count(*) into v_pending_cohosts from public.live_invitations where room_id=p_room_id and status=''pending'' and expires_at>now();' || E'\n' ||
    '    if v_enabled and v_capacity - 1 < v_active+v_pending+v_cohosts+v_pending_cohosts then'
  );
  if position('v_capacity - 1 < v_active+v_pending+v_cohosts+v_pending_cohosts' in v_definition) = 0 then
    raise exception 'Could not update per-layout seat accounting';
  end if;
  execute v_definition;

  -- Switching layouts enforces the same host-inclusive count.
  v_definition := pg_get_functiondef('public.set_tikora_multi_guest_layout(uuid,text)'::regprocedure);
  v_definition := replace(v_definition,
    'v_active integer; v_pending integer; v_max integer;',
    'v_active integer; v_pending integer; v_cohosts integer; v_pending_cohosts integer; v_enabled boolean; v_max integer;'
  );
  v_definition := replace(v_definition,
    'select host_id,multi_guest_layout_settings,multi_guest_limit',
    'select host_id,multi_guest_layout_settings,multi_guest_limit,multi_guest_enabled'
  );
  v_definition := replace(v_definition,
    'into v_host_id,v_settings,v_global_limit',
    'into v_host_id,v_settings,v_global_limit,v_enabled'
  );
  v_definition := replace(v_definition, 'when ''Roundtable 1'' then 9', 'when ''Roundtable 1'' then 8');
  v_definition := replace(v_definition,
    'if v_active+v_pending>v_capacity then',
    'select count(*) into v_cohosts from public.live_participants where room_id=p_room_id and role=''co_host'';' || E'\n' ||
    '  select count(*) into v_pending_cohosts from public.live_invitations where room_id=p_room_id and status=''pending'' and expires_at>now();' || E'\n' ||
    '  if v_enabled and v_active+v_pending+v_cohosts+v_pending_cohosts>greatest(v_capacity-1,0) then'
  );
  if position('v_active+v_pending+v_cohosts+v_pending_cohosts>greatest(v_capacity-1,0)' in v_definition) = 0 then
    raise exception 'Could not update layout-switch seat accounting';
  end if;
  execute v_definition;

  -- Guest and Co-host joins share the same seat reservation enforcement.
  v_definition := pg_get_functiondef('public.enforce_tikora_multi_guest_seat_settings()'::regprocedure);
  v_definition := replace(v_definition,
    'v_active integer; v_pending integer; v_invitation_id uuid;',
    'v_active integer; v_pending integer; v_cohosts integer; v_pending_cohosts integer; v_enabled boolean; v_invitation_id uuid;'
  );
  v_definition := replace(v_definition,
    'select multi_guest_layout,multi_guest_layout_settings,multi_guest_limit',
    'select multi_guest_layout,multi_guest_layout_settings,multi_guest_limit,multi_guest_enabled'
  );
  v_definition := replace(v_definition,
    'into v_layout,v_settings,v_global_limit',
    'into v_layout,v_settings,v_global_limit,v_enabled'
  );
  v_definition := replace(v_definition, 'when ''Roundtable 1'' then 9', 'when ''Roundtable 1'' then 8');
  v_definition := replace(v_definition,
    '  else' || E'\n    v_invitation_id:=NEW.invitation_id;' || E'\n  end if;',
    '  elsif TG_TABLE_NAME=''live_guest_participants'' then' || E'\n' ||
    '    v_invitation_id:=NEW.invitation_id;' || E'\n' ||
    '  elsif TG_TABLE_NAME=''live_participants'' then' || E'\n' ||
    '    if NEW.role<>''co_host'' or not v_enabled then return NEW; end if;' || E'\n' ||
    '    v_invitation_id:=null;' || E'\n' ||
    '  else' || E'\n' ||
    '    return NEW;' || E'\n' ||
    '  end if;'
  );
  if position('TG_TABLE_NAME=''live_participants''' in v_definition) = 0 then
    raise exception 'Could not add Co-host seat enforcement';
  end if;
  v_definition := replace(v_definition,
    '  if v_active+v_pending>=v_capacity then',
    '  select count(*) into v_cohosts from public.live_participants where room_id=NEW.room_id and role=''co_host'';' || E'\n' ||
    '  if TG_TABLE_NAME=''live_participants'' and TG_OP=''UPDATE'' and OLD.role=''co_host'' then' || E'\n' ||
    '    v_cohosts:=greatest(v_cohosts-1,0);' || E'\n' ||
    '  end if;' || E'\n' ||
    '  select count(*) into v_pending_cohosts from public.live_invitations where room_id=NEW.room_id and status=''pending'' and expires_at>now();' || E'\n' ||
    '  if v_active+v_pending+v_cohosts+v_pending_cohosts>=greatest(v_capacity-1,0) then'
  );
  if position('v_active+v_pending+v_cohosts+v_pending_cohosts>=greatest(v_capacity-1,0)' in v_definition) = 0 then
    raise exception 'Could not update participant seat enforcement';
  end if;
  execute v_definition;

  -- Reserve a shared-stage seat when sending a new Co-host invitation.
  v_definition := pg_get_functiondef('public.send_tikora_cohost_invitation(uuid,uuid,text)'::regprocedure);
  v_definition := replace(v_definition,
    '  v_invite_id uuid;',
    '  v_invite_id uuid; v_multi_guest_enabled boolean; v_global_limit integer; v_layout text; v_layout_settings jsonb; v_max_seats integer; v_active_guests integer; v_pending_guest_invites integer;'
  );
  v_definition := replace(v_definition,
    'select host_id, cohost_format, cohost_enabled',
    'select host_id, cohost_format, cohost_enabled, multi_guest_enabled, multi_guest_limit, multi_guest_layout, multi_guest_layout_settings'
  );
  v_definition := replace(v_definition,
    'into v_host_id, v_format, v_enabled',
    'into v_host_id, v_format, v_enabled, v_multi_guest_enabled, v_global_limit, v_layout, v_layout_settings'
  );
  v_definition := replace(v_definition,
    '  insert into public.live_invitations(room_id,invited_by,invited_user,team)',
    '  if v_multi_guest_enabled then' || E'\n' ||
    '    v_max_seats := least(v_global_limit, case v_layout' || E'\n' ||
    '      when ''Side by Side'' then 10 when ''Fixed Grid'' then 9 when ''Fluid Grid'' then 3' || E'\n' ||
    '      when ''Fixed Panel'' then 4 when ''Fluid Panel'' then 3 when ''Full Screen'' then 1' || E'\n' ||
    '      when ''Roundtable 1'' then 8 when ''Roundtable 2'' then 9 when ''Spotlight'' then 9 else 1 end,' || E'\n' ||
    '      coalesce((v_layout_settings->v_layout->>''seatCapacity'')::integer, case v_layout' || E'\n' ||
    '        when ''Side by Side'' then 10 when ''Fixed Grid'' then 9 when ''Fluid Grid'' then 3' || E'\n' ||
    '        when ''Fixed Panel'' then 4 when ''Fluid Panel'' then 3 when ''Full Screen'' then 1' || E'\n' ||
    '        when ''Roundtable 1'' then 8 when ''Roundtable 2'' then 9 when ''Spotlight'' then 9 else 1 end));' || E'\n' ||
    '    select count(*) into v_active_guests from public.live_guest_participants where room_id=p_room_id;' || E'\n' ||
    '    select count(*) into v_pending_guest_invites from public.live_guest_invitations where room_id=p_room_id and status=''pending'' and expires_at>now();' || E'\n' ||
    '    if v_current_hosts + v_pending_invites + v_active_guests + v_pending_guest_invites >= v_max_seats then' || E'\n' ||
    '      raise exception ''The selected Multi-Guest layout has no available seat for another Co-host'';' || E'\n' ||
    '    end if;' || E'\n' ||
    '  end if;' || E'\n\n' ||
    '  insert into public.live_invitations(room_id,invited_by,invited_user,team)'
  );
  if position('v_current_hosts + v_pending_invites + v_active_guests + v_pending_guest_invites >= v_max_seats' in v_definition) = 0 then
    raise exception 'Could not add shared-seat validation to Co-host invitations';
  end if;
  execute v_definition;

  -- Mark the accepted Co-host invitation before the participant INSERT. The trigger then
  -- sees only other pending invitations and does not double-reserve the seat being accepted.
  v_definition := pg_get_functiondef('public.respond_to_tikora_cohost_invitation(uuid,boolean)'::regprocedure);
  v_definition := replace(v_definition,
    '  insert into public.live_participants(room_id,user_id,role,team)',
    '  update public.live_invitations set status=''accepted'', responded_at=now() where id=p_invitation_id;' || E'\n\n' ||
    '  insert into public.live_participants(room_id,user_id,role,team)'
  );
  if position('update public.live_invitations set status=''accepted'', responded_at=now() where id=p_invitation_id;' in v_definition) = 0 then
    raise exception 'Could not make Co-host acceptance release its pending-seat reservation';
  end if;
  execute v_definition;
end;
$migration$;

-- Use the same trigger for Co-host insertions as for guest invitations and joins.
drop trigger if exists enforce_tikora_cohost_unified_seat_capacity on public.live_participants;
create trigger enforce_tikora_cohost_unified_seat_capacity
before insert or update on public.live_participants
for each row
when (new.role = 'co_host')
execute function public.enforce_tikora_multi_guest_seat_settings();
