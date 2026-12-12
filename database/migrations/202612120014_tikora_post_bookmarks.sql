-- TIKORA saved posts/bookmarks with owner-scoped access.

create table if not exists public.post_bookmarks (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index if not exists post_bookmarks_user_created_idx
  on public.post_bookmarks (user_id, created_at desc);

alter table public.post_bookmarks enable row level security;

drop policy if exists "TIKORA users read own bookmarks" on public.post_bookmarks;
create policy "TIKORA users read own bookmarks"
  on public.post_bookmarks for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "TIKORA users bookmark visible public posts" on public.post_bookmarks;
create policy "TIKORA users bookmark visible public posts"
  on public.post_bookmarks for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.posts p
      where p.id = post_id and p.visibility = 'public'
    )
  );

drop policy if exists "TIKORA users remove own bookmarks" on public.post_bookmarks;
create policy "TIKORA users remove own bookmarks"
  on public.post_bookmarks for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.post_bookmarks from anon, authenticated;
grant select, insert, delete on public.post_bookmarks to authenticated;

do $tikora_realtime$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.post_bookmarks;
    exception when duplicate_object then
      null;
    end;
  end if;
end;
$tikora_realtime$;
