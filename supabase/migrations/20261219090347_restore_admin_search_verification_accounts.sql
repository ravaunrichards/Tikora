begin;

-- Paginated administrator directory. An empty search returns every account in
-- stable pages, while a non-empty search matches email, display name or handle.
create or replace function public.admin_search_verification_accounts(
  p_search text default '',
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  user_id uuid,
  email text,
  display_name text,
  username text,
  verified_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_search text := trim(coalesce(p_search, ''));
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
begin
  perform public.require_tikora_admin();
  return query
  select u.id, u.email::text, p.display_name, p.username, v.verified_at
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.verified_creator_accounts v on v.user_id = u.id
  where v_search = ''
    or u.email ilike '%' || v_search || '%'
    or coalesce(p.display_name, '') ilike '%' || v_search || '%'
    or coalesce(p.username, '') ilike '%' || v_search || '%'
  order by (v.verified_at is not null) desc, u.created_at desc, u.id
  limit v_limit offset v_offset;
end;
$$;
revoke all on function public.admin_search_verification_accounts(text, integer, integer) from public, anon;
grant execute on function public.admin_search_verification_accounts(text, integer, integer) to authenticated;

commit;
