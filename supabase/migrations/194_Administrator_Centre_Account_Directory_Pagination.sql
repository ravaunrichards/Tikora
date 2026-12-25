begin;
create or replace function public.admin_portal_list_accounts(p_search text default null,p_limit integer default 100,p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' set row_security=off
as $$
declare v_total bigint; v_rows jsonb;
begin
 if not exists(select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
 if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset<0 then raise exception 'Invalid account page request'; end if;
 select count(*) into v_total
 from auth.users u left join public.profiles p on p.id=u.id
 where nullif(trim(coalesce(p_search,'')),'') is null
   or coalesce(u.email,'') ilike '%'||trim(p_search)||'%'
   or coalesce(p.display_name,'') ilike '%'||trim(p_search)||'%'
   or coalesce(p.username,'') ilike '%'||trim(p_search)||'%';
 select coalesce(jsonb_agg(jsonb_build_object(
   'user_id',q.id,'email',q.email,'display_name',q.display_name,'username',q.username,
   'created_at',q.created_at,'account_status',q.account_status,'admin_role',q.admin_role,
   'wallet_coins',q.wallet_coins,'is_verified',q.is_verified,'has_live_pro',q.has_live_pro
 ) order by q.created_at desc),'[]'::jsonb) into v_rows
 from (
  select u.id,u.email::text as email,p.display_name,p.username,u.created_at,
   coalesce(l.status,'active') as account_status,a.role as admin_role,coalesce(w.coins,0)::bigint as wallet_coins,
   (exists(select 1 from public.verified_creator_accounts v where v.user_id=u.id)
    or exists(select 1 from public.account_verification_badges b where b.user_id=u.id and (b.expires_at is null or b.expires_at>now()))) as is_verified,
   exists(select 1 from public.user_badges ub where ub.user_id=u.id and ub.badge_id='live_pro') as has_live_pro
  from auth.users u
  left join public.profiles p on p.id=u.id
  left join public.account_lifecycle l on l.user_id=u.id
  left join public.tikora_admins a on a.user_id=u.id
  left join public.wallets w on w.user_id=u.id
  where nullif(trim(coalesce(p_search,'')),'') is null
    or coalesce(u.email,'') ilike '%'||trim(p_search)||'%'
    or coalesce(p.display_name,'') ilike '%'||trim(p_search)||'%'
    or coalesce(p.username,'') ilike '%'||trim(p_search)||'%'
  order by u.created_at desc limit p_limit offset p_offset
 ) q;
 return jsonb_build_object('total',v_total,'limit',p_limit,'offset',p_offset,'rows',v_rows,'updated_at',now());
end $$;
revoke all on function public.admin_portal_list_accounts(text,integer,integer) from public,anon;
grant execute on function public.admin_portal_list_accounts(text,integer,integer) to authenticated;
commit;