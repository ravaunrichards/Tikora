begin;

-- Phase 12B.3: a department-aware, read-only and minimised account lookup.
-- Keep the legacy admin_list_accounts() contract untouched for existing admins.
create or replace function public.admin_list_account_profiles(p_search text default null)
returns table (
  user_id uuid,
  display_name text,
  username text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_search is not null and char_length(btrim(p_search)) > 100 then
    raise exception 'Search term is too long';
  end if;

  return query
  select u.id, p.display_name, p.username, u.created_at
  from auth.users u
  join public.profiles p on p.id = u.id
  where (
    nullif(btrim(p_search), '') is null
    or coalesce(p.display_name, '') ilike '%' || btrim(p_search) || '%'
    or coalesce(p.username, '') ilike '%' || btrim(p_search) || '%'
  )
  and public.tikora_admin_has_permission(
    'accounts.profile.read',
    'resource',
    u.id
  )
  order by u.created_at desc
  limit 100;
end;
$$;

revoke all on function public.admin_list_account_profiles(text) from public, anon;
grant execute on function public.admin_list_account_profiles(text) to authenticated;

comment on function public.admin_list_account_profiles(text) is
  'Returns a minimised account directory only for users covered by the caller accounts.profile.read global or resource-scoped assignment. Excludes email, wallet, moderation and private account fields.';

commit;
