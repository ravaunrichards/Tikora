-- Public-facing profile statistics and authorised Admin badge lookup.
-- Friend means a mutual follow. Subscriber count is intentionally not fabricated:
-- Tikora does not yet have a creator subscription table in the current schema.
begin;

create or replace function public.get_tikora_public_profile_friend_count(p_profile_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select count(*)::bigint
  from public.follows outgoing
  where outgoing.follower_id = p_profile_id
    and outgoing.followed_id <> p_profile_id
    and exists (
      select 1
      from public.follows incoming
      where incoming.follower_id = outgoing.followed_id
        and incoming.followed_id = p_profile_id
    )
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = p_profile_id and b.blocked_id = outgoing.followed_id)
         or (b.blocker_id = outgoing.followed_id and b.blocked_id = p_profile_id)
    )
    and public.is_tikora_account_active(p_profile_id)
    and not public.is_tikora_user_blocked(p_profile_id)
    and (
      not coalesce((select ap.profile_private from public.account_preferences ap where ap.user_id = p_profile_id), false)
      or auth.uid() = p_profile_id
      or exists (
        select 1 from public.follows viewer_follow
        where viewer_follow.follower_id = auth.uid()
          and viewer_follow.followed_id = p_profile_id
      )
    );
$$;
revoke all on function public.get_tikora_public_profile_friend_count(uuid) from public;
grant execute on function public.get_tikora_public_profile_friend_count(uuid) to authenticated;

create or replace function public.get_tikora_public_profile_friends(p_profile_id uuid)
returns table (friend_id uuid)
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select outgoing.followed_id
  from public.follows outgoing
  where outgoing.follower_id = p_profile_id
    and outgoing.followed_id <> p_profile_id
    and exists (
      select 1 from public.follows incoming
      where incoming.follower_id = outgoing.followed_id
        and incoming.followed_id = p_profile_id
    )
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = p_profile_id and b.blocked_id = outgoing.followed_id)
         or (b.blocker_id = outgoing.followed_id and b.blocked_id = p_profile_id)
    )
    and public.is_tikora_account_active(p_profile_id)
    and not public.is_tikora_user_blocked(p_profile_id)
    and (
      not coalesce((select ap.profile_private from public.account_preferences ap where ap.user_id = p_profile_id), false)
      or auth.uid() = p_profile_id
      or exists (
        select 1 from public.follows viewer_follow
        where viewer_follow.follower_id = auth.uid()
          and viewer_follow.followed_id = p_profile_id
      )
    )
  order by outgoing.created_at desc;
$$;
revoke all on function public.get_tikora_public_profile_friends(uuid) from public;
grant execute on function public.get_tikora_public_profile_friends(uuid) to authenticated;

-- The profile badge exposes only a boolean, never the admin role or audit data.
create or replace function public.is_tikora_profile_admin(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select exists (
    select 1 from public.tikora_admins a
    where a.user_id = p_user_id
      and a.role in ('admin', 'super_admin')
  );
$$;
revoke all on function public.is_tikora_profile_admin(uuid) from public;
grant execute on function public.is_tikora_profile_admin(uuid) to anon, authenticated;

commit;
