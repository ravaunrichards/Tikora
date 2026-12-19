-- Admin-managed LIVE PRO creator badge. The public can read the badge mark,
-- but only Tikora administrators can grant or revoke it.
begin;

create table if not exists public.live_pro_accounts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  granted_at timestamptz not null default now(),
  granted_by uuid references auth.users(id) on delete set null
);

alter table public.live_pro_accounts enable row level security;
revoke all on public.live_pro_accounts from public, anon, authenticated;
grant select on public.live_pro_accounts to anon, authenticated;
grant all on public.live_pro_accounts to service_role;

drop policy if exists "LIVE PRO marks are public and read only" on public.live_pro_accounts;
create policy "LIVE PRO marks are public and read only"
  on public.live_pro_accounts
  for select
  to anon, authenticated
  using (true);

create or replace function public.admin_set_live_pro(
  p_user_id uuid,
  p_enabled boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  perform public.require_tikora_admin();

  if p_user_id is null or p_enabled is null then
    raise exception 'Choose an account and a valid LIVE PRO badge action';
  end if;

  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'Tikora account not found';
  end if;

  if p_enabled then
    insert into public.live_pro_accounts(user_id, granted_by)
    values (p_user_id, auth.uid())
    on conflict (user_id) do update
      set granted_by = auth.uid();
  else
    delete from public.live_pro_accounts
    where user_id = p_user_id;
  end if;

  insert into public.tikora_admin_audit_log(actor_user_id, action, target_user_id, details)
  values (
    auth.uid(),
    case when p_enabled then 'live_pro_badge_granted' else 'live_pro_badge_removed' end,
    p_user_id,
    jsonb_build_object('enabled', p_enabled)
  );

  return true;
end;
$$;

revoke all on function public.admin_set_live_pro(uuid, boolean) from public, anon;
grant execute on function public.admin_set_live_pro(uuid, boolean) to authenticated;

commit;
