begin;

insert into public.badges (id, name, description, badge_type)
values ('live_pro', 'Live Pro', 'Tikora Live Pro creator badge, assigned by authorized administrators.', 'special')
on conflict (id) do update
set name = excluded.name,
    description = excluded.description,
    badge_type = excluded.badge_type;

create or replace function public.admin_list_live_pro_accounts(p_search text default null)
returns table (
  user_id uuid,
  email text,
  display_name text,
  username text,
  created_at timestamptz,
  has_live_pro boolean
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  perform public.require_tikora_admin();

  return query
  select
    u.id,
    u.email::text,
    p.display_name,
    p.username,
    u.created_at,
    exists (
      select 1 from public.user_badges ub
      where ub.user_id = u.id and ub.badge_id = 'live_pro'
    )
  from auth.users u
  join public.profiles p on p.id = u.id
  where p_search is null
     or trim(p_search) = ''
     or coalesce(u.email, '') ilike '%' || trim(p_search) || '%'
     or coalesce(p.display_name, '') ilike '%' || trim(p_search) || '%'
     or coalesce(p.username, '') ilike '%' || trim(p_search) || '%'
  order by
    exists (select 1 from public.user_badges ub where ub.user_id = u.id and ub.badge_id = 'live_pro') desc,
    u.created_at desc
  limit 100;
end;
$$;

revoke all on function public.admin_list_live_pro_accounts(text) from public, anon;
grant execute on function public.admin_list_live_pro_accounts(text) to authenticated;

create or replace function public.admin_set_live_pro_badge(
  p_user_id uuid,
  p_grant boolean,
  p_reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_changed integer;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  perform public.require_tikora_admin();

  if p_user_id is null or p_grant is null then
    raise exception 'Choose a valid account and badge action';
  end if;
  if char_length(coalesce(p_reason, '')) > 500 then
    raise exception 'The audit reason must be 500 characters or fewer';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'Tikora account not found';
  end if;

  if p_grant then
    insert into public.user_badges (user_id, badge_id, awarded_at)
    values (p_user_id, 'live_pro', now())
    on conflict (user_id, badge_id) do nothing;
    get diagnostics v_changed = row_count;
  else
    delete from public.user_badges
    where user_id = p_user_id and badge_id = 'live_pro';
    get diagnostics v_changed = row_count;
  end if;

  if v_changed > 0 then
    insert into public.tikora_admin_audit_log (actor_user_id, action, target_user_id, details)
    values (
      auth.uid(),
      case when p_grant then 'live_pro_badge_granted' else 'live_pro_badge_removed' end,
      p_user_id,
      jsonb_build_object('badge_id', 'live_pro', 'reason', v_reason)
    );
  end if;

  return true;
end;
$$;

revoke all on function public.admin_set_live_pro_badge(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_live_pro_badge(uuid, boolean, text) to authenticated;

commit;
