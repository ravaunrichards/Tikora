begin;

create table if not exists public.tikora_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('super_admin', 'admin')),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);

alter table public.tikora_admins enable row level security;

revoke all on table public.tikora_admins from anon, authenticated;
grant select on table public.tikora_admins to authenticated;

drop policy if exists "admins can view their own admin grant" on public.tikora_admins;
create policy "admins can view their own admin grant"
  on public.tikora_admins
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.is_tikora_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select exists (
    select 1
    from public.tikora_admins a
    where a.user_id = (select auth.uid())
      and a.role in ('super_admin', 'admin')
  );
$$;

revoke all on function public.is_tikora_admin() from public, anon;
grant execute on function public.is_tikora_admin() to authenticated;

insert into public.tikora_admins (user_id, role)
select u.id, 'super_admin'
from auth.users u
where lower(u.email) = lower('RavaunRichards565@Gmail.com')
  and u.email_confirmed_at is not null
on conflict (user_id) do update
set role = 'super_admin';

commit;
