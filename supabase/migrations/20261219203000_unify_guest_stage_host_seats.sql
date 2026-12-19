-- Unify the host and co-hosts with Multi-Guest participants in one reference-matched grid.
-- Capacities represent total visible seats, including the primary LIVE host.
-- Co-hosts and guests share the remaining seats in the same selected layout.
-- Roundtable 1 matches its supplied reference: four seats on each side (8 total).

do $migration$
declare
  v_definition text;
begin
  -- Room-wide seat settings reserve one seat for the primary host.
  v_definition := pg_get_functiondef('public.set_tikora_multi_guest_settings(uuid,boolean,integer)'::regprocedure);
  v_definition := replace(v_definition, 'v_pending integer;', 'v_pending integer; v_cohosts integer;');
  v_definition := replace(v_definition,
    '  if p_limit < v_guests + v_pending then',
    '  select count(*) into v_cohosts from public.live_participants where room_id=p_room_id and role=''co_host'';' || E'\n  if p_enabled and p_limit - 1 < v_guests + v_pending + v_cohosts then'
  );
  if position('p_limit - 1 < v_guests + v_pending + v_cohosts' in v_definition) = 0 then
    raise exception 'Could not update room-wide Multi-Guest seat accounting';
  end if;
  v_definition := replace(v_definition,
    'Capacity cannot be lower than the current guest roster plus pending invitations',
    'Total seats must include the LIVE host, active co-hosts, guests and pending guest invitations'
  );
  execute v_definition;

  -- Per-layout settings: total positions include the host and any active co-hosts.
  v_definition := pg_get_functiondef('public.set_tikora_multi_guest_layout_settings(uuid,text,jsonb)'::regprocedure);
  v_definition := replace(v_definition,
    'v_capacity integer; v_active integer; v_pending integer; v_max integer;',
    'v_capacity integer; v_active integer; v_pending integer; v_cohosts integer; v_enabled boolean; v_max integer;'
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
    'select count(*) into v_cohosts from public.live_participants where room_id=p_room_id and role=''co_host'';' || E'\n    if v_capacity < v_active+v_pending+case when v_enabled then v_cohosts else 0 end then'
  );
  if position('v_capacity < v_active+v_pending+case when v_enabled then v_cohosts else 0 end' in v_definition) = 0 then
    raise exception 'Could not update per-layout seat accounting';
  end if;
  execute v_definition;

  -- Layout switching enforces the same host-inclusive total seat count.
  v_definition := pg_get_functiondef('public.set_tikora_multi_guest_layout(uuid,text)'::regprocedure);
  v_definition := replace(v_definition,
    'v_active integer; v_pending integer; v_max integer;',
    'v_active integer; v_pending integer; v_cohosts integer; v_enabled boolean; v_max integer;'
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
    'select count(*) into v_cohosts from public.live_participants where room_id=p_room_id and role=''co_host'';' || E'\n  if v_active+v_pending+case when v_enabled then v_cohosts else 0 end>greatest(v_capacity-1,0) then'
  );
  if position('v_active+v_pending+case when v_enabled then v_cohosts else 0 end>greatest(v_capacity-1,0)' in v_definition) = 0 then
    raise exception 'Could not update layout-switch seat accounting';
  end if;
  execute v_definition;

  -- Participant enforcement covers guest invitations, guest joins and Co-host joins.
  v_definition := pg_get_functiondef('public.enforce_tikora_multi_guest_seat_settings()'::regprocedure);
  v_definition := replace(v_definition,
    'v_active integer; v_pending integer; v_invitation_id uuid;',
    'v_active integer; v_pending integer; v_cohosts integer; v_enabled boolean; v_invitation_id uuid;'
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
    '  elsif TG_TABLE_NAME=''live_guest_participants'' then' || E'\n    v_invitation_id:=NEW.invitation_id;' ||
    E'\n  elsif TG_TABLE_NAME=''live_participants'' then' ||
    E'\n    if NEW.role<>''co_host'' or not v_enabled then return NEW; end if;' ||
    E'\n    v_invitation_id:=null;' ||
    E'\n  else' || E'\n    return NEW;' || E'\n  end if;'
  );
  if position('TG_TABLE_NAME=''live_participants''' in v_definition) = 0 then
    raise exception 'Could not add Co-host seat enforcement';
  end if;
  v_definition := replace(v_definition,
    '  if v_active+v_pending>=v_capacity then',
    '  select count(*) into v_cohosts from public.live_participants where room_id=NEW.room_id and role=''co_host'';' ||
    E'\n  if v_active+v_pending+case when v_enabled then v_cohosts else 0 end>=greatest(v_capacity-1,0) then'
  );
  if position('v_active+v_pending+case when v_enabled then v_cohosts else 0 end>=greatest(v_capacity-1,0)' in v_definition) = 0 then
    raise exception 'Could not update participant seat enforcement';
  end if;
  execute v_definition;
end;
$migration$;

-- A Co-host must reserve one of the shared seats whenever Multi-Guest is active.
drop trigger if exists enforce_tikora_cohost_unified_seat_capacity on public.live_participants;
create trigger enforce_tikora_cohost_unified_seat_capacity
before insert on public.live_participants
for each row
when (new.role = 'co_host')
execute function public.enforce_tikora_multi_guest_seat_settings();
