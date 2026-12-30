-- Creator follow graph; access is still gated by Nightstream eligibility and creator approval.
create table if not exists public.nightstream_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  creator_id uuid not null references public.nightstream_creator_profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, creator_id),
  constraint nightstream_follow_no_self check (follower_id <> creator_id)
);
create index if not exists nightstream_follows_creator_idx
  on public.nightstream_follows(creator_id, created_at desc);

alter table public.nightstream_follows enable row level security;
create policy "nightstream eligible users read own follow graph"
  on public.nightstream_follows for select to authenticated
  using (public.nightstream_has_access() and (follower_id = auth.uid() or creator_id = auth.uid() or public.nightstream_is_admin()));
create policy "nightstream users follow approved creators"
  on public.nightstream_follows for insert to authenticated
  with check (
    public.nightstream_has_access()
    and follower_id = auth.uid()
    and exists (
      select 1 from public.nightstream_creator_profiles c
      where c.user_id = creator_id and c.creator_status = 'approved'
    )
  );
create policy "nightstream users unfollow own relationships"
  on public.nightstream_follows for delete to authenticated
  using (public.nightstream_has_access() and (follower_id = auth.uid() or public.nightstream_is_admin()));
grant select, insert, delete on public.nightstream_follows to authenticated;
grant all on public.nightstream_follows to service_role;
