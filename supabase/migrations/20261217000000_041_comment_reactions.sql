-- Durable comment reactions. Users may only create or remove their own reaction.
create table if not exists public.comment_likes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create index if not exists comment_likes_user_created_idx
  on public.comment_likes(user_id, created_at desc);

alter table public.comment_likes enable row level security;

create policy "comment reactions are visible with their post"
on public.comment_likes for select to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1
    from public.comments c
    join public.posts p on p.id = c.post_id
    where c.id = comment_likes.comment_id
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

create policy "users react to comments on accessible posts"
on public.comment_likes for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.comments c
    join public.posts p on p.id = c.post_id
    where c.id = comment_likes.comment_id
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

create policy "users remove their own comment reactions"
on public.comment_likes for delete to authenticated
using (user_id = (select auth.uid()));
