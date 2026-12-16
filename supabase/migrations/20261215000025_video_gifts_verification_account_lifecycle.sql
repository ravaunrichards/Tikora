-- Tikora account, identity and video-gifting extensions.
-- Existing wallet, gift catalogue, Fan Club and LIVE gifting remain canonical.

begin;

-- ---------------------------------------------------------------------------
-- Account lifecycle: a reversible deactivation state. No credentials are stored.
-- ---------------------------------------------------------------------------
create table if not exists tikora.account_lifecycle (
  user_id uuid primary key references tikora.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'deactivated')),
  deactivated_at timestamptz,
  updated_at timestamptz not null default now(),
  check ((status = 'active' and deactivated_at is null) or status = 'deactivated')
);

alter table tikora.account_lifecycle enable row level security;
revoke all on tikora.account_lifecycle from anon, authenticated;
grant select on tikora.account_lifecycle to authenticated;

drop policy if exists "users can read their own account lifecycle" on tikora.account_lifecycle;
create policy "users can read their own account lifecycle"
  on tikora.account_lifecycle for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function tikora.is_tikora_account_active(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select coalesce((
    select lifecycle.status = 'active'
    from tikora.account_lifecycle lifecycle
    where lifecycle.user_id = p_user_id
  ), true);
$$;

revoke all on function tikora.is_tikora_account_active(uuid) from public;
grant execute on function tikora.is_tikora_account_active(uuid) to anon, authenticated;

create or replace function tikora.deactivate_tikora_account()
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  insert into tikora.account_lifecycle(user_id, status, deactivated_at, updated_at)
  values (v_user_id, 'deactivated', now(), now())
  on conflict (user_id) do update
    set status = 'deactivated', deactivated_at = now(), updated_at = now();
  return true;
end;
$$;

revoke all on function tikora.deactivate_tikora_account() from public, anon;
grant execute on function tikora.deactivate_tikora_account() to authenticated;

create or replace function tikora.reactivate_tikora_account()
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  insert into tikora.account_lifecycle(user_id, status, deactivated_at, updated_at)
  values (v_user_id, 'active', null, now())
  on conflict (user_id) do update
    set status = 'active', deactivated_at = null, updated_at = now();
  return true;
end;
$$;

revoke all on function tikora.reactivate_tikora_account() from public, anon;
grant execute on function tikora.reactivate_tikora_account() to authenticated;

-- Restrictive read policies keep deactivated accounts out of public profile,
-- post, comment, LIVE-room and LIVE-gift discovery while preserving owner access.
drop policy if exists "active accounts are visible in public profile reads" on tikora.profiles;
create policy "active accounts are visible in public profile reads"
  on tikora.profiles as restrictive for select to anon, authenticated
  using (tikora.is_tikora_account_active(id) or id = (select auth.uid()));

drop policy if exists "active accounts are visible in public post reads" on tikora.posts;
create policy "active accounts are visible in public post reads"
  on tikora.posts as restrictive for select to anon, authenticated
  using (tikora.is_tikora_account_active(author_id) or author_id = (select auth.uid()));

drop policy if exists "active accounts are visible in public comment reads" on tikora.comments;
create policy "active accounts are visible in public comment reads"
  on tikora.comments as restrictive for select to anon, authenticated
  using (tikora.is_tikora_account_active(author_id) or author_id = (select auth.uid()));

drop policy if exists "active accounts are visible in public LIVE reads" on tikora.live_rooms;
create policy "active accounts are visible in public LIVE reads"
  on tikora.live_rooms as restrictive for select to anon, authenticated
  using (tikora.is_tikora_account_active(host_id) or host_id = (select auth.uid()));

drop policy if exists "active accounts are visible in LIVE gift reads" on tikora.gift_events;
create policy "active accounts are visible in LIVE gift reads"
  on tikora.gift_events as restrictive for select to authenticated
  using (
    (tikora.is_tikora_account_active(sender_id) and tikora.is_tikora_account_active(recipient_id))
    or sender_id = (select auth.uid())
    or recipient_id = (select auth.uid())
  );

-- ---------------------------------------------------------------------------
-- Verification: public verification is read-only; approval is service-side.
-- ---------------------------------------------------------------------------
create table if not exists tikora.verified_creator_accounts (
  user_id uuid primary key references tikora.profiles(id) on delete cascade,
  verified_at timestamptz not null default now(),
  public_note text not null default ''
    check (char_length(public_note) <= 240)
);

alter table tikora.verified_creator_accounts enable row level security;
revoke all on tikora.verified_creator_accounts from public, anon, authenticated;
grant select on tikora.verified_creator_accounts to anon, authenticated;
grant all on tikora.verified_creator_accounts to service_role;

drop policy if exists "verified creator marks are public and read only" on tikora.verified_creator_accounts;
create policy "verified creator marks are public and read only"
  on tikora.verified_creator_accounts for select to anon, authenticated
  using (true);

create table if not exists tikora.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references tikora.profiles(id) on delete cascade,
  evidence_url text not null
    check (evidence_url ~ '^https://[^[:space:]]+$' and char_length(evidence_url) <= 500),
  statement text not null default ''
    check (char_length(statement) <= 1000),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  review_note text not null default ''
    check (char_length(review_note) <= 500),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create unique index if not exists verification_requests_one_pending_per_user_idx
  on tikora.verification_requests(user_id) where status = 'pending';

alter table tikora.verification_requests enable row level security;
revoke all on tikora.verification_requests from public, anon, authenticated;
grant select on tikora.verification_requests to authenticated;
grant all on tikora.verification_requests to service_role;

drop policy if exists "users can read their own verification requests" on tikora.verification_requests;
create policy "users can read their own verification requests"
  on tikora.verification_requests for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function tikora.submit_tikora_verification_request(
  p_evidence_url text,
  p_statement text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
  v_request_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not tikora.is_tikora_account_active(v_user_id) then
    raise exception 'Reactivate your Tikora account before requesting verification';
  end if;
  if exists (select 1 from tikora.verified_creator_accounts v where v.user_id = v_user_id) then
    raise exception 'This Tikora account is already verified';
  end if;
  if p_evidence_url is null
     or p_evidence_url !~ '^https://[^[:space:]]+$'
     or char_length(p_evidence_url) > 500 then
    raise exception 'Provide a valid public HTTPS website or social profile URL';
  end if;
  if char_length(coalesce(p_statement, '')) > 1000 then
    raise exception 'The verification statement is too long';
  end if;

  insert into tikora.verification_requests(user_id, evidence_url, statement)
  values (v_user_id, trim(p_evidence_url), coalesce(trim(p_statement), ''))
  returning id into v_request_id;
  return v_request_id;
end;
$$;

revoke all on function tikora.submit_tikora_verification_request(text, text) from public, anon;
grant execute on function tikora.submit_tikora_verification_request(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Account Legacy: a nomination only, never an account access/ownership grant.
-- ---------------------------------------------------------------------------
create table if not exists tikora.account_legacy_contacts (
  user_id uuid primary key references tikora.profiles(id) on delete cascade,
  legacy_contact_user_id uuid references tikora.profiles(id) on delete set null,
  instructions text not null default '' check (char_length(instructions) <= 1000),
  updated_at timestamptz not null default now(),
  check (legacy_contact_user_id is null or legacy_contact_user_id <> user_id)
);

alter table tikora.account_legacy_contacts enable row level security;
revoke all on tikora.account_legacy_contacts from public, anon, authenticated;
grant select on tikora.account_legacy_contacts to authenticated;

drop policy if exists "users can read their own legacy contact" on tikora.account_legacy_contacts;
create policy "users can read their own legacy contact"
  on tikora.account_legacy_contacts for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function tikora.set_tikora_account_legacy_contact(
  p_contact_username text,
  p_instructions text default ''
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
  v_contact_id uuid;
  v_username text := nullif(trim(both '@' from trim(coalesce(p_contact_username, ''))), '');
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not tikora.is_tikora_account_active(v_user_id) then
    raise exception 'Reactivate your Tikora account before changing legacy settings';
  end if;
  if char_length(coalesce(p_instructions, '')) > 1000 then
    raise exception 'Legacy instructions are too long';
  end if;

  if v_username is not null then
    select p.id into v_contact_id
    from tikora.profiles p
    where lower(p.username) = lower(v_username)
      and p.id <> v_user_id
      and tikora.is_tikora_account_active(p.id)
    limit 1;
    if v_contact_id is null then raise exception 'That active Tikora username was not found'; end if;
  end if;

  insert into tikora.account_legacy_contacts(user_id, legacy_contact_user_id, instructions, updated_at)
  values (v_user_id, v_contact_id, coalesce(trim(p_instructions), ''), now())
  on conflict (user_id) do update
    set legacy_contact_user_id = excluded.legacy_contact_user_id,
        instructions = excluded.instructions,
        updated_at = now();
  return true;
end;
$$;

revoke all on function tikora.set_tikora_account_legacy_contact(text, text) from public, anon;
grant execute on function tikora.set_tikora_account_legacy_contact(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Video gifts: reuse tikora.gifts, tikora.wallets, wallet_transactions and XP.
-- ---------------------------------------------------------------------------
create table if not exists tikora.video_gift_events (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references tikora.posts(id) on delete cascade,
  sender_id uuid not null references tikora.profiles(id) on delete cascade,
  recipient_id uuid not null references tikora.profiles(id) on delete cascade,
  gift_id text not null references tikora.gifts(id),
  quantity integer not null check (quantity between 1 and 100),
  coins_spent bigint not null check (coins_spent > 0),
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

create index if not exists video_gift_events_post_created_idx
  on tikora.video_gift_events(post_id, created_at desc);
create index if not exists video_gift_events_recipient_created_idx
  on tikora.video_gift_events(recipient_id, created_at desc);

alter table tikora.video_gift_events enable row level security;
revoke all on tikora.video_gift_events from public, anon, authenticated;
grant select on tikora.video_gift_events to authenticated;

drop policy if exists "video gifts follow the post visibility" on tikora.video_gift_events;
create policy "video gifts follow the post visibility"
  on tikora.video_gift_events for select to authenticated
  using (
    tikora.is_tikora_account_active(sender_id)
    and tikora.is_tikora_account_active(recipient_id)
    and exists (
      select 1 from tikora.posts p
      where p.id = post_id
        and (
          p.author_id = (select auth.uid())
          or p.visibility = 'public'
          or (
            p.visibility = 'followers'
            and exists (
              select 1 from tikora.follows f
              where f.follower_id = (select auth.uid())
                and f.followed_id = p.author_id
            )
          )
        )
    )
  );

create or replace function tikora.send_video_gift(
  p_post_id uuid,
  p_gift_id text,
  p_quantity integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_sender_id uuid := auth.uid();
  v_recipient_id uuid;
  v_visibility text;
  v_media_type text;
  v_coin_cost integer;
  v_gift_name text;
  v_total bigint;
  v_remaining bigint;
  v_xp bigint;
  v_event_id uuid;
begin
  if v_sender_id is null then raise exception 'Authentication required'; end if;
  if not tikora.is_tikora_account_active(v_sender_id) then
    raise exception 'Reactivate your Tikora account before sending video gifts';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 100 then
    raise exception 'Video gift quantity must be between 1 and 100';
  end if;

  select p.author_id, p.visibility, p.media_type
    into v_recipient_id, v_visibility, v_media_type
  from tikora.posts p
  where p.id = p_post_id
  for update;

  if v_recipient_id is null then raise exception 'Video post was not found'; end if;
  if v_media_type is distinct from 'video' then raise exception 'Video gifts can only be sent to video posts'; end if;
  if v_recipient_id = v_sender_id then raise exception 'You cannot send a video gift to your own post'; end if;
  if not tikora.is_tikora_account_active(v_recipient_id) then
    raise exception 'This creator is not currently accepting video gifts';
  end if;
  if v_visibility = 'private' then raise exception 'This video is not eligible to receive gifts'; end if;
  if v_visibility = 'followers' and not exists (
    select 1 from tikora.follows f
    where f.follower_id = v_sender_id and f.followed_id = v_recipient_id
  ) then
    raise exception 'Follow this creator before sending a gift to this video';
  end if;

  select g.coin_cost, g.name
    into v_coin_cost, v_gift_name
  from tikora.gifts g
  where g.id = p_gift_id and g.active = true;
  if v_coin_cost is null then raise exception 'Gift is unavailable'; end if;

  v_total := v_coin_cost::bigint * p_quantity::bigint;
  update tikora.wallets
  set coins = coins - v_total, updated_at = now()
  where user_id = v_sender_id and coins >= v_total
  returning coins into v_remaining;
  if v_remaining is null then raise exception 'Insufficient coin balance or wallet not initialized'; end if;

  insert into tikora.video_gift_events(post_id, sender_id, recipient_id, gift_id, quantity, coins_spent)
  values (p_post_id, v_sender_id, v_recipient_id, p_gift_id, p_quantity, v_total)
  returning id into v_event_id;

  insert into tikora.wallet_transactions(user_id, transaction_type, amount, reference_id, note)
  values (
    v_sender_id,
    'gift_spend',
    -v_total,
    v_event_id,
    'Sent video gift ' || p_quantity || ' x ' || v_gift_name
  );

  insert into tikora.gifter_progress(user_id, xp, updated_at)
  values (v_sender_id, v_total, now())
  on conflict (user_id) do update
    set xp = tikora.gifter_progress.xp + excluded.xp,
        updated_at = now()
  returning xp into v_xp;

  return jsonb_build_object(
    'event_id', v_event_id,
    'gift_name', v_gift_name,
    'coins_spent', v_total,
    'coins_remaining', v_remaining,
    'gifter_xp', v_xp
  );
end;
$$;

revoke all on function tikora.send_video_gift(uuid, text, integer) from public, anon;
grant execute on function tikora.send_video_gift(uuid, text, integer) to authenticated;

-- Notify realtime subscribers when a video gift is recorded.
do $video_gift_realtime$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'video_gift_events'
     ) then
    alter publication supabase_realtime add table tikora.video_gift_events;
  end if;
end;
$video_gift_realtime$;


-- Deactivation also blocks new core activity and edits, not only public reads.
drop policy if exists "active accounts can update profiles" on tikora.profiles;
create policy "active accounts can update profiles"
  on tikora.profiles as restrictive for update to authenticated
  using (tikora.is_tikora_account_active(id))
  with check (tikora.is_tikora_account_active(id));

drop policy if exists "active accounts can create posts" on tikora.posts;
create policy "active accounts can create posts"
  on tikora.posts as restrictive for insert to authenticated
  with check (tikora.is_tikora_account_active((select auth.uid())));

drop policy if exists "active accounts can update posts" on tikora.posts;
create policy "active accounts can update posts"
  on tikora.posts as restrictive for update to authenticated
  using (tikora.is_tikora_account_active(author_id))
  with check (tikora.is_tikora_account_active(author_id));

drop policy if exists "active accounts can delete posts" on tikora.posts;
create policy "active accounts can delete posts"
  on tikora.posts as restrictive for delete to authenticated
  using (tikora.is_tikora_account_active(author_id));

drop policy if exists "active accounts can create comments" on tikora.comments;
create policy "active accounts can create comments"
  on tikora.comments as restrictive for insert to authenticated
  with check (tikora.is_tikora_account_active((select auth.uid())));

drop policy if exists "active accounts can delete comments" on tikora.comments;
create policy "active accounts can delete comments"
  on tikora.comments as restrictive for delete to authenticated
  using (tikora.is_tikora_account_active(author_id));

drop policy if exists "active accounts can create follows" on tikora.follows;
create policy "active accounts can create follows"
  on tikora.follows as restrictive for insert to authenticated
  with check (
    tikora.is_tikora_account_active(follower_id)
    and tikora.is_tikora_account_active(followed_id)
  );

drop policy if exists "active accounts can remove follows" on tikora.follows;
create policy "active accounts can remove follows"
  on tikora.follows as restrictive for delete to authenticated
  using (tikora.is_tikora_account_active(follower_id));

drop policy if exists "active accounts can like posts" on tikora.post_likes;
create policy "active accounts can like posts"
  on tikora.post_likes as restrictive for insert to authenticated
  with check (tikora.is_tikora_account_active(user_id));

drop policy if exists "active accounts can remove likes" on tikora.post_likes;
create policy "active accounts can remove likes"
  on tikora.post_likes as restrictive for delete to authenticated
  using (tikora.is_tikora_account_active(user_id));

drop policy if exists "active accounts can create LIVE rooms" on tikora.live_rooms;
create policy "active accounts can create LIVE rooms"
  on tikora.live_rooms as restrictive for insert to authenticated
  with check (tikora.is_tikora_account_active(host_id));

drop policy if exists "active accounts can update LIVE rooms" on tikora.live_rooms;
create policy "active accounts can update LIVE rooms"
  on tikora.live_rooms as restrictive for update to authenticated
  using (tikora.is_tikora_account_active(host_id))
  with check (tikora.is_tikora_account_active(host_id));

drop policy if exists "active accounts can delete LIVE rooms" on tikora.live_rooms;
create policy "active accounts can delete LIVE rooms"
  on tikora.live_rooms as restrictive for delete to authenticated
  using (tikora.is_tikora_account_active(host_id));

drop policy if exists "active users can change LIVE participation" on tikora.live_participants;
create policy "active users can change LIVE participation"
  on tikora.live_participants as restrictive for all to authenticated
  using (
    tikora.is_tikora_account_active(user_id)
    and tikora.is_tikora_account_active((select auth.uid()))
  )
  with check (
    tikora.is_tikora_account_active(user_id)
    and tikora.is_tikora_account_active((select auth.uid()))
  );

-- Existing send_gift also writes gift_events. This trigger makes deactivation
-- enforceable for LIVE gifts without duplicating or rewriting the send_gift RPC.
create or replace function tikora.guard_tikora_active_gift_accounts()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $function$
begin
  if not tikora.is_tikora_account_active(new.sender_id) then
    raise exception 'Reactivate your Tikora account before sending gifts';
  end if;
  if not tikora.is_tikora_account_active(new.recipient_id) then
    raise exception 'This creator is not currently accepting gifts';
  end if;
  return new;
end;
$function$;

drop trigger if exists tikora_guard_active_live_gift_accounts on tikora.gift_events;
create trigger tikora_guard_active_live_gift_accounts
  before insert on tikora.gift_events
  for each row execute function tikora.guard_tikora_active_gift_accounts();

drop trigger if exists tikora_guard_active_video_gift_accounts on tikora.video_gift_events;
create trigger tikora_guard_active_video_gift_accounts
  before insert on tikora.video_gift_events
  for each row execute function tikora.guard_tikora_active_gift_accounts();

revoke all on function tikora.guard_tikora_active_gift_accounts() from public, anon, authenticated;

-- Aggregate the recipient's video support on the server so large creator
-- accounts are not truncated by the default PostgREST row limit.
create or replace function tikora.get_tikora_video_gift_summary()
returns table(gross_gift_coins bigint, gift_count bigint)
language sql
stable
security definer
set search_path = ''
set row_security = off
as $function$
  select
    coalesce(sum(e.coins_spent), 0)::bigint,
    coalesce(sum(e.quantity), 0)::bigint
  from tikora.video_gift_events e
  where e.recipient_id = (select auth.uid());
$function$;

revoke all on function tikora.get_tikora_video_gift_summary() from public, anon;
grant execute on function tikora.get_tikora_video_gift_summary() to authenticated;

commit;
