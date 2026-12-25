begin;

-- Retain the immutable owner gate while satisfying the shared Admin Centre security contract.
-- Active organization members may resolve their limited portal context; every owner-only operation
-- still applies its own explicit owner check after this standard authentication/admin guard.
create or replace function public.admin_portal_access_context()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user uuid := auth.uid();
  v_result jsonb;
begin
  if not exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if not (
    exists (select 1 from public.tikora_admins a where a.user_id = auth.uid() and a.role = 'super_admin')
    or exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id = auth.uid() and m.is_active)
  ) then
    raise exception 'Administrator or approved organization membership required' using errcode = '42501';
  end if;

  if public.tikora_admin_portal_is_owner() then
    return jsonb_build_object(
      'user_id',v_user,
      'is_owner',true,
      'organizations','[]'::jsonb,
      'permissions',coalesce((
        select jsonb_agg(permission_key order by permission_key)
        from public.tikora_admin_permission_catalog
      ),'[]'::jsonb)
    );
  end if;

  select jsonb_build_object(
    'user_id',v_user,
    'is_owner',false,
    'organizations',coalesce(jsonb_agg(jsonb_build_object(
      'organization_id',o.id,
      'organization_name',o.name,
      'permissions',to_jsonb(m.permissions)
    ) order by o.name),'[]'::jsonb),
    'permissions',coalesce((
      select jsonb_agg(distinct p order by p)
      from public.tikora_admin_portal_memberships m2,
           lateral unnest(m2.permissions) p
      where m2.user_id = v_user and m2.is_active
    ),'[]'::jsonb)
  )
  into v_result
  from public.tikora_admin_portal_memberships m
  join public.tikora_admin_portal_organizations o on o.id = m.organization_id
  where m.user_id = v_user and m.is_active;

  return coalesce(v_result,jsonb_build_object(
    'user_id',v_user,'is_owner',false,'organizations','[]'::jsonb,'permissions','[]'::jsonb
  ));
end;
$$;

create or replace function public.admin_portal_create_organization(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_id uuid;
  v_name text := trim(coalesce(p_name,''));
begin
  if not exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
  if not public.tikora_admin_portal_is_owner() or not exists (select 1 from public.tikora_admins a where a.user_id = auth.uid() and a.role = 'super_admin') then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 100 then
    raise exception 'Organization name must be between 2 and 100 characters';
  end if;
  insert into public.tikora_admin_portal_organizations(name,created_by)
  values (v_name,auth.uid()) returning id into v_id;
  insert into public.tikora_admin_portal_audit(organization_id,actor_user_id,action,details)
  values (v_id,auth.uid(),'organization.created',jsonb_build_object('name',v_name));
  return v_id;
end;
$$;

create or replace function public.admin_portal_list_organizations()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if not exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
  if not public.tikora_admin_portal_is_owner() or not exists (select 1 from public.tikora_admins a where a.user_id = auth.uid() and a.role = 'super_admin') then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',o.id,'name',o.name,'created_at',o.created_at,
      'member_count',(select count(*) from public.tikora_admin_portal_memberships m where m.organization_id=o.id and m.is_active)
    ) order by o.created_at desc)
    from public.tikora_admin_portal_organizations o
  ),'[]'::jsonb);
end;
$$;

create or replace function public.admin_portal_list_members(p_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if not exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
  if not public.tikora_admin_portal_is_owner() or not exists (select 1 from public.tikora_admins a where a.user_id = auth.uid() and a.role = 'super_admin') then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_id',m.user_id,'email',u.email,'permissions',to_jsonb(m.permissions),
      'is_active',m.is_active,'created_at',m.created_at,'updated_at',m.updated_at
    ) order by u.email)
    from public.tikora_admin_portal_memberships m
    join auth.users u on u.id=m.user_id
    where m.organization_id=p_organization_id
  ),'[]'::jsonb);
end;
$$;

create or replace function public.admin_portal_set_member(
  p_organization_id uuid,
  p_email text,
  p_permissions text[],
  p_is_active boolean default true
)
returns void
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid;
  v_permissions text[] := coalesce(p_permissions,'{}'::text[]);
  v_action text;
begin
  if not exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
  if not public.tikora_admin_portal_is_owner() or not exists (select 1 from public.tikora_admins a where a.user_id = auth.uid() and a.role = 'super_admin') then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;
  if not exists(select 1 from public.tikora_admin_portal_organizations o where o.id=p_organization_id) then
    raise exception 'Organization not found';
  end if;
  if lower(trim(coalesce(p_email,''))) = 'ravaunrichards565@gmail.com' then
    raise exception 'The immutable owner cannot be assigned as an organization member';
  end if;
  if cardinality(v_permissions) <> cardinality(array(select distinct unnest(v_permissions))) then
    raise exception 'Duplicate permissions are not allowed';
  end if;
  if not (v_permissions <@ array[
    'admin.access.read','accounts.profile.read','moderation.case.read','moderation.case.decide',
    'reports.case.read','reports.case.update','live.room.read','live.room.moderate',
    'verification.case.read','verification.case.review','creator.profile.read',
    'wallet.transaction.read','payments.transaction.read','refund.case.propose','payout.case.read',
    'security.case.read','security.case.update','infrastructure.health.read','platform.config.read','audit.event.read'
  ]::text[]) then
    raise exception 'One or more permissions are not in the approved permission catalogue';
  end if;
  select u.id into v_user_id from auth.users u
  where lower(u.email)=lower(trim(p_email)) limit 1;
  if v_user_id is null then
    raise exception 'No existing TIKORA account matches that email. The person must sign in once before access is granted.';
  end if;
  if v_user_id = '607d1647-5198-4bd9-ad88-d4d7be021dd6'::uuid then
    raise exception 'The immutable owner cannot be assigned as an organization member';
  end if;
  select case when exists (
    select 1 from public.tikora_admin_portal_memberships m
    where m.organization_id=p_organization_id and m.user_id=v_user_id
  ) then 'member.updated' else 'member.granted' end into v_action;

  insert into public.tikora_admin_portal_memberships(
    organization_id,user_id,permissions,is_active,invited_by
  ) values (
    p_organization_id,v_user_id,v_permissions,coalesce(p_is_active,true),auth.uid()
  )
  on conflict (organization_id,user_id) do update
  set permissions=excluded.permissions,
      is_active=excluded.is_active,
      updated_at=now();

  insert into public.tikora_admin_portal_audit(
    organization_id,actor_user_id,target_user_id,action,details
  ) values (
    p_organization_id,auth.uid(),v_user_id,
    case when p_is_active then v_action else 'member.revoked' end,
    jsonb_build_object('email',lower(trim(p_email)),'permissions',to_jsonb(v_permissions),'is_active',coalesce(p_is_active,true))
  );
end;
$$;

create or replace function public.admin_portal_console_snapshot()
returns jsonb language plpgsql stable security definer set search_path='' set row_security=off as $$
declare v jsonb;
begin
  if not exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
 if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
 select jsonb_build_object(
  'accounts',(select count(*) from auth.users),
  'active_accounts',(select count(*) from auth.users u left join public.account_lifecycle l on l.user_id=u.id where coalesce(l.status,'active')='active'),
  'banned_accounts',(select count(*) from public.account_lifecycle where status='banned'),
  'live_now',(select count(*) from public.live_rooms where status='live' and ended_at is null),
  'posts',(select count(*) from public.posts),
  'open_reports',(select count(*) from public.tikora_user_reports where status in ('open','reviewing')),
  'pending_verifications',(select count(*) from public.account_verification_applications where status in ('pending','needs_information')),
  'active_verified',(select count(*) from public.account_verification_badges where expires_at is null or expires_at>now()),
  'active_live_pro',(select count(*) from public.live_pro_memberships where status='active' and (ends_at is null or ends_at>now())),
  'pending_appeals',(select (select count(*) from public.account_verification_appeals where status='pending')+(select count(*) from public.live_pro_appeals where status='pending')),
  'gifters',(select count(*) from public.gifter_progress),
  'gifts',(select count(*) from public.gifts),
  'pending_role_approvals',(select count(*) from public.tikora_admin_role_assignment_requests where status='pending'),
  'merchant_count',(select count(*) from public.payment_provider_activation),
  'daily',coalesce((select jsonb_agg(jsonb_build_object('day',d::date,'signups',(select count(*) from auth.users u where u.created_at>=d and u.created_at<d+interval '1 day'),'gifts',(select count(*) from public.gift_events ge where ge.created_at>=d and ge.created_at<d+interval '1 day'),'lives',(select count(*) from public.live_rooms lr where lr.created_at>=d and lr.created_at<d+interval '1 day')) order by d) from generate_series(date_trunc('day',now())-interval '6 days',date_trunc('day',now()),interval '1 day') d),'[]'::jsonb),
  'updated_at',now()
 ) into v;
 return v;
end $$;

create or replace function public.admin_portal_list_appeals()
returns jsonb language plpgsql stable security definer set search_path='' set row_security=off as $$
declare v jsonb;
begin
  if not exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
 if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
 select coalesce(jsonb_agg(x order by x->>'created_at' desc),'[]'::jsonb) into v from (
  select jsonb_build_object('id',a.id,'kind','verification','user_id',a.user_id,'username',p.username,'display_name',p.display_name,'reason',a.reason,'status',a.status,'reviewer_note',a.reviewer_note,'created_at',a.created_at,'application_id',a.application_id) x from public.account_verification_appeals a left join public.profiles p on p.id=a.user_id
  union all
  select jsonb_build_object('id',a.id,'kind','live_pro','user_id',a.user_id,'username',p.username,'display_name',p.display_name,'reason',a.reason,'status',a.status,'reviewer_note',a.reviewer_note,'created_at',a.created_at,'membership_id',a.membership_id) x from public.live_pro_appeals a left join public.profiles p on p.id=a.user_id
 ) q;
 return v;
end $$;

create or replace function public.admin_portal_list_merchants()
returns jsonb language plpgsql stable security definer set search_path='' set row_security=off as $$
begin
  if not exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
 if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
 return jsonb_build_object('settings',(select to_jsonb(s)-'updated_by' from public.payment_merchant_settings s where id=true),'providers',coalesce((select jsonb_agg(jsonb_build_object('provider_id',provider_id,'enabled',enabled,'activation_status',activation_status,'credentials_configured',credentials_configured,'last_test_status',last_test_status,'last_test_at',last_test_at,'verified_at',verified_at,'updated_at',updated_at) order by provider_id) from public.payment_provider_activation),'[]'::jsonb));
end $$;

create or replace function public.admin_portal_set_merchant_preferences(p_primary text,p_backup text,p_behavior text)
returns boolean language plpgsql security definer set search_path='' set row_security=off as $$
begin
  if not exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
 if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
 if p_primary not in ('paypal','wipay') or p_backup not in ('paypal','wipay','none') or p_behavior not in ('customer','default_with_alternatives') then raise exception 'Invalid merchant preference'; end if;
 if p_backup=p_primary then raise exception 'Primary and backup merchants must be different'; end if;
 if not exists(select 1 from public.payment_provider_activation where provider_id=p_primary and enabled and activation_status='verified' and credentials_configured and last_test_status='passed') then raise exception 'Primary merchant must be enabled, credentialed, verified and successfully tested'; end if;
 if p_backup<>'none' and not exists(select 1 from public.payment_provider_activation where provider_id=p_backup and enabled and activation_status='verified' and credentials_configured and last_test_status='passed') then raise exception 'Backup merchant must be enabled, credentialed, verified and successfully tested'; end if;
 update public.payment_merchant_settings set primary_merchant=p_primary,backup_merchant=p_backup,checkout_behavior=p_behavior,updated_at=now(),updated_by=auth.uid() where id=true;
 return true;
end $$;

create or replace function public.admin_portal_save_gift_draft(p_id uuid,p_gift_id text,p_name text,p_emoji text,p_coin_cost integer,p_tier text,p_category text,p_display_order integer,p_animation_key text,p_sound_key text,p_combo_window_seconds integer,p_image_url text,p_asset_2d_url text,p_asset_3d_url text,p_preview_url text,p_animation_config jsonb)
returns uuid language plpgsql security definer set search_path='' set row_security=off as $$
declare v_id uuid; v_name text:=trim(coalesce(p_name,'')); v_config jsonb:=coalesce(p_animation_config,'{}'::jsonb);
begin
  if not exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
 if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
 if char_length(v_name) not between 2 and 80 or p_coin_cost not between 1 and 100000000 then raise exception 'Gift name or coin price is invalid'; end if;
 if p_combo_window_seconds not between 0 and 60 or jsonb_typeof(v_config)<>'object' or octet_length(v_config::text)>20000 then raise exception 'Gift animation settings are invalid'; end if;
 if p_gift_id is not null and p_gift_id !~ '^[a-z0-9][a-z0-9_-]{1,79}$' then raise exception 'Gift ID must use lowercase letters, numbers, hyphens or underscores'; end if;
 if exists(select 1 from unnest(array[p_image_url,p_asset_2d_url,p_asset_3d_url,p_preview_url]) u where u is not null and (u !~ '^https://[^[:space:]]+$' or char_length(u)>1000)) then raise exception 'Gift media URLs must be valid HTTPS links'; end if;
 if p_id is null then
  insert into public.tikora_admin_gift_drafts(gift_id,name,emoji,coin_cost,tier,category,display_order,animation_key,sound_key,combo_window_seconds,image_url,asset_2d_url,asset_3d_url,preview_url,animation_config,created_by,updated_by)
  values(nullif(trim(p_gift_id),''),v_name,coalesce(nullif(p_emoji,''),'🎁'),p_coin_cost,coalesce(nullif(p_tier,''),'standard'),coalesce(nullif(p_category,''),'general'),coalesce(p_display_order,0),nullif(p_animation_key,''),nullif(p_sound_key,''),p_combo_window_seconds,p_image_url,p_asset_2d_url,p_asset_3d_url,p_preview_url,v_config,auth.uid(),auth.uid()) returning id into v_id;
 else
  update public.tikora_admin_gift_drafts set gift_id=nullif(trim(p_gift_id),''),name=v_name,emoji=coalesce(nullif(p_emoji,''),'🎁'),coin_cost=p_coin_cost,tier=coalesce(nullif(p_tier,''),'standard'),category=coalesce(nullif(p_category,''),'general'),display_order=coalesce(p_display_order,0),animation_key=nullif(p_animation_key,''),sound_key=nullif(p_sound_key,''),combo_window_seconds=p_combo_window_seconds,image_url=p_image_url,asset_2d_url=p_asset_2d_url,asset_3d_url=p_asset_3d_url,preview_url=p_preview_url,animation_config=v_config,updated_by=auth.uid(),updated_at=now() where id=p_id and status='draft' returning id into v_id;
  if v_id is null then raise exception 'Draft not found or already published'; end if;
 end if;
 insert into public.tikora_admin_audit_log(actor_user_id,action,target_record_id,details) values(auth.uid(),'gift_draft_saved',null,jsonb_build_object('draft_id',v_id,'name',v_name,'coin_cost',p_coin_cost));
 return v_id;
end $$;

create or replace function public.admin_portal_list_gift_drafts()
returns jsonb language plpgsql stable security definer set search_path='' set row_security=off as $$
begin
  if not exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
 if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(to_jsonb(d) order by d.updated_at desc) from public.tikora_admin_gift_drafts d),'[]'::jsonb);
end $$;

create or replace function public.admin_portal_publish_gift_draft(p_id uuid)
returns text language plpgsql security definer set search_path='' set row_security=off as $$
declare d public.tikora_admin_gift_drafts%rowtype; v_gift_id text;
begin
  if not exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
 if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
 select * into d from public.tikora_admin_gift_drafts where id=p_id and status='draft' for update;
 if not found then raise exception 'Gift draft not found'; end if;
 v_gift_id:=coalesce(d.gift_id,'gift-'||replace(d.id::text,'-',''));
 insert into public.gifts(id,name,emoji,coin_cost,tier,active,category,display_order,animation_key,sound_key,combo_window_seconds,image_url) values(v_gift_id,d.name,d.emoji,d.coin_cost,d.tier,true,d.category,d.display_order,d.animation_key,d.sound_key,d.combo_window_seconds,coalesce(d.image_url,d.preview_url))
 on conflict(id) do update set name=excluded.name,emoji=excluded.emoji,coin_cost=excluded.coin_cost,tier=excluded.tier,active=true,category=excluded.category,display_order=excluded.display_order,animation_key=excluded.animation_key,sound_key=excluded.sound_key,combo_window_seconds=excluded.combo_window_seconds,image_url=excluded.image_url;
 if d.asset_2d_url is not null then insert into public.gift_assets(gift_id,asset_type,asset_url,preview_url,animation_config,status,created_by,updated_by) values(v_gift_id,'2d',d.asset_2d_url,d.preview_url,d.animation_config,'published',auth.uid(),auth.uid()); end if;
 if d.asset_3d_url is not null then insert into public.gift_assets(gift_id,asset_type,asset_url,preview_url,animation_config,status,created_by,updated_by) values(v_gift_id,'3d',d.asset_3d_url,d.preview_url,d.animation_config,'published',auth.uid(),auth.uid()); end if;
 update public.tikora_admin_gift_drafts set gift_id=v_gift_id,status='published',updated_by=auth.uid(),updated_at=now() where id=p_id;
 insert into public.tikora_admin_audit_log(actor_user_id,action,target_record_id,details) values(auth.uid(),'gift_published',null,jsonb_build_object('draft_id',p_id,'gift_id',v_gift_id));
 return v_gift_id;
end $$;

create or replace function public.admin_portal_delete_gift_draft(p_id uuid)
returns boolean language plpgsql security definer set search_path='' set row_security=off as $$
begin
  if not exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
 if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
 delete from public.tikora_admin_gift_drafts where id=p_id and status='draft';
 if not found then raise exception 'Draft not found or already published'; end if;
 return true;
end $$;

revoke all on function public.admin_portal_access_context() from public,anon;
revoke all on function public.admin_portal_create_organization(text) from public,anon;
revoke all on function public.admin_portal_list_organizations() from public,anon;
revoke all on function public.admin_portal_list_members(uuid) from public,anon;
revoke all on function public.admin_portal_set_member(uuid,text,text[],boolean) from public,anon;
grant execute on function public.admin_portal_access_context() to authenticated;
grant execute on function public.admin_portal_create_organization(text) to authenticated;
grant execute on function public.admin_portal_list_organizations() to authenticated;
grant execute on function public.admin_portal_list_members(uuid) to authenticated;
grant execute on function public.admin_portal_set_member(uuid,text,text[],boolean) to authenticated;
revoke all on function public.admin_portal_console_snapshot() from public,anon;
revoke all on function public.admin_portal_list_appeals() from public,anon;
revoke all on function public.admin_portal_list_merchants() from public,anon;
revoke all on function public.admin_portal_set_merchant_preferences(text,text,text) from public,anon;
revoke all on function public.admin_portal_save_gift_draft(uuid,text,text,text,integer,text,text,integer,text,text,integer,text,text,text,text,jsonb) from public,anon;
revoke all on function public.admin_portal_list_gift_drafts() from public,anon;
revoke all on function public.admin_portal_publish_gift_draft(uuid) from public,anon;
revoke all on function public.admin_portal_delete_gift_draft(uuid) from public,anon;
grant execute on function public.admin_portal_console_snapshot() to authenticated;
grant execute on function public.admin_portal_list_appeals() to authenticated;
grant execute on function public.admin_portal_list_merchants() to authenticated;
grant execute on function public.admin_portal_set_merchant_preferences(text,text,text) to authenticated;
grant execute on function public.admin_portal_save_gift_draft(uuid,text,text,text,integer,text,text,integer,text,text,integer,text,text,text,text,jsonb) to authenticated;
grant execute on function public.admin_portal_list_gift_drafts() to authenticated;
grant execute on function public.admin_portal_publish_gift_draft(uuid) to authenticated;
grant execute on function public.admin_portal_delete_gift_draft(uuid) to authenticated;

commit;
