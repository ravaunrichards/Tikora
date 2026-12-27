-- Tikora migration 229: Status Audience Privacy And Personalization
-- Reuse the existing owner-scoped follow lists for Close Friends and custom Status
-- audiences. Add persistent bookmarks and mutes, and enforce audience visibility
-- for Status rows, view records and private media through one server-side check.

begin;

alter table public.creator_stories
  add column if not exists audience_list_id uuid;

alter table public.creator_stories
  drop constraint if exists creator_stories_audience_check;

alter table public.creator_stories
  add constraint creator_stories_audience_check
  check (audience in ('public', 'followers', 'close_friends', 'custom', 'private'));

alter table public.creator_stories
  drop constraint if exists creator_stories_audience_list_required_check;

alter table public.creator_stories
  add constraint creator_stories_audience_list_required_check
  check (
    (audience in ('close_friends', 'custom') and audience_list_id is not null)
    or (audience not in ('close_friends', 'custom') and audience_list_id is null)
  );

alter table public.creator_stories
  drop constraint if exists creator_stories_audience_list_id_fkey;

alter table public.creator_stories
  add constraint creator_stories_audience_list_id_fkey
  foreign key (audience_list_id)
  references public.tikora_follow_lists(id)
  on delete restrict;

create table if not exists public.tikora_status_bookmarks (
  owner_id uuid not null references public.profiles(id) on delete cascade,
  story_id uuid not null references public.creator_stories(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, story_id)
);

create index if not exists tikora_status_bookmarks_owner_created_idx
  on public.tikora_status_bookmarks(owner_id, created_at desc);
create index if not exists tikora_status_bookmarks_story_idx
  on public.tikora_status_bookmarks(story_id);

alter table public.tikora_status_bookmarks enable row level security;
revoke all on table public.tikora_status_bookmarks from public, anon, authenticated;
grant select, insert, delete on table public.tikora_status_bookmarks to authenticated;

drop policy if exists tikora_status_bookmarks_owner_read on public.tikora_status_bookmarks;
create policy tikora_status_bookmarks_owner_read
  on public.tikora_status_bookmarks for select to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists tikora_status_bookmarks_owner_insert on public.tikora_status_bookmarks;
create policy tikora_status_bookmarks_owner_insert
  on public.tikora_status_bookmarks for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists tikora_status_bookmarks_owner_delete on public.tikora_status_bookmarks;
create policy tikora_status_bookmarks_owner_delete
  on public.tikora_status_bookmarks for delete to authenticated
  using (owner_id = (select auth.uid()));

create table if not exists public.tikora_status_mutes (
  owner_id uuid not null references public.profiles(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, creator_id),
  constraint tikora_status_mutes_not_self check (owner_id <> creator_id)
);

create index if not exists tikora_status_mutes_creator_idx
  on public.tikora_status_mutes(creator_id);

create index if not exists creator_stories_audience_list_idx
  on public.creator_stories(audience_list_id)
  where audience_list_id is not null;

alter table public.tikora_status_mutes enable row level security;
revoke all on table public.tikora_status_mutes from public, anon, authenticated;
grant select, insert, delete on table public.tikora_status_mutes to authenticated;

drop policy if exists tikora_status_mutes_owner_read on public.tikora_status_mutes;
create policy tikora_status_mutes_owner_read
  on public.tikora_status_mutes for select to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists tikora_status_mutes_owner_insert on public.tikora_status_mutes;
create policy tikora_status_mutes_owner_insert
  on public.tikora_status_mutes for insert to authenticated
  with check (owner_id = (select auth.uid()) and owner_id <> creator_id);

drop policy if exists tikora_status_mutes_owner_delete on public.tikora_status_mutes;
create policy tikora_status_mutes_owner_delete
  on public.tikora_status_mutes for delete to authenticated
  using (owner_id = (select auth.uid()));

create or replace function public.can_view_tikora_status(p_story_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.creator_stories s
      where s.id = p_story_id
        and s.expires_at > now()
        and (
          s.creator_id = auth.uid()
          or (
            not public.is_tikora_user_blocked(s.creator_id)
            and (
              s.audience = 'public'
              or (
                s.audience = 'followers'
                and exists (
                  select 1
                  from public.follows f
                  where f.follower_id = auth.uid()
                    and f.followed_id = s.creator_id
                )
              )
              or (
                s.audience = 'close_friends'
                and exists (
                  select 1
                  from public.tikora_follow_lists l
                  join public.tikora_follow_list_members m on m.list_id = l.id
                  where l.id = s.audience_list_id
                    and l.owner_id = s.creator_id
                    and lower(trim(l.name)) = 'close friends'
                    and m.user_id = auth.uid()
                )
              )
              or (
                s.audience = 'custom'
                and exists (
                  select 1
                  from public.tikora_follow_lists l
                  join public.tikora_follow_list_members m on m.list_id = l.id
                  where l.id = s.audience_list_id
                    and l.owner_id = s.creator_id
                    and m.user_id = auth.uid()
                )
              )
            )
          )
        )
    );
$$;

revoke all on function public.can_view_tikora_status(uuid) from public, anon;
grant execute on function public.can_view_tikora_status(uuid) to authenticated;

drop policy if exists tikora_status_bookmarks_owner_insert on public.tikora_status_bookmarks;
create policy tikora_status_bookmarks_owner_insert
  on public.tikora_status_bookmarks for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and public.can_view_tikora_status(story_id)
  );

create or replace function public.set_tikora_story_expiration()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.expires_in_hours is null
     or new.expires_in_hours not in (1, 6, 12, 24, 48, 168) then
    raise exception 'Unsupported Status expiration duration.'
      using errcode = '23514';
  end if;

  if new.audience in ('close_friends', 'custom') then
    if new.audience_list_id is null or not exists (
      select 1
      from public.tikora_follow_lists l
      where l.id = new.audience_list_id
        and l.owner_id = new.creator_id
        and (
          new.audience <> 'close_friends'
          or lower(trim(l.name)) = 'close friends'
        )
    ) then
      raise exception 'Choose a valid audience list owned by this account.'
        using errcode = '23514';
    end if;
  else
    new.audience_list_id := null;
  end if;

  new.created_at := now();
  new.expires_at := new.created_at + make_interval(hours => new.expires_in_hours);
  return new;
end;
$$;

drop policy if exists "active stories visible to their audience" on public.creator_stories;
create policy "active Status updates visible to their selected audience"
  on public.creator_stories
  for select to authenticated
  using (public.can_view_tikora_status(id));

drop policy if exists "viewers record a view of an accessible story" on public.story_views;
create policy "viewers record a view of an accessible Status"
  on public.story_views
  for insert to authenticated
  with check (
    viewer_id = (select auth.uid())
    and exists (
      select 1
      from public.creator_stories s
      where s.id = story_views.story_id
        and s.creator_id <> (select auth.uid())
        and public.can_view_tikora_status(s.id)
    )
  );

drop policy if exists "Tikora story media visible to story audience" on storage.objects;
drop policy if exists "story media visible to the same audience as its story" on storage.objects;

create policy "Tikora Status media visible to authorized viewers"
  on storage.objects
  for select to authenticated
  using (
    bucket_id = 'tikora-media'
    and (storage.foldername(name))[1] = 'stories'
    and exists (
      select 1
      from public.creator_stories s
      where s.media_path = storage.objects.name
        and public.can_view_tikora_status(s.id)
    )
  );

comment on column public.creator_stories.audience_list_id is
  'References the creator-owned follow list used for Close Friends or custom Status audiences.';

commit;
