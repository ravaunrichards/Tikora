-- Phase 6 viewing-signal hardening: prevent clients from directly writing ranking inputs.
revoke insert, update on table public.post_view_events from public, anon, authenticated;
grant select on table public.post_view_events to authenticated;
drop policy if exists "users record their own post views" on public.post_view_events;
drop policy if exists "users update their own post views" on public.post_view_events;

create or replace function public.record_tikora_post_view(p_post_id uuid,p_watch_ms integer default 0,p_completed boolean default false)
returns boolean
language plpgsql
security definer
set search_path=''
set row_security=off
as $$
declare
  v_user uuid := auth.uid();
  v_rows integer := 0;
begin
  if v_user is null or p_post_id is null then return false; end if;
  if not exists (
    select 1 from public.posts p
    where p.id=p_post_id
      and p.status='published'
      and coalesce(p.published_at,p.created_at)<=now()
      and (
        p.author_id=v_user
        or p.visibility='public'
        or (p.visibility='followers' and exists(
          select 1 from public.follows f where f.follower_id=v_user and f.followed_id=p.author_id
        ))
      )
      and public.is_tikora_account_active(p.author_id)
      and not public.is_tikora_user_blocked(p.author_id)
  ) then return false; end if;

  -- A first impression records zero watch time. Later updates cannot claim more
  -- elapsed watch time than wall-clock time since the previous accepted update (+2s tolerance).
  insert into public.post_view_events(user_id,post_id,view_date,watch_ms,completed)
  values(v_user,p_post_id,(now() at time zone 'UTC')::date,0,false)
  on conflict(user_id,post_id,view_date) do update set
    watch_ms=greatest(
      public.post_view_events.watch_ms,
      least(
        greatest(0,least(coalesce(p_watch_ms,0),3600000)),
        public.post_view_events.watch_ms
          + greatest(0,least(3600000,ceil(extract(epoch from(now()-public.post_view_events.last_viewed_at))*1000)::integer+2000))
      )
    ),
    completed=public.post_view_events.completed or (
      coalesce(p_completed,false)
      and greatest(0,least(coalesce(p_watch_ms,0),3600000))
        <= public.post_view_events.watch_ms
          + greatest(0,least(3600000,ceil(extract(epoch from(now()-public.post_view_events.last_viewed_at))*1000)::integer+2000))
    ),
    view_count=case
      when public.post_view_events.last_viewed_at<=now()-interval '30 seconds'
      then least(1000,public.post_view_events.view_count+1)
      else public.post_view_events.view_count
    end,
    last_viewed_at=case
      when public.post_view_events.last_viewed_at<=now()-interval '30 seconds'
        or public.post_view_events.watch_ms < least(
          greatest(0,least(coalesce(p_watch_ms,0),3600000)),
          public.post_view_events.watch_ms
            + greatest(0,least(3600000,ceil(extract(epoch from(now()-public.post_view_events.last_viewed_at))*1000)::integer+2000))
        )
      then now()
      else public.post_view_events.last_viewed_at
    end
  where public.post_view_events.last_viewed_at<=now()-interval '30 seconds'
     or public.post_view_events.watch_ms < least(
       greatest(0,least(coalesce(p_watch_ms,0),3600000)),
       public.post_view_events.watch_ms
         + greatest(0,least(3600000,ceil(extract(epoch from(now()-public.post_view_events.last_viewed_at))*1000)::integer+2000))
     )
     or (coalesce(p_completed,false) and not public.post_view_events.completed);

  get diagnostics v_rows=row_count;
  return v_rows>0;
end;
$$;
revoke all on function public.record_tikora_post_view(uuid,integer,boolean) from public,anon;
grant execute on function public.record_tikora_post_view(uuid,integer,boolean) to authenticated;
comment on function public.record_tikora_post_view(uuid,integer,boolean) is
'Records authenticated post impressions; watch-time updates are bounded by elapsed server time and direct client table writes are disabled.';
