begin;

-- Extend the existing one-to-one call record. These are additive fields only.
alter table public.tikora_calls
  add column if not exists response_message text,
  add column if not exists ended_by uuid references public.profiles(id) on delete set null;

do $call_constraints$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'tikora_calls_response_message_length_check'
      and conrelid = 'public.tikora_calls'::regclass
  ) then
    alter table public.tikora_calls
      add constraint tikora_calls_response_message_length_check
      check (response_message is null or char_length(response_message) <= 240);
  end if;
end
$call_constraints$;

-- Prevent clients from bypassing call lifecycle RPC validation with direct table writes.
revoke insert (caller_id, callee_id, call_type, status)
  on public.tikora_calls from authenticated;
revoke update (status, answered_at, ended_at, response_message, ended_by)
  on public.tikora_calls from authenticated;
drop policy if exists "users can start calls as themselves" on public.tikora_calls;
drop policy if exists "call participants can update allowed call states" on public.tikora_calls;

-- Keep the legacy RPC contract, but perform state changes inside a narrow
-- participant-checked SECURITY DEFINER function after direct table writes are revoked.
create or replace function public.respond_tikora_call(
  p_call_id uuid,
  p_action text
)
returns text
language plpgsql
security definer
set search_path = ''
set row_security = off
as $respond_tikora_call$
declare
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_action not in ('accept', 'decline') then
    raise exception 'Choose accept or decline';
  end if;

  update public.tikora_calls
  set status = case when p_action = 'accept' then 'accepted' else 'declined' end,
      answered_at = case when p_action = 'accept' then now() else answered_at end,
      ended_at = case when p_action = 'decline' then now() else ended_at end
  where id = p_call_id
    and callee_id = auth.uid()
    and status = 'ringing'
  returning status into v_status;

  if v_status is null then
    raise exception 'This call is no longer ringing';
  end if;
  return v_status;
end;
$respond_tikora_call$;

revoke all on function public.respond_tikora_call(uuid, text) from public, anon;
grant execute on function public.respond_tikora_call(uuid, text) to authenticated;

-- A decline response can only be saved by the intended recipient while the call
-- is ringing. SECURITY DEFINER is narrow and uses auth.uid() for the participant
-- check; clients receive no direct write grant for response_message.
create or replace function public.respond_tikora_call_with_message(
  p_call_id uuid,
  p_action text,
  p_decline_message text default null
)
returns text
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_status text;
  v_message text := nullif(btrim(coalesce(p_decline_message, '')), '');
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_action not in ('accept', 'decline') then
    raise exception 'Choose accept or decline';
  end if;
  if p_action = 'accept' and v_message is not null then
    raise exception 'A response message is only available when declining';
  end if;
  if v_message is not null and char_length(v_message) > 240 then
    raise exception 'Decline message must be 240 characters or fewer';
  end if;

  update public.tikora_calls
  set status = case when p_action = 'accept' then 'accepted' else 'declined' end,
      answered_at = case when p_action = 'accept' then now() else answered_at end,
      ended_at = case when p_action = 'decline' then now() else ended_at end,
      response_message = case when p_action = 'decline' then v_message else null end
  where id = p_call_id
    and callee_id = auth.uid()
    and status = 'ringing'
  returning status into v_status;

  if v_status is null then
    raise exception 'This call is no longer ringing or is not addressed to this account';
  end if;
  return v_status;
end;
$$;

revoke all on function public.respond_tikora_call_with_message(uuid, text, text) from public, anon;
grant execute on function public.respond_tikora_call_with_message(uuid, text, text) to authenticated;

-- Mark unanswered calls as missed after the caller's ring window. Either
-- participant may request expiry, but only after the server-side age threshold.
create or replace function public.expire_tikora_call(p_call_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_updated_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.tikora_calls
  set status = 'missed',
      ended_at = now(),
      ended_by = null
  where id = p_call_id
    and auth.uid() in (caller_id, callee_id)
    and status = 'ringing'
    and created_at <= now() - interval '45 seconds'
  returning id into v_updated_id;

  return v_updated_id is not null;
end;
$$;

revoke all on function public.expire_tikora_call(uuid) from public, anon;
grant execute on function public.expire_tikora_call(uuid) to authenticated;

-- Serialize call-start attempts for both participants and reject blocked/busy recipients.
-- Advisory locks are acquired in deterministic order to avoid caller/callee lock inversion.
create or replace function public.start_tikora_call(
  p_callee_id uuid,
  p_call_type text default 'audio'
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $start_tikora_call$
declare
  v_caller_id uuid := auth.uid();
  v_call_id uuid;
  v_caller_lock bigint;
  v_callee_lock bigint;
begin
  if v_caller_id is null then
    raise exception 'Sign in to place a call';
  end if;
  if p_callee_id is null or p_callee_id = v_caller_id then
    raise exception 'Choose another Tikora account to call';
  end if;
  if p_call_type not in ('audio', 'video') then
    raise exception 'Choose an audio or video call';
  end if;
  if not exists (select 1 from public.profiles where id = p_callee_id) then
    raise exception 'This Tikora account could not be found';
  end if;
  if public.is_tikora_user_blocked(p_callee_id) then
    raise exception 'This Tikora account is not available';
  end if;

  v_caller_lock := pg_catalog.hashtextextended(v_caller_id::text, 0);
  v_callee_lock := pg_catalog.hashtextextended(p_callee_id::text, 0);
  if v_caller_lock <= v_callee_lock then
    perform pg_catalog.pg_advisory_xact_lock(v_caller_lock);
    perform pg_catalog.pg_advisory_xact_lock(v_callee_lock);
  else
    perform pg_catalog.pg_advisory_xact_lock(v_callee_lock);
    perform pg_catalog.pg_advisory_xact_lock(v_caller_lock);
  end if;

  if exists (
    select 1 from public.tikora_calls
    where status in ('ringing', 'accepted')
      and (caller_id = v_caller_id or callee_id = v_caller_id)
  ) then
    raise exception 'Finish your current call before starting another';
  end if;

  if exists (
    select 1 from public.tikora_calls
    where status in ('ringing', 'accepted')
      and (caller_id = p_callee_id or callee_id = p_callee_id)
  ) then
    raise exception 'This user is already on another call';
  end if;

  insert into public.tikora_calls (caller_id, callee_id, call_type, status)
  values (v_caller_id, p_callee_id, p_call_type, 'ringing')
  returning id into v_call_id;
  return v_call_id;
end;
$start_tikora_call$;

revoke all on function public.start_tikora_call(uuid, text) from public, anon;
grant execute on function public.start_tikora_call(uuid, text) to authenticated;

-- Record who ended an active call without changing the existing RPC contract.
create or replace function public.end_tikora_call(p_call_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_updated_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.tikora_calls
  set status = 'ended',
      ended_at = now(),
      ended_by = auth.uid()
  where id = p_call_id
    and auth.uid() in (caller_id, callee_id)
    and status in ('ringing', 'accepted')
  returning id into v_updated_id;

  return v_updated_id is not null;
end;
$$;

revoke all on function public.end_tikora_call(uuid) from public, anon;
grant execute on function public.end_tikora_call(uuid) to authenticated;

-- Keep call events in the existing private Activity Center. This is an in-app
-- activity notification, not a claim of FCM/APNs delivery when the app is closed.
create or replace function public.create_tikora_call_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_actor_name text;
  v_title text;
  v_body text;
  v_notification_type text;
  v_recipient uuid;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'ringing' then
      return new;
    end if;
    select p.display_name into v_actor_name
    from public.profiles p where p.id = new.caller_id;
    insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
    values (
      new.callee_id,
      case when new.call_type = 'video' then 'incoming_video_call' else 'incoming_voice_call' end,
      case when new.call_type = 'video' then 'Incoming video call' else 'Incoming voice call' end,
      coalesce(v_actor_name, 'A Tikora user') || ' is calling you.',
      new.id
    );
    return new;
  end if;

  if tg_op = 'UPDATE' and old.status is distinct from new.status then
    if new.status = 'accepted' then
      v_recipient := new.caller_id;
      v_notification_type := 'call_answered';
      v_title := 'Call answered';
      select p.display_name into v_actor_name from public.profiles p where p.id = new.callee_id;
      v_body := coalesce(v_actor_name, 'Your contact') || ' answered your call.';
    elsif new.status = 'declined' then
      v_recipient := new.caller_id;
      v_notification_type := 'call_declined';
      v_title := 'Call declined';
      select p.display_name into v_actor_name from public.profiles p where p.id = new.callee_id;
      v_body := coalesce(v_actor_name, 'Your contact') || ' declined your call.'
        || case when nullif(btrim(coalesce(new.response_message, '')), '') is null
          then '' else ' “' || btrim(new.response_message) || '”' end;
    elsif new.status = 'missed' then
      select p.display_name into v_actor_name from public.profiles p where p.id = new.caller_id;
      insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
      values (
        new.callee_id,
        'missed_call',
        'Missed call',
        'You missed a call from ' || coalesce(v_actor_name, 'a Tikora user') || '.',
        new.id
      );
      insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
      values (
        new.caller_id,
        'call_no_answer',
        'No answer',
        'Your call was not answered.',
        new.id
      );
      return new;
    elsif new.status = 'ended' and old.status = 'accepted' and new.ended_by is not null then
      v_recipient := case when new.ended_by = new.caller_id then new.callee_id else new.caller_id end;
      v_notification_type := 'call_ended';
      v_title := 'Call ended';
      select p.display_name into v_actor_name
      from public.profiles p where p.id = new.ended_by;
      v_body := coalesce(v_actor_name, 'The other participant') || ' ended the call.';
    else
      return new;
    end if;

    if v_recipient is not null then
      insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
      values (v_recipient, v_notification_type, v_title, v_body, new.id);
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.create_tikora_call_notification() from public, anon, authenticated;
drop trigger if exists tikora_call_activity_notification on public.tikora_calls;
create trigger tikora_call_activity_notification
  after insert or update of status on public.tikora_calls
  for each row execute function public.create_tikora_call_notification();

-- Persist notifications for the Activity Center's existing Realtime subscription.
do $call_notifications_realtime$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'user_notifications'
  ) then
    alter publication supabase_realtime add table public.user_notifications;
  end if;
end;
$call_notifications_realtime$;

commit;
