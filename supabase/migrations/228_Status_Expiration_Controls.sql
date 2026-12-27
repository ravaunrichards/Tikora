-- Tikora migration 228: Status Expiration Controls
-- Preserve existing Status records and policies while allowing the owner to
-- select a supported expiry duration. The default remains 24 hours.

begin;

alter table public.creator_stories
  add column if not exists expires_in_hours integer not null default 24;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.creator_stories'::regclass
      and conname = 'creator_stories_expires_in_hours_check'
  ) then
    alter table public.creator_stories
      add constraint creator_stories_expires_in_hours_check
      check (expires_in_hours in (1, 6, 12, 24, 48, 168));
  end if;
end;
$$;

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

  new.created_at := now();
  new.expires_at := new.created_at + make_interval(hours => new.expires_in_hours);
  return new;
end;
$$;

comment on column public.creator_stories.expires_in_hours is
  'Owner-selected Status lifetime in hours. Supported values: 1, 6, 12, 24, 48, 168; default 24.';

commit;
