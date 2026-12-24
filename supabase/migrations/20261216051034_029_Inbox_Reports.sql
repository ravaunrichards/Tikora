-- Inbox safety reports and per-conversation controls.
-- RLS limits all user-visible rows to the authenticated owner. RPCs use the
-- caller's privileges (SECURITY INVOKER); the notification filter is a
-- non-definer trigger invoked inside Tikora's existing trusted notification trigger.
begin;

create table if not exists public.tikora_user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in (
    'Spam or unwanted messages',
    'Harassment or bullying',
    'Hate or abusive content',
    'Impersonation',
    'Scam or fraud',
    'Other safety concern'
  )),
  details text,
  source text not null default 'inbox',
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  constraint tikora_user_reports_not_self check (reporter_id <> reported_user_id),
  constraint tikora_user_reports_details_length check (details is null or char_length(details) <= 2000)
);

create index if not exists tikora_user_reports_reported_created_idx
  on public.tikora_user_reports (reported_user_id, created_at desc);
create index if not exists tikora_user_reports_reporter_created_idx
  on public.tikora_user_reports (reporter_id, created_at desc);

alter table public.tikora_user_reports enable row level security;
revoke all on table public.tikora_user_reports from anon, authenticated;
grant select on table public.tikora_user_reports to authenticated;
grant insert (reporter_id, reported_user_id, reason, details, source)
  on table public.tikora_user_reports to authenticated;

drop policy if exists "reporters can read their own reports" on public.tikora_user_reports;
create policy "reporters can read their own reports"
  on public.tikora_user_reports for select to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = reporter_id);

drop policy if exists "reporters can submit their own reports" on public.tikora_user_reports;
create policy "reporters can submit their own reports"
  on public.tikora_user_reports for insert to authenticated
  with check (
    (select auth.uid()) is not null
    and (select auth.uid()) = reporter_id
    and reporter_id <> reported_user_id
  );

create or replace function public.submit_tikora_user_report(
  p_reported_user_id uuid,
  p_reason text,
  p_details text default null,
  p_source text default 'inbox'
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_reporter_id uuid := auth.uid();
  v_report_id uuid;
begin
  if v_reporter_id is null then raise exception 'Sign in to submit a report'; end if;
  if p_reported_user_id is null or p_reported_user_id = v_reporter_id then
    raise exception 'Choose another Tikora account to report';
  end if;
  if p_reason is null or p_reason not in (
    'Spam or unwanted messages',
    'Harassment or bullying',
    'Hate or abusive content',
    'Impersonation',
    'Scam or fraud',
    'Other safety concern'
  ) then raise exception 'Choose a valid report reason'; end if;
  if p_details is not null and char_length(p_details) > 2000 then
    raise exception 'Report details must be 2,000 characters or fewer';
  end if;
  if not exists (select 1 from public.profiles where id = p_reported_user_id) then
    raise exception 'This Tikora account could not be found';
  end if;
  if (
    select count(*) from public.tikora_user_reports
    where reporter_id = v_reporter_id and created_at > now() - interval '24 hours'
  ) >= 20 then
    raise exception 'You have reached the daily report limit';
  end if;

  insert into public.tikora_user_reports (reporter_id, reported_user_id, reason, details, source)
  values (
    v_reporter_id,
    p_reported_user_id,
    p_reason,
    nullif(trim(p_details), ''),
    left(coalesce(p_source, 'inbox'), 40)
  )
  returning id into v_report_id;
  return v_report_id;
end;
$$;

revoke all on function public.submit_tikora_user_report(uuid, text, text, text) from public, anon;
grant execute on function public.submit_tikora_user_report(uuid, text, text, text) to authenticated;

-- Conversation preferences are private to the account that owns the conversation.
create table if not exists public.tikora_inbox_preferences (
  user_id uuid not null references public.profiles(id) on delete cascade,
  peer_id uuid not null references public.profiles(id) on delete cascade,
  muted_messages boolean not null default false,
  muted_calls boolean not null default false,
  pinned boolean not null default false,
  bubble_style text not null default 'classic' check (bubble_style in ('classic', 'compact', 'rounded')),
  alert_tone text not null default 'default' check (alert_tone in ('default', 'soft', 'chime', 'off')),
  updated_at timestamptz not null default now(),
  primary key (user_id, peer_id),
  constraint tikora_inbox_preferences_not_self check (user_id <> peer_id)
);

alter table public.tikora_inbox_preferences enable row level security;
revoke all on table public.tikora_inbox_preferences from anon, authenticated;
grant select, insert, update on table public.tikora_inbox_preferences to authenticated;

drop policy if exists "users can read their inbox preferences" on public.tikora_inbox_preferences;
create policy "users can read their inbox preferences"
  on public.tikora_inbox_preferences for select to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id);

drop policy if exists "users can create their inbox preferences" on public.tikora_inbox_preferences;
create policy "users can create their inbox preferences"
  on public.tikora_inbox_preferences for insert to authenticated
  with check (
    (select auth.uid()) is not null
    and (select auth.uid()) = user_id
    and user_id <> peer_id
  );

drop policy if exists "users can update their inbox preferences" on public.tikora_inbox_preferences;
create policy "users can update their inbox preferences"
  on public.tikora_inbox_preferences for update to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id)
  with check (
    (select auth.uid()) is not null
    and (select auth.uid()) = user_id
    and user_id <> peer_id
  );

create or replace function public.set_tikora_inbox_preferences(
  p_peer_id uuid,
  p_muted_messages boolean,
  p_muted_calls boolean,
  p_pinned boolean,
  p_bubble_style text,
  p_alert_tone text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_peer_id is null or p_peer_id = v_user_id then raise exception 'Choose another Tikora account'; end if;
  if not exists (select 1 from public.profiles where id = p_peer_id) then
    raise exception 'This Tikora account could not be found';
  end if;
  if p_muted_messages is null or p_muted_calls is null or p_pinned is null then
    raise exception 'All conversation controls must have a value';
  end if;
  if p_bubble_style is null or p_bubble_style not in ('classic', 'compact', 'rounded') then
    raise exception 'Choose a valid chat bubble style';
  end if;
  if p_alert_tone is null or p_alert_tone not in ('default', 'soft', 'chime', 'off') then
    raise exception 'Choose a valid alert tone';
  end if;

  insert into public.tikora_inbox_preferences (
    user_id, peer_id, muted_messages, muted_calls, pinned, bubble_style, alert_tone, updated_at
  ) values (
    v_user_id, p_peer_id, p_muted_messages, p_muted_calls, p_pinned, p_bubble_style, p_alert_tone, now()
  )
  on conflict (user_id, peer_id) do update set
    muted_messages = excluded.muted_messages,
    muted_calls = excluded.muted_calls,
    pinned = excluded.pinned,
    bubble_style = excluded.bubble_style,
    alert_tone = excluded.alert_tone,
    updated_at = now();

  return jsonb_build_object(
    'muted_messages', p_muted_messages,
    'muted_calls', p_muted_calls,
    'pinned', p_pinned,
    'bubble_style', p_bubble_style,
    'alert_tone', p_alert_tone
  );
end;
$$;

revoke all on function public.set_tikora_inbox_preferences(uuid, boolean, boolean, boolean, text, text) from public, anon;
grant execute on function public.set_tikora_inbox_preferences(uuid, boolean, boolean, boolean, text, text) to authenticated;

-- This invoker trigger is called by the existing SECURITY DEFINER activity
-- notification function. It suppresses only the notification row, never delivery.
create or replace function public.skip_muted_tikora_dm_notification()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_sender_id uuid;
begin
  if new.notification_type <> 'direct_message' or new.reference_id is null then
    return new;
  end if;

  select sender_id into v_sender_id
  from public.dm_messages
  where id = new.reference_id;

  if v_sender_id is not null and exists (
    select 1 from public.tikora_inbox_preferences
    where user_id = new.user_id
      and peer_id = v_sender_id
      and muted_messages = true
  ) then
    return null;
  end if;
  return new;
end;
$$;

revoke all on function public.skip_muted_tikora_dm_notification() from public, anon, authenticated;
drop trigger if exists tikora_skip_muted_dm_notification on public.user_notifications;
create trigger tikora_skip_muted_dm_notification
  before insert on public.user_notifications
  for each row execute function public.skip_muted_tikora_dm_notification();

-- Direct-message inserts power per-conversation alert tones and live inbox updates.
do $inbox_realtime$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'dm_messages'
  ) then
    alter publication supabase_realtime add table public.dm_messages;
  end if;
end;
$inbox_realtime$;

commit;
