-- Inbox safety reports. Reports are private to the reporting account and moderation staff.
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

drop policy if exists "reporters can read their own reports" on public.tikora_user_reports;
create policy "reporters can read their own reports"
  on public.tikora_user_reports for select to authenticated
  using (auth.uid() = reporter_id);

create or replace function public.submit_tikora_user_report(
  p_reported_user_id uuid,
  p_reason text,
  p_details text default null,
  p_source text default 'inbox'
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_reporter_id uuid := auth.uid();
  v_report_id uuid;
begin
  if v_reporter_id is null then raise exception 'Sign in to submit a report'; end if;
  if p_reported_user_id is null or p_reported_user_id = v_reporter_id then
    raise exception 'Choose another account to report';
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
  if (select count(*) from public.tikora_user_reports
      where reporter_id = v_reporter_id and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'You have reached the daily report limit';
  end if;

  insert into public.tikora_user_reports (reporter_id, reported_user_id, reason, details, source)
  values (v_reporter_id, p_reported_user_id, p_reason, nullif(trim(p_details), ''), left(coalesce(p_source, 'inbox'), 40))
  returning id into v_report_id;
  return v_report_id;
end;
$$;

revoke all on function public.submit_tikora_user_report(uuid, text, text, text) from public, anon;
grant execute on function public.submit_tikora_user_report(uuid, text, text, text) to authenticated;


-- Per-conversation controls sync to the signed-in account. Message muting is
-- enforced by suppressing the generated DM activity notification, not delivery.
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
grant select on table public.tikora_inbox_preferences to authenticated;

drop policy if exists "users can read their inbox preferences" on public.tikora_inbox_preferences;
create policy "users can read their inbox preferences"
  on public.tikora_inbox_preferences for select to authenticated
  using (auth.uid() = user_id);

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
security definer
set search_path = ''
set row_security = off
as $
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
$;

revoke all on function public.set_tikora_inbox_preferences(uuid, boolean, boolean, boolean, text, text) from public, anon;
grant execute on function public.set_tikora_inbox_preferences(uuid, boolean, boolean, boolean, text, text) to authenticated;

create or replace function public.suppress_muted_tikora_dm_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $
begin
  if exists (
    select 1 from public.tikora_inbox_preferences
    where user_id = new.recipient_id
      and peer_id = new.sender_id
      and muted_messages = true
  ) then
    delete from public.user_notifications
    where user_id = new.recipient_id
      and notification_type = 'direct_message'
      and reference_id = new.id;
  end if;
  return new;
end;
$;

revoke all on function public.suppress_muted_tikora_dm_notification() from public, anon, authenticated;
drop trigger if exists tikora_suppress_muted_dm_notification on public.dm_messages;
create trigger tikora_suppress_muted_dm_notification
  after insert on public.dm_messages
  for each row execute function public.suppress_muted_tikora_dm_notification();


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
