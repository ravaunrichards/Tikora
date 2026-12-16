-- Restore the safe account-status helper required by moderation RLS policies.
-- It returns only a boolean, uses an empty search_path, and runs with row_security off.
grant execute on function public.is_tikora_account_active(uuid) to anon, authenticated;

-- Keep the room-visibility and account-lifecycle restrictions in one conjunctive
-- predicate. Separate permissive SELECT policies would be ORed and could bypass
-- the room audience check.
drop policy if exists "active accounts are visible in LIVE gift reads" on public.gift_events;
drop policy if exists "gift events are visible to authorized LIVE viewers" on public.gift_events;
create policy "active gift events are visible to authorized LIVE viewers"
on public.gift_events for select to authenticated
using (
  public.can_view_tikora_live_room(room_id)
  and public.is_tikora_account_active(sender_id)
  and public.is_tikora_account_active(recipient_id)
);

-- Split write-only owner policies from SELECT policies. This preserves the
-- original INSERT/UPDATE/DELETE predicates while avoiding permissive ALL+SELECT overlap.

drop policy if exists "club owners create and update Heart Me" on public.fan_club_heart_me;
create policy "club owners create Heart Me"
on public.fan_club_heart_me for insert to public
with check (
  created_by = (select auth.uid())
  and exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_heart_me.fan_club_id
      and c.creator_id = (select auth.uid())
  )
);
create policy "club owners update Heart Me"
on public.fan_club_heart_me for update to public
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_heart_me.fan_club_id
      and c.creator_id = (select auth.uid())
  )
)
with check (
  created_by = (select auth.uid())
  and exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_heart_me.fan_club_id
      and c.creator_id = (select auth.uid())
  )
);
create policy "club owners delete Heart Me"
on public.fan_club_heart_me for delete to public
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_heart_me.fan_club_id
      and c.creator_id = (select auth.uid())
  )
);

drop policy if exists "members and creator contribute their own Heart Me" on public.fan_club_heart_me_votes;
create policy "members and creator insert their own Heart Me"
on public.fan_club_heart_me_votes for insert to public
with check (
  user_id = (select auth.uid())
  and (
    public.is_tikora_fan_club_member(fan_club_id)
    or exists (
      select 1 from public.fan_clubs c
      where c.id = fan_club_heart_me_votes.fan_club_id
        and c.creator_id = (select auth.uid())
    )
  )
);
create policy "members and creator update their own Heart Me"
on public.fan_club_heart_me_votes for update to public
using (
  user_id = (select auth.uid())
  and (
    public.is_tikora_fan_club_member(fan_club_id)
    or exists (
      select 1 from public.fan_clubs c
      where c.id = fan_club_heart_me_votes.fan_club_id
        and c.creator_id = (select auth.uid())
    )
  )
)
with check (
  user_id = (select auth.uid())
  and (
    public.is_tikora_fan_club_member(fan_club_id)
    or exists (
      select 1 from public.fan_clubs c
      where c.id = fan_club_heart_me_votes.fan_club_id
        and c.creator_id = (select auth.uid())
    )
  )
);
create policy "members and creator delete their own Heart Me"
on public.fan_club_heart_me_votes for delete to public
using (
  user_id = (select auth.uid())
  and (
    public.is_tikora_fan_club_member(fan_club_id)
    or exists (
      select 1 from public.fan_clubs c
      where c.id = fan_club_heart_me_votes.fan_club_id
        and c.creator_id = (select auth.uid())
    )
  )
);

drop policy if exists "fan club owners manage perks" on public.fan_club_perks;
create policy "fan club owners create perks"
on public.fan_club_perks for insert to public
with check (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_perks.fan_club_id
      and c.creator_id = (select auth.uid())
  )
);
create policy "fan club owners update perks"
on public.fan_club_perks for update to public
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_perks.fan_club_id
      and c.creator_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_perks.fan_club_id
      and c.creator_id = (select auth.uid())
  )
);
create policy "fan club owners delete perks"
on public.fan_club_perks for delete to public
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_perks.fan_club_id
      and c.creator_id = (select auth.uid())
  )
);

drop policy if exists "creators manage their own fan club" on public.fan_clubs;
create policy "creators create their own fan club"
on public.fan_clubs for insert to public
with check (creator_id = (select auth.uid()));
create policy "creators update their own fan club"
on public.fan_clubs for update to public
using (creator_id = (select auth.uid()))
with check (creator_id = (select auth.uid()));
create policy "creators delete their own fan club"
on public.fan_clubs for delete to public
using (creator_id = (select auth.uid()));

drop policy if exists "creators manage their goals" on public.live_goals;
create policy "creators create their goals"
on public.live_goals for insert to public
with check (host_id = (select auth.uid()));
create policy "creators update their goals"
on public.live_goals for update to public
using (host_id = (select auth.uid()))
with check (host_id = (select auth.uid()));
create policy "creators delete their goals"
on public.live_goals for delete to public
using (host_id = (select auth.uid()));

drop policy if exists "creators manage their recordings" on public.live_recordings;
create policy "creators create their recordings"
on public.live_recordings for insert to public
with check (host_id = (select auth.uid()));
create policy "creators update their recordings"
on public.live_recordings for update to public
using (host_id = (select auth.uid()))
with check (host_id = (select auth.uid()));
create policy "creators delete their recordings"
on public.live_recordings for delete to public
using (host_id = (select auth.uid()));

drop policy if exists "fan club owners manage private settings" on public.fan_club_private_settings;
create policy "fan club owners create private settings"
on public.fan_club_private_settings for insert to authenticated
with check (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_private_settings.fan_club_id
      and c.creator_id = (select auth.uid())
  )
);
create policy "fan club owners update private settings"
on public.fan_club_private_settings for update to authenticated
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_private_settings.fan_club_id
      and c.creator_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_private_settings.fan_club_id
      and c.creator_id = (select auth.uid())
  )
);
create policy "fan club owners delete private settings"
on public.fan_club_private_settings for delete to authenticated
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_private_settings.fan_club_id
      and c.creator_id = (select auth.uid())
  )
);
