

-- InitPlan fixes: evaluate auth.uid() once per statement, not per row.
drop policy if exists "Admins can read payment merchant settings" on public.payment_merchant_settings;
create policy "Admins can read payment merchant settings"
on public.payment_merchant_settings for select to authenticated
using (exists (select 1 from public.tikora_admins a where a.user_id = (select auth.uid())));

drop policy if exists "Super admins can update payment merchant settings" on public.payment_merchant_settings;
create policy "Super admins can update payment merchant settings"
on public.payment_merchant_settings for update to authenticated
using (exists (select 1 from public.tikora_admins a where a.user_id = (select auth.uid()) and a.role = 'super_admin'))
with check (exists (select 1 from public.tikora_admins a where a.user_id = (select auth.uid()) and a.role = 'super_admin'));

drop policy if exists "Admins can read payment provider activation" on public.payment_provider_activation;
create policy "Admins can read payment provider activation"
on public.payment_provider_activation for select to authenticated
using (exists (select 1 from public.tikora_admins a where a.user_id = (select auth.uid())));

-- Gift studio: combine the two authenticated SELECT predicates without changing access.
drop policy if exists "admins can inspect gift studio assets" on public.gift_assets;
drop policy if exists "published gift assets are readable" on public.gift_assets;
create policy "gift assets visible to admins and published catalog"
on public.gift_assets for select to authenticated
using ((status = 'published') or (select public.is_tikora_admin()));

-- Short Drama: split ALL into write-only policies so SELECT has one policy,
-- while preserving public published reads and creator ownership checks.
drop policy if exists "Creators manage their drama episodes" on public.short_drama_episodes;
drop policy if exists "Published drama episodes are viewable" on public.short_drama_episodes;
create policy "Published drama episodes are viewable"
on public.short_drama_episodes for select to public
using (published = true or creator_id = (select auth.uid()));
create policy "Creators insert their drama episodes"
on public.short_drama_episodes for insert to authenticated
with check (
  creator_id = (select auth.uid())
  and exists (
    select 1 from public.short_drama_series s
    where s.id = short_drama_episodes.series_id
      and s.creator_id = (select auth.uid())
  )
);
create policy "Creators update their drama episodes"
on public.short_drama_episodes for update to authenticated
using (creator_id = (select auth.uid()))
with check (
  creator_id = (select auth.uid())
  and exists (
    select 1 from public.short_drama_series s
    where s.id = short_drama_episodes.series_id
      and s.creator_id = (select auth.uid())
  )
);
create policy "Creators delete their drama episodes"
on public.short_drama_episodes for delete to authenticated
using (creator_id = (select auth.uid()));

drop policy if exists "Creators manage their drama series" on public.short_drama_series;
drop policy if exists "Published drama series are viewable" on public.short_drama_series;
create policy "Published drama series are viewable"
on public.short_drama_series for select to public
using (published = true or creator_id = (select auth.uid()));
create policy "Creators insert their drama series"
on public.short_drama_series for insert to authenticated
with check (creator_id = (select auth.uid()));
create policy "Creators update their drama series"
on public.short_drama_series for update to authenticated
using (creator_id = (select auth.uid()))
with check (creator_id = (select auth.uid()));
create policy "Creators delete their drama series"
on public.short_drama_series for delete to authenticated
using (creator_id = (select auth.uid()));

