-- TIKORA core social product: profiles, text publishing, feed, follows and likes.
-- Apply only to the dedicated TIKORA Supabase project.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username = lower(username) and username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null default 'Creator' check (char_length(display_name) between 1 and 60),
  bio text not null default '' check (char_length(bio) <= 160),
  avatar_url text,
  is_private boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 4000),
  visibility text not null default 'public' check (visibility in ('public','followers','private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index if not exists posts_feed_idx on public.posts (created_at desc) where visibility = 'public';
create index if not exists posts_author_idx on public.posts (author_id, created_at desc);
create index if not exists post_likes_user_idx on public.post_likes (user_id, created_at desc);
create index if not exists follows_following_idx on public.follows (following_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.follows enable row level security;

drop policy if exists "Profiles are readable" on public.profiles;
create policy "Profiles are readable" on public.profiles
  for select to anon, authenticated using (true);

drop policy if exists "Users update their own profile" on public.profiles;
create policy "Users update their own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "Public posts are readable" on public.posts;
create policy "Public posts are readable" on public.posts
  for select to anon, authenticated
  using (visibility = 'public' or author_id = (select auth.uid()));

drop policy if exists "Users publish their own posts" on public.posts;
create policy "Users publish their own posts" on public.posts
  for insert to authenticated
  with check (author_id = (select auth.uid()));

drop policy if exists "Authors update their own posts" on public.posts;
create policy "Authors update their own posts" on public.posts
  for update to authenticated using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));

drop policy if exists "Authors delete their own posts" on public.posts;
create policy "Authors delete their own posts" on public.posts
  for delete to authenticated using (author_id = (select auth.uid()));

drop policy if exists "Likes are readable" on public.post_likes;
create policy "Likes are readable" on public.post_likes
  for select to anon, authenticated using (true);

drop policy if exists "Users like posts as themselves" on public.post_likes;
create policy "Users like posts as themselves" on public.post_likes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.posts p where p.id = post_id and p.visibility = 'public')
  );

drop policy if exists "Users remove their own likes" on public.post_likes;
create policy "Users remove their own likes" on public.post_likes
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Follow relationships are readable" on public.follows;
create policy "Follow relationships are readable" on public.follows
  for select to anon, authenticated using (true);

drop policy if exists "Users follow as themselves" on public.follows;
create policy "Users follow as themselves" on public.follows
  for insert to authenticated
  with check (follower_id = (select auth.uid()));

drop policy if exists "Users unfollow as themselves" on public.follows;
create policy "Users unfollow as themselves" on public.follows
  for delete to authenticated using (follower_id = (select auth.uid()));

-- Create a profile automatically for every new authenticated account.
create or replace function public.tikora_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate text;
begin
  candidate := lower(regexp_replace(coalesce(new.raw_user_meta_data ->> 'username', split_part(coalesce(new.email, ''), '@', 1), 'creator'), '[^a-zA-Z0-9_]', '', 'g'));
  candidate := left(candidate, 15);
  if char_length(candidate) < 3 then
    candidate := 'user_' || left(replace(new.id::text, '-', ''), 8);
  end if;

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    candidate || '_' || left(replace(new.id::text, '-', ''), 5),
    coalesce(nullif(left(new.raw_user_meta_data ->> 'display_name', 60), ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Creator')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists tikora_on_auth_user_created on auth.users;
create trigger tikora_on_auth_user_created
  after insert on auth.users
  for each row execute function public.tikora_handle_new_user();

grant select on public.profiles, public.posts, public.post_likes, public.follows to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant insert, update, delete on public.posts to authenticated;
grant insert, delete on public.post_likes, public.follows to authenticated;
