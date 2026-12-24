-- TIKORA: reliable, privacy-aware profile relationship lists.
-- Friends are explicit accepted friend requests; followers/following are follows.
-- The RPC returns identifiers only and leaves profile fields behind normal profile RLS.

begin;

create or replace function public.get_tikora_public_profile_relationships(
  p_profile_id uuid,
  p_relationship text
)
returns table (related_profile_id uuid)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_viewer_id uuid := auth.uid();
  v_profile_private boolean;
  v_show_relationship boolean;
begin
  if v_viewer_id is null then
    raise exception 'Sign in to view relationship lists';
  end if;
  if p_profile_id is null then
    raise exception 'Choose a valid Tikora profile';
  end if;
  if p_relationship not in ('friends', 'followers', 'following') then
    raise exception 'Unsupported relationship list';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_profile_id) then
    raise exception 'Tikora profile not found';
  end if;

  select coalesce(ap.profile_private, false)
    into v_profile_private
  from public.account_preferences ap
  where ap.user_id = p_profile_id;

  if v_viewer_id <> p_profile_id
     and v_profile_private
     and not exists (
       select 1 from public.follows f
       where f.follower_id = v_viewer_id and f.followed_id = p_profile_id
     ) then
    return;
  end if;

  select case p_relationship
    when 'friends' then coalesce(rp.show_friends, true)
    when 'followers' then coalesce(rp.show_followers, true)
    when 'following' then coalesce(rp.show_following, true)
  end
  into v_show_relationship
  from (select 1) seed
  left join public.tikora_relationship_preferences rp on rp.user_id = p_profile_id;

  if v_viewer_id <> p_profile_id and not coalesce(v_show_relationship, true) then
    return;
  end if;

  return query
  with candidates as (
    select
      case when fr.sender_id = p_profile_id then fr.recipient_id else fr.sender_id end as profile_id,
      fr.responded_at as relation_at
    from public.tikora_friend_requests fr
    where p_relationship = 'friends'
      and fr.status = 'accepted'
      and p_profile_id in (fr.sender_id, fr.recipient_id)

    union all

    select f.follower_id, f.created_at
    from public.follows f
    where p_relationship = 'followers'
      and f.followed_id = p_profile_id

    union all

    select f.followed_id, f.created_at
    from public.follows f
    where p_relationship = 'following'
      and f.follower_id = p_profile_id
  )
  select c.profile_id
  from candidates c
  join public.profiles p on p.id = c.profile_id
  where c.profile_id <> p_profile_id
    and public.is_tikora_account_active(c.profile_id)
    and not public.is_tikora_user_blocked(c.profile_id)
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = p_profile_id and b.blocked_id = c.profile_id)
         or (b.blocker_id = c.profile_id and b.blocked_id = p_profile_id)
    )
  order by c.relation_at desc nulls last, c.profile_id;
end;
$$;

revoke all on function public.get_tikora_public_profile_relationships(uuid, text) from public, anon;
grant execute on function public.get_tikora_public_profile_relationships(uuid, text) to authenticated;

commit;
