-- Tikora account, identity and video-gifting extensions.
-- Existing wallet, gift catalogue, Fan Club and LIVE gifting remain canonical.

begin;

-- ---------------------------------------------------------------------------
-- Account lifecycle: a reversible deactivation state. No credentials are stored.
-- ---------------------------------------------------------------------------
create table if not exists public.account_lifecycle (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'deactivated')),
  deactivated_at timestamptz,
  updated_at timestamptz not null default now(),
  check ((status = 'active' and deactivated_at is null) or status = 'deactivated')
);

alter table public.account_lifecycle enable row level security;
revoke all on public.account_lifecycle from anon, authenticated;
grant select on public.account_lifecycle to authenticated;

drop policy if exists "users can read their own account lifecycle" on public.account_lifecycle;
create policy "users can read their own account lifecycle"
  on public.account_lifecycle for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.is_tikora_account_active(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select coalesce((
    select lifecycle.status = 'active'
    from public.account_lifecycle lifecycle
    where lifecycle.user_id = p_user_id
  ), true);
$$;

revoke all on function public.is_tikora_account_active(uuid) from public;
grant execute on function public.is_tikora_account_active(uuid) to anon, authenticated;

create or replace function public.deactivate_tikora_account()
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
  insert into public.account_lifecycle(user_id, status, deactivated_at, updated_at)
  values (v_user_id, 'deactivated', now(), now())
  on conflict (user_id) do update
    set status = 'deactivated', deactivated_at = now(), updated_at = now();
  return true;
end;
$$;

revoke all on function public.deactivate_tikora_account() from public, anon;
grant execute on function public.deactivate_tikora_account() to authenticated;

create or replace function public.reactivate_tikora_account()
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
  insert into public.account_lifecycle(user_id, status, deactivated_at, updated_at)
  values (v_user_id, 'active', null, now())
  on conflict (user_id) do update
    set status = 'active', deactivated_at = null, updated_at = now();
  return true;
end;
$$;

revoke all on function public.reactivate_tikora_account() from public, anon;
grant execute on function public.reactivate_tikora_account() to authenticated;

-- Restrictive read policies keep deactivated accounts out of public profile,
-- post, comment, LIVE-room and LIVE-gift discovery while preserving owner access.
drop policy if exists "active accounts are visible in public profile reads" on public.profiles;
create policy "active accounts are visible in public profile reads"
  on public.profiles as restrictive for select to anon, authenticated
  using (public.is_tikora_account_active(id) or id = (select auth.uid()));

drop policy if exists "active accounts are visible in public post reads" on public.posts;
create policy "active accounts are visible in public post reads"
  on public.posts as restrictive for select to anon, authenticated
  using (public.is_tikora_account_active(author_id) or author_id = (select auth.uid()));

drop policy if exists "active accounts are visible in public comment reads" on public.comments;
create policy "active accounts are visible in public comment reads"
  on public.comments as restrictive for select to anon, authenticated
  using (public.is_tikora_account_active(author_id) or author_id = (select auth.uid()));

drop policy if exists "active accounts are visible in public LIVE reads" on public.live_rooms;
create policy "active accounts are visible in public LIVE reads"
  on public.live_rooms as restrictive for select to anon, authenticated
  using (public.is_tikora_account_active(host_id) or host_id = (select auth.uid()));

drop policy if exists "active accounts are visible in LIVE gift reads" on public.gift_events;
create policy "active accounts are visible in LIVE gift reads"
  on public.gift_events as restrictive for select to authenticated
  using (
    (public.is_tikora_account_active(sender_id) and public.is_tikora_account_active(recipient_id))
    or sender_id = (select auth.uid())
    or recipient_id = (select auth.uid())
  );

-- ---------------------------------------------------------------------------
-- Verification: public verification is read-only; approval is service-side.
-- ---------------------------------------------------------------------------
create table if not exists public.verified_creator_accounts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  verified_at timestamptz not null default now(),
  public_note text not null default ''
    check (char_length(public_note) <= 240)
);

alter table public.verified_creator_accounts enable row level security;
revoke all on public.verified_creator_accounts from public, anon, authenticated;
grant select on public.verified_creator_accounts to anon, authenticated;
grant all on public.verified_creator_accounts to service_role;

drop policy if exists "verified creator marks are public and read only" on public.verified_creator_accounts;
create policy "verified creator marks are public and read only"
  on public.verified_creator_accounts for select to anon, authenticated
  using (true);

create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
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
  on public.verification_requests(user_id) where status = 'pending';

alter table public.verification_requests enable row level security;
revoke all on public.verification_requests from public, anon, authenticated;
grant select on public.verification_requests to authenticated;
grant all on public.verification_requests to service_role;

drop policy if exists "users can read their own verification requests" on public.verification_requests;
create policy "users can read their own verification requests"
  on public.verification_requests for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.submit_tikora_verification_request(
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
  if not public.is_tikora_account_active(v_user_id) then
    raise exception 'Reactivate your Tikora account before requesting verification';
  end if;
  if exists (select 1 from public.verified_creator_accounts v where v.user_id = v_user_id) then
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

  insert into public.verification_requests(user_id, evidence_url, statement)
  values (v_user_id, trim(p_evidence_url), coalesce(trim(p_statement), ''))
  returning id into v_request_id;
  return v_request_id;
end;
$$;

revoke all on function public.submit_tikora_verification_request(text, text) from public, anon;
grant execute on function public.submit_tikora_verification_request(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Account Legacy: a nomination only, never an account access/ownership grant.
-- ---------------------------------------------------------------------------
create table if not exists public.account_legacy_contacts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  legacy_contact_user_id uuid references public.profiles(id) on delete set null,
  instructions text not null default '' check (char_length(instructions) <= 1000),
  updated_at timestamptz not null default now(),
  check (legacy_contact_user_id is null or legacy_contact_user_id <> user_id)
);

alter table public.account_legacy_contacts enable row level security;
revoke all on public.account_legacy_contacts from public, anon, authenticated;
grant select on public.account_legacy_contacts to authenticated;

drop policy if exists "users can read their own legacy contact" on public.account_legacy_contacts;
create policy "users can read their own legacy contact"
  on public.account_legacy_contacts for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.set_tikora_account_legacy_contact(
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
  if not public.is_tikora_account_active(v_user_id) then
    raise exception 'Reactivate your Tikora account before changing legacy settings';
  end if;
  if char_length(coalesce(p_instructions, '')) > 1000 then
    raise exception 'Legacy instructions are too long';
  end if;

  if v_username is not null then
    select p.id into v_contact_id
    from public.profiles p
    where lower(p.username) = lower(v_username)
      and p.id <> v_user_id
      and public.is_tikora_account_active(p.id)
    limit 1;
    if v_contact_id is null then raise exception 'That active Tikora username was not found'; end if;
  end if;

  insert into public.account_legacy_contacts(user_id, legacy_contact_user_id, instructions, updated_at)
  values (v_user_id, v_contact_id, coalesce(trim(p_instructions), ''), now())
  on conflict (user_id) do update
    set legacy_contact_user_id = excluded.legacy_contact_user_id,
        instructions = excluded.instructions,
        updated_at = now();
  return true;
end;
$$;

revoke all on function public.set_tikora_account_legacy_contact(text, text) from public, anon;
grant execute on function public.set_tikora_account_legacy_contact(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Video gifts: reuse public.gifts, public.wallets, wallet_transactions and XP.
-- ---------------------------------------------------------------------------
create table if not exists public.video_gift_events (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  gift_id text not null references public.gifts(id),
  quantity integer not null check (quantity between 1 and 100),
  coins_spent bigint not null check (coins_spent > 0),
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

create index if not exists video_gift_events_post_created_idx
  on public.video_gift_events(post_id, created_at desc);
create index if not exists video_gift_events_recipient_created_idx
  on public.video_gift_events(recipient_id, created_at desc);

alter table public.video_gift_events enable row level security;
revoke all on public.video_gift_events from public, anon, authenticated;
grant select on public.video_gift_events to authenticated;

drop policy if exists "video gifts follow the post visibility" on public.video_gift_events;
create policy "video gifts follow the post visibility"
  on public.video_gift_events for select to authenticated
  using (
    public.is_tikora_account_active(sender_id)
    and public.is_tikora_account_active(recipient_id)
    and exists (
      select 1 from public.posts p
      where p.id = post_id
        and (
          p.author_id = (select auth.uid())
          or p.visibility = 'public'
          or (
            p.visibility = 'followers'
            and exists (
              select 1 from public.follows f
              where f.follower_id = (select auth.uid())
                and f.followed_id = p.author_id
            )
          )
        )
    )
  );

create or replace function public.send_video_gift(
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
  if not public.is_tikora_account_active(v_sender_id) then
    raise exception 'Reactivate your Tikora account before sending video gifts';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 100 then
    raise exception 'Video gift quantity must be between 1 and 100';
  end if;

  select p.author_id, p.visibility, p.media_type
    into v_recipient_id, v_visibility, v_media_type
  from public.posts p
  where p.id = p_post_id
  for update;

  if v_recipient_id is null then raise exception 'Video post was not found'; end if;
  if v_media_type is distinct from 'video' then raise exception 'Video gifts can only be sent to video posts'; end if;
  if v_recipient_id = v_sender_id then raise exception 'You cannot send a video gift to your own post'; end if;
  if not public.is_tikora_account_active(v_recipient_id) then
    raise exception 'This creator is not currently accepting video gifts';
  end if;
  if v_visibility = 'private' then raise exception 'This video is not eligible to receive gifts'; end if;
  if v_visibility = 'followers' and not exists (
    select 1 from public.follows f
    where f.follower_id = v_sender_id and f.followed_id = v_recipient_id
  ) then
    raise exception 'Follow this creator before sending a gift to this video';
  end if;

  select g.coin_cost, g.name
    into v_coin_cost, v_gift_name
  from public.gifts g
  where g.id = p_gift_id and g.active = true;
  if v_coin_cost is null then raise exception 'Gift is unavailable'; end if;

  v_total := v_coin_cost::bigint * p_quantity::bigint;
  update public.wallets
  set coins = coins - v_total, updated_at = now()
  where user_id = v_sender_id and coins >= v_total
  returning coins into v_remaining;
  if v_remaining is null then raise exception 'Insufficient coin balance or wallet not initialized'; end if;

  insert into public.video_gift_events(post_id, sender_id, recipient_id, gift_id, quantity, coins_spent)
  values (p_post_id, v_sender_id, v_recipient_id, p_gift_id, p_quantity, v_total)
  returning id into v_event_id;

  insert into public.wallet_transactions(user_id, transaction_type, amount, reference_id, note)
  values (
    v_sender_id,
    'gift_spend',
    -v_total,
    v_event_id,
    'Sent video gift ' || p_quantity || ' x ' || v_gift_name
  );

  insert into public.gifter_progress(user_id, xp, updated_at)
  values (v_sender_id, v_total, now())
  on conflict (user_id) do update
    set xp = public.gifter_progress.xp + excluded.xp,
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

revoke all on function public.send_video_gift(uuid, text, integer) from public, anon;
grant execute on function public.send_video_gift(uuid, text, integer) to authenticated;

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
    alter publication supabase_realtime add table public.video_gift_events;
  end if;
end;
$video_gift_realtime$;


-- Deactivation also blocks new core activity and edits, not only public reads.
drop policy if exists "active accounts can update profiles" on public.profiles;
create policy "active accounts can update profiles"
  on public.profiles as restrictive for update to authenticated
  using (public.is_tikora_account_active(id))
  with check (public.is_tikora_account_active(id));

drop policy if exists "active accounts can create posts" on public.posts;
create policy "active accounts can create posts"
  on public.posts as restrictive for insert to authenticated
  with check (public.is_tikora_account_active((select auth.uid())));

drop policy if exists "active accounts can update posts" on public.posts;
create policy "active accounts can update posts"
  on public.posts as restrictive for update to authenticated
  using (public.is_tikora_account_active(author_id))
  with check (public.is_tikora_account_active(author_id));

drop policy if exists "active accounts can delete posts" on public.posts;
create policy "active accounts can delete posts"
  on public.posts as restrictive for delete to authenticated
  using (public.is_tikora_account_active(author_id));

drop policy if exists "active accounts can create comments" on public.comments;
create policy "active accounts can create comments"
  on public.comments as restrictive for insert to authenticated
  with check (public.is_tikora_account_active((select auth.uid())));

drop policy if exists "active accounts can delete comments" on public.comments;
create policy "active accounts can delete comments"
  on public.comments as restrictive for delete to authenticated
  using (public.is_tikora_account_active(author_id));

drop policy if exists "active accounts can create follows" on public.follows;
create policy "active accounts can create follows"
  on public.follows as restrictive for insert to authenticated
  with check (
    public.is_tikora_account_active(follower_id)
    and public.is_tikora_account_active(followed_id)
  );

drop policy if exists "active accounts can remove follows" on public.follows;
create policy "active accounts can remove follows"
  on public.follows as restrictive for delete to authenticated
  using (public.is_tikora_account_active(follower_id));

drop policy if exists "active accounts can like posts" on public.post_likes;
create policy "active accounts can like posts"
  on public.post_likes as restrictive for insert to authenticated
  with check (public.is_tikora_account_active(user_id));

drop policy if exists "active accounts can remove likes" on public.post_likes;
create policy "active accounts can remove likes"
  on public.post_likes as restrictive for delete to authenticated
  using (public.is_tikora_account_active(user_id));

drop policy if exists "active accounts can create LIVE rooms" on public.live_rooms;
create policy "active accounts can create LIVE rooms"
  on public.live_rooms as restrictive for insert to authenticated
  with check (public.is_tikora_account_active(host_id));

drop policy if exists "active accounts can update LIVE rooms" on public.live_rooms;
create policy "active accounts can update LIVE rooms"
  on public.live_rooms as restrictive for update to authenticated
  using (public.is_tikora_account_active(host_id))
  with check (public.is_tikora_account_active(host_id));

drop policy if exists "active accounts can delete LIVE rooms" on public.live_rooms;
create policy "active accounts can delete LIVE rooms"
  on public.live_rooms as restrictive for delete to authenticated
  using (public.is_tikora_account_active(host_id));

drop policy if exists "active users can change LIVE participation" on public.live_participants;
create policy "active users can change LIVE participation"
  on public.live_participants as restrictive for all to authenticated
  using (
    public.is_tikora_account_active(user_id)
    and public.is_tikora_account_active((select auth.uid()))
  )
  with check (
    public.is_tikora_account_active(user_id)
    and public.is_tikora_account_active((select auth.uid()))
  );

-- Existing send_gift also writes gift_events. This trigger makes deactivation
-- enforceable for LIVE gifts without duplicating or rewriting the send_gift RPC.
create or replace function public.guard_tikora_active_gift_accounts()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  if not public.is_tikora_account_active(new.sender_id) then
    raise exception 'Reactivate your Tikora account before sending gifts';
  end if;
  if not public.is_tikora_account_active(new.recipient_id) then
    raise exception 'This creator is not currently accepting gifts';
  end if;
  return new;
end;
$$;

drop trigger if exists tikora_guard_active_live_gift_accounts on public.gift_events;
create trigger tikora_guard_active_live_gift_accounts
  before insert on public.gift_events
  for each row execute function public.guard_tikora_active_gift_accounts();

drop trigger if exists tikora_guard_active_video_gift_accounts on public.video_gift_events;
create trigger tikora_guard_active_video_gift_accounts
  before insert on public.video_gift_events
  for each row execute function public.guard_tikora_active_gift_accounts();

revoke all on function public.guard_tikora_active_gift_accounts() from public, anon, authenticated;

-- Aggregate the recipient's video support on the server so large creator
-- accounts are not truncated by the default PostgREST row limit.
create or replace function public.get_tikora_video_gift_summary()
returns table(gross_gift_coins bigint, gift_count bigint)
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select
    coalesce(sum(e.coins_spent), 0)::bigint,
    coalesce(sum(e.quantity), 0)::bigint
  from public.video_gift_events e
  where e.recipient_id = (select auth.uid());
$$;

revoke all on function public.get_tikora_video_gift_summary() from public, anon;
grant execute on function public.get_tikora_video_gift_summary() to authenticated;

commit;
