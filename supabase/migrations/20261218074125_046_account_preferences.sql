-- Persist privacy, communication and notification preferences per Tikora account.
begin;

create table if not exists public.account_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  profile_private boolean not null default false,
  activity_status_visible boolean not null default true,
  personalized_content boolean not null default true,
  push_notifications_enabled boolean not null default true,
  direct_message_policy text not null default 'Followers'
    check (direct_message_policy in ('Everyone', 'Followers', 'No one')),
  updated_at timestamptz not null default now()
);

alter table public.account_preferences enable row level security;
revoke all on table public.account_preferences from public, anon, authenticated;
grant select, insert, update on table public.account_preferences to authenticated;

drop policy if exists "users read their own account preferences" on public.account_preferences;
create policy "users read their own account preferences"
  on public.account_preferences for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "users create their own account preferences" on public.account_preferences;
create policy "users create their own account preferences"
  on public.account_preferences for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "users update their own account preferences" on public.account_preferences;
create policy "users update their own account preferences"
  on public.account_preferences for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

commit;
