-- Phase 12: independent verification, Live Pro membership and transparent badge/achievement progression.
begin;

-- Verification is a trust decision and is never coupled to paid LIVE membership.
create table if not exists public.tikora_verification_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  verification_type text not null check (verification_type in ('identity','creator','celebrity','business','brand','organisation')),
  legal_name text,
  public_name text,
  evidence_url text,
  statement text not null check (char_length(trim(statement)) between 20 and 3000),
  status text not null default 'pending' check (status in ('pending','approved','rejected','appealed','withdrawn')),
  reviewer_id uuid references auth.users(id) on delete set null,
  review_note text,
  reviewed_at timestamptz,
  appeal_reason text,
  appealed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tikora_verification_applications_user_idx on public.tikora_verification_applications(user_id,created_at desc);
create index if not exists tikora_verification_applications_queue_idx on public.tikora_verification_applications(status,created_at);
alter table public.tikora_verification_applications enable row level security;
revoke all on public.tikora_verification_applications from public,anon,authenticated;
grant select on public.tikora_verification_applications to authenticated;
create policy tikora_verification_applications_owner_read on public.tikora_verification_applications for select to authenticated using(user_id=(select auth.uid()));

create table if not exists public.tikora_verification_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.tikora_verification_applications(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  object_path text not null unique,
  document_kind text not null check(document_kind in ('government_id','business_registration','brand_authority','organisation_authority','supporting_document')),
  mime_type text not null check(mime_type in ('image/jpeg','image/png','application/pdf')),
  byte_size integer not null check(byte_size between 1 and 10485760),
  created_at timestamptz not null default now()
);
alter table public.tikora_verification_documents enable row level security;
revoke all on public.tikora_verification_documents from public,anon,authenticated;
grant select on public.tikora_verification_documents to authenticated;
create policy tikora_verification_documents_owner_read on public.tikora_verification_documents for select to authenticated using(user_id=(select auth.uid()));
create policy tikora_verification_documents_admin_read on public.tikora_verification_documents for select to authenticated
 using(exists(select 1 from public.tikora_admins a where a.user_id=(select auth.uid())));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('tikora-verification-private','tikora-verification-private',false,10485760,array['image/jpeg','image/png','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=array['image/jpeg','image/png','application/pdf'];

drop policy if exists tikora_verification_docs_owner_upload on storage.objects;
create policy tikora_verification_docs_owner_upload on storage.objects for insert to authenticated
with check(bucket_id='tikora-verification-private' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists tikora_verification_docs_owner_read on storage.objects;
create policy tikora_verification_docs_owner_read on storage.objects for select to authenticated
using(bucket_id='tikora-verification-private' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists tikora_verification_docs_admin_read on storage.objects;
create policy tikora_verification_docs_admin_read on storage.objects for select to authenticated
using(bucket_id='tikora-verification-private' and exists(select 1 from public.tikora_admins a where a.user_id=(select auth.uid())));
drop policy if exists tikora_verification_docs_owner_delete on storage.objects;
create policy tikora_verification_docs_owner_delete on storage.objects for delete to authenticated
using(bucket_id='tikora-verification-private' and (storage.foldername(name))[1]=auth.uid()::text);

create or replace function public.submit_tikora_verification_application(
 p_type text,p_statement text,p_evidence_url text default null,p_legal_name text default null,p_public_name text default null
) returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Sign in to apply'; end if;
 if p_type not in ('identity','creator','celebrity','business','brand','organisation') then raise exception 'Invalid verification type'; end if;
 if char_length(trim(coalesce(p_statement,'')))<20 or char_length(p_statement)>3000 then raise exception 'Provide a statement between 20 and 3000 characters'; end if;
 if p_evidence_url is not null and (p_evidence_url !~ '^https://[^[:space:]]+$' or char_length(p_evidence_url)>1000) then raise exception 'Evidence URL must be a valid HTTPS link'; end if;
 if exists(select 1 from public.tikora_verification_applications where user_id=auth.uid() and status in ('pending','appealed')) then raise exception 'You already have an application awaiting review'; end if;
 insert into public.tikora_verification_applications(user_id,verification_type,statement,evidence_url,legal_name,public_name)
 values(auth.uid(),p_type,trim(p_statement),nullif(trim(p_evidence_url),''),nullif(trim(p_legal_name),''),nullif(trim(p_public_name),'')) returning id into v_id;
 return v_id;
end;
$$;
revoke all on function public.submit_tikora_verification_application(text,text,text,text,text) from public,anon;
grant execute on function public.submit_tikora_verification_application(text,text,text,text,text) to authenticated;

create or replace function public.register_tikora_verification_document(
 p_application_id uuid,p_object_path text,p_document_kind text,p_mime_type text,p_byte_size integer
) returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if not exists(select 1 from public.tikora_verification_applications where id=p_application_id and user_id=auth.uid() and status='pending') then raise exception 'Pending application not found'; end if;
 if p_object_path !~ ('^'||auth.uid()::text||'/[a-zA-Z0-9_-]+[.](pdf|jpg|jpeg|png)$') then raise exception 'Invalid private document path'; end if;
 if p_document_kind not in ('government_id','business_registration','brand_authority','organisation_authority','supporting_document') then raise exception 'Invalid document kind'; end if;
 if p_mime_type not in ('image/jpeg','image/png','application/pdf') or p_byte_size<1 or p_byte_size>10485760 then raise exception 'Unsupported document type or size'; end if;
 insert into public.tikora_verification_documents(application_id,user_id,object_path,document_kind,mime_type,byte_size)
 values(p_application_id,auth.uid(),p_object_path,p_document_kind,p_mime_type,p_byte_size) returning id into v_id;
 return v_id;
end;
$$;
revoke all on function public.register_tikora_verification_document(uuid,text,text,text,integer) from public,anon;
grant execute on function public.register_tikora_verification_document(uuid,text,text,text,integer) to authenticated;

create or replace function public.appeal_tikora_verification_decision(p_application_id uuid,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.tikora_verification_applications set status='appealed',appeal_reason=trim(p_reason),appealed_at=now(),updated_at=now()
 where id=p_application_id and user_id=auth.uid() and status='rejected' and char_length(trim(coalesce(p_reason,''))) between 20 and 2000;
 if not found then raise exception 'Rejected application or valid appeal reason not found'; end if;
 return true;
end;
$$;
revoke all on function public.appeal_tikora_verification_decision(uuid,text) from public,anon;
grant execute on function public.appeal_tikora_verification_decision(uuid,text) to authenticated;

create or replace function public.admin_list_tikora_verification_applications(p_status text default 'pending')
returns table(id uuid,user_id uuid,verification_type text,public_name text,statement text,evidence_url text,status text,created_at timestamptz,document_count bigint)
language plpgsql stable security definer set search_path='' set row_security=off as $$
begin
 perform public.require_tikora_admin();
 return query select a.id,a.user_id,a.verification_type,a.public_name,a.statement,a.evidence_url,a.status,a.created_at,
 (select count(*) from public.tikora_verification_documents d where d.application_id=a.id)
 from public.tikora_verification_applications a
 where p_status='all' or a.status=p_status order by a.created_at;
end;
$$;
revoke all on function public.admin_list_tikora_verification_applications(text) from public,anon;
grant execute on function public.admin_list_tikora_verification_applications(text) to authenticated;

create or replace function public.admin_review_tikora_verification_application(p_application_id uuid,p_approve boolean,p_note text default null)
returns boolean language plpgsql security definer set search_path='' set row_security=off as $$
declare v_user uuid; v_type text;
begin
 perform public.require_tikora_admin();
 select user_id,verification_type into v_user,v_type from public.tikora_verification_applications where id=p_application_id and status in ('pending','appealed') for update;
 if v_user is null then raise exception 'Application is not awaiting review'; end if;
 update public.tikora_verification_applications set status=case when p_approve then 'approved' else 'rejected' end,
 reviewer_id=auth.uid(),review_note=left(coalesce(p_note,''),2000),reviewed_at=now(),updated_at=now() where id=p_application_id;
 if p_approve then
  insert into public.verified_creator_accounts(user_id,verified_at) values(v_user,now()) on conflict(user_id) do update set verified_at=excluded.verified_at;
 else
  delete from public.verified_creator_accounts where user_id=v_user;
 end if;
 insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details)
 values(auth.uid(),'verification_application_'||case when p_approve then 'approved' else 'rejected' end,v_user,jsonb_build_object('application_id',p_application_id,'type',v_type,'note',left(coalesce(p_note,''),2000)));
 insert into public.user_notifications(user_id,title,body,notification_type,reference_id,created_at)
 values(v_user,'Verification application update',case when p_approve then 'Your Tikora verification application was approved.' else 'Your Tikora verification application was rejected. You may appeal the decision.' end,'verification',p_application_id::text,now());
 return true;
end $$;
revoke all on function public.admin_review_tikora_verification_application(uuid,boolean,text) from public,anon;
grant execute on function public.admin_review_tikora_verification_application(uuid,boolean,text) to authenticated;

-- LIVE PRO is a professional broadcaster membership, independent of verification.
create table if not exists public.tikora_live_pro_applications(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 level text not null check(level in ('starter','pro','studio','elite')),
 statement text not null check(char_length(trim(statement)) between 20 and 2000),
 status text not null default 'pending' check(status in ('pending','approved','rejected','appealed','withdrawn')),
 reviewer_id uuid references auth.users(id) on delete set null, review_note text, reviewed_at timestamptz,
 appeal_reason text, appealed_at timestamptz, created_at timestamptz not null default now()
);
create index if not exists tikora_live_pro_applications_queue_idx on public.tikora_live_pro_applications(status,created_at);
alter table public.tikora_live_pro_applications enable row level security;
revoke all on public.tikora_live_pro_applications from public,anon,authenticated;
grant select on public.tikora_live_pro_applications to authenticated;
create policy tikora_live_pro_application_owner_read on public.tikora_live_pro_applications for select to authenticated using(user_id=(select auth.uid()));

create table if not exists public.tikora_live_pro_memberships(
 user_id uuid primary key references public.profiles(id) on delete cascade,
 level text not null check(level in ('starter','pro','studio','elite')),
 status text not null default 'active' check(status in ('active','suspended','expired','revoked')),
 permissions jsonb not null default '{}'::jsonb,
 approved_by uuid references auth.users(id) on delete set null,
 starts_at timestamptz not null default now(), expires_at timestamptz,
 suspended_at timestamptz, suspension_reason text, updated_at timestamptz not null default now()
);
alter table public.tikora_live_pro_memberships enable row level security;
revoke all on public.tikora_live_pro_memberships from public,anon,authenticated;
grant select on public.tikora_live_pro_memberships to authenticated;
create policy tikora_live_pro_membership_owner_read on public.tikora_live_pro_memberships for select to authenticated using(user_id=(select auth.uid()));

create or replace function public.submit_tikora_live_pro_application(p_level text,p_statement text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_followers bigint;
begin
 if auth.uid() is null then raise exception 'Sign in to apply'; end if;
 if p_level not in ('starter','pro','studio','elite') then raise exception 'Invalid Live Pro level'; end if;
 if char_length(trim(coalesce(p_statement,'')))<20 or char_length(p_statement)>2000 then raise exception 'Provide a statement between 20 and 2000 characters'; end if;
 if exists(select 1 from public.tikora_live_pro_applications where user_id=auth.uid() and status in ('pending','appealed')) then raise exception 'An application is already awaiting review'; end if;
 select count(*) into v_followers from public.follows where followed_id=auth.uid();
 if p_level='pro' and v_followers<100 then raise exception 'Pro eligibility requires at least 100 followers'; end if;
 if p_level='studio' and v_followers<500 then raise exception 'Studio eligibility requires at least 500 followers'; end if;
 if p_level='elite' and v_followers<2000 then raise exception 'Elite eligibility requires at least 2,000 followers'; end if;
 insert into public.tikora_live_pro_applications(user_id,level,statement) values(auth.uid(),p_level,trim(p_statement)) returning id into v_id;
 return v_id;
end;
$$;
revoke all on function public.submit_tikora_live_pro_application(text,text) from public,anon;
grant execute on function public.submit_tikora_live_pro_application(text,text) to authenticated;

create or replace function public.appeal_tikora_live_pro_decision(p_application_id uuid,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.tikora_live_pro_applications set status='appealed',appeal_reason=trim(p_reason),appealed_at=now()
 where id=p_application_id and user_id=auth.uid() and status='rejected' and char_length(trim(coalesce(p_reason,''))) between 20 and 2000;
 if not found then raise exception 'Rejected application or valid appeal reason not found'; end if;
 return true;
end;
$$;
revoke all on function public.appeal_tikora_live_pro_decision(uuid,text) from public,anon;
grant execute on function public.appeal_tikora_live_pro_decision(uuid,text) to authenticated;

create or replace function public.admin_review_tikora_live_pro_application(p_application_id uuid,p_approve boolean,p_note text default null,p_expires_at timestamptz default null)
returns boolean language plpgsql security definer set search_path='' set row_security=off as $$
declare v_user uuid; v_level text;
begin
 perform public.require_tikora_admin();
 select user_id,level into v_user,v_level from public.tikora_live_pro_applications where id=p_application_id and status in ('pending','appealed') for update;
 if v_user is null then raise exception 'Application is not awaiting review'; end if;
 update public.tikora_live_pro_applications set status=case when p_approve then 'approved' else 'rejected' end,reviewer_id=auth.uid(),review_note=left(coalesce(p_note,''),2000),reviewed_at=now() where id=p_application_id;
 if p_approve then
  insert into public.tikora_live_pro_memberships(user_id,level,status,approved_by,starts_at,expires_at,permissions,updated_at)
  values(v_user,v_level,'active',auth.uid(),now(),p_expires_at,
   case v_level when 'starter' then '{"hd_video":true,"live_analytics":true}'::jsonb when 'pro' then '{"hd_video":true,"live_analytics":true,"scheduled_live":true}'::jsonb when 'studio' then '{"hd_video":true,"live_analytics":true,"scheduled_live":true,"recording":true}'::jsonb else '{"hd_video":true,"live_analytics":true,"scheduled_live":true,"recording":true,"advanced_controls":true}'::jsonb end,now())
  on conflict(user_id) do update set level=excluded.level,status='active',approved_by=auth.uid(),starts_at=now(),expires_at=excluded.expires_at,permissions=excluded.permissions,updated_at=now();
  insert into public.user_badges(user_id,badge_id,awarded_at) values(v_user,'live_pro',now()) on conflict(user_id,badge_id) do nothing;
 else
  delete from public.tikora_live_pro_memberships where user_id=v_user;
 end if;
 insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details)
 values(auth.uid(),'live_pro_application_'||case when p_approve then 'approved' else 'rejected' end,v_user,jsonb_build_object('application_id',p_application_id,'level',v_level,'note',left(coalesce(p_note,''),2000)));
 return true;
end;
$$;
revoke all on function public.admin_review_tikora_live_pro_application(uuid,boolean,text,timestamptz) from public,anon;
grant execute on function public.admin_review_tikora_live_pro_application(uuid,boolean,text,timestamptz) to authenticated;

create or replace function public.admin_set_tikora_live_pro_status(p_user_id uuid,p_status text,p_reason text default null,p_expires_at timestamptz default null)
returns boolean language plpgsql security definer set search_path='' set row_security=off as $$
begin
 perform public.require_tikora_admin();
 if p_status not in ('active','suspended','expired','revoked') then raise exception 'Invalid membership status'; end if;
 update public.tikora_live_pro_memberships set status=p_status,suspended_at=case when p_status='suspended' then now() else null end,suspension_reason=left(coalesce(p_reason,''),1000),expires_at=coalesce(p_expires_at,expires_at),updated_at=now() where user_id=p_user_id;
 if not found then raise exception 'LIVE PRO membership not found'; end if;
 if p_status<>'active' then delete from public.user_badges where user_id=p_user_id and badge_id='live_pro'; else insert into public.user_badges(user_id,badge_id,awarded_at) values(p_user_id,'live_pro',now()) on conflict(user_id,badge_id) do nothing; end if;
 insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details) values(auth.uid(),'live_pro_membership_'||p_status,p_user_id,jsonb_build_object('reason',left(coalesce(p_reason,''),1000)));
 return true;
end;
$$;
revoke all on function public.admin_set_tikora_live_pro_status(uuid,text,text,timestamptz) from public,anon;
grant execute on function public.admin_set_tikora_live_pro_status(uuid,text,text,timestamptz) to authenticated;

-- Nine named spender progression tiers remain separate from non-spending achievements.
create table if not exists public.tikora_gifter_badge_tiers(
 tier_order smallint primary key check(tier_order between 1 and 9),
 tier_key text unique not null,
 display_name text not null,
 minimum_gifter_level smallint not null unique check(minimum_gifter_level between 1 and 50),
 created_at timestamptz not null default now()
);
insert into public.tikora_gifter_badge_tiers(tier_order,tier_key,display_name,minimum_gifter_level) values
 (1,'bronze','Bronze',1),(2,'silver','Silver',5),(3,'gold','Gold',10),(4,'platinum','Platinum',15),(5,'diamond','Diamond',20),
 (6,'vip','VIP',25),(7,'elite','Elite',30),(8,'legendary','Legendary',40),(9,'royal','Royal',50)
on conflict(tier_key) do update set minimum_gifter_level=excluded.minimum_gifter_level,display_name=excluded.display_name;

create table if not exists public.tikora_community_achievement_catalog(
 achievement_key text primary key, title text not null, description text not null,
 metric_key text not null check(metric_key in ('posts_published','comments_created','days_active','lives_hosted','friends_made','fan_club_participation')),
 target_value bigint not null check(target_value>0), created_at timestamptz not null default now()
);
insert into public.tikora_community_achievement_catalog values
 ('first_post','First Voice','Publish your first post.','posts_published',1,now()),
 ('storyteller_25','Storyteller','Publish 25 posts.','posts_published',25,now()),
 ('conversation_50','Conversation Builder','Write 50 comments.','comments_created',50,now()),
 ('community_7','Here Every Week','Be active on 7 separate days.','days_active',7,now()),
 ('live_host_5','Community Broadcaster','Host 5 LIVE sessions.','lives_hosted',5,now()),
 ('friend_circle_10','Friend Circle','Build 10 accepted friend connections.','friends_made',10,now()),
 ('club_member_30','Club Regular','Participate in a Fan Club for 30 days.','fan_club_participation',30,now())
on conflict(achievement_key) do update set title=excluded.title,description=excluded.description,metric_key=excluded.metric_key,target_value=excluded.target_value;

create table if not exists public.tikora_user_community_achievements(
 user_id uuid not null references public.profiles(id) on delete cascade,
 achievement_key text not null references public.tikora_community_achievement_catalog(achievement_key) on delete cascade,
 progress_value bigint not null default 0 check(progress_value>=0),
 earned_at timestamptz,
 updated_at timestamptz not null default now(),
 primary key(user_id,achievement_key)
);
alter table public.tikora_user_community_achievements enable row level security;
revoke all on public.tikora_user_community_achievements from public,anon,authenticated;
grant select on public.tikora_user_community_achievements to authenticated;
create policy tikora_community_achievements_owner_read on public.tikora_user_community_achievements for select to authenticated using(user_id=(select auth.uid()));

create or replace function public.get_tikora_badge_progression()
returns table(tier_key text,display_name text,minimum_gifter_level smallint,current_gifter_level smallint,earned boolean,achievement_key text,achievement_title text,achievement_description text,achievement_progress bigint,achievement_target bigint,achievement_earned_at timestamptz)
language sql stable security definer set search_path='' as $$
 with current_level as (
  select coalesce(max(b.level),0)::smallint as lvl from public.user_gifter_level_badges b where b.user_id=auth.uid()
 ), tiers as (
  select t.*,c.lvl from public.tikora_gifter_badge_tiers t cross join current_level c
 ), achievements as (
  select c.achievement_key,c.title,c.description,c.target_value,
   coalesce(u.progress_value,0) progress_value,u.earned_at
  from public.tikora_community_achievement_catalog c
  left join public.tikora_user_community_achievements u on u.achievement_key=c.achievement_key and u.user_id=auth.uid()
 )
 select t.tier_key,t.display_name,t.minimum_gifter_level,t.lvl,(t.lvl>=t.minimum_gifter_level),
  a.achievement_key,a.title,a.description,a.progress_value,a.target_value,a.earned_at
 from tiers t cross join achievements a order by t.tier_order,a.achievement_key
$$;
revoke all on function public.get_tikora_badge_progression() from public,anon;
grant execute on function public.get_tikora_badge_progression() to authenticated;

create or replace function public.admin_set_tikora_community_achievement(p_user_id uuid,p_key text,p_progress bigint)
returns boolean language plpgsql security definer set search_path='' set row_security=off as $$
declare v_target bigint;
begin
 perform public.require_tikora_admin();
 select target_value into v_target from public.tikora_community_achievement_catalog where achievement_key=p_key;
 if v_target is null or p_progress<0 then raise exception 'Invalid achievement or progress'; end if;
 insert into public.tikora_user_community_achievements(user_id,achievement_key,progress_value,earned_at,updated_at)
 values(p_user_id,p_key,least(p_progress,v_target),case when p_progress>=v_target then now() else null end,now())
 on conflict(user_id,achievement_key) do update set progress_value=excluded.progress_value,earned_at=case when excluded.progress_value>=v_target then coalesce(tikora_user_community_achievements.earned_at,now()) else null end,updated_at=now();
 insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details) values(auth.uid(),'community_achievement_progress_updated',p_user_id,jsonb_build_object('achievement',p_key,'progress',p_progress));
 return true;
end;
$$;
revoke all on function public.admin_set_tikora_community_achievement(uuid,text,bigint) from public,anon;
grant execute on function public.admin_set_tikora_community_achievement(uuid,text,bigint) to authenticated;


create or replace function public.admin_list_tikora_live_pro_applications(p_status text default 'pending')
returns table(id uuid,user_id uuid,level text,status text,statement text,created_at timestamptz,review_note text)
language plpgsql stable security definer set search_path='' set row_security=off as $$
begin
 perform public.require_tikora_admin();
 return query select a.id,a.user_id,a.level,a.status,a.statement,a.created_at,a.review_note
 from public.tikora_live_pro_applications a where p_status='all' or a.status=p_status order by a.created_at;
end $$;
revoke all on function public.admin_list_tikora_live_pro_applications(text) from public,anon;
grant execute on function public.admin_list_tikora_live_pro_applications(text) to authenticated;


-- Recalculate non-spending achievements from durable platform activity.
create or replace function public.refresh_tikora_community_achievements()
returns integer language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_posts bigint; v_comments bigint; v_days bigint; v_lives bigint; v_friends bigint; v_club_days bigint; v_changed integer:=0; r record;
begin
 if v_user is null then raise exception 'Sign in required'; end if;
 select count(*) into v_posts from public.posts where author_id=v_user and status='published';
 select count(*) into v_comments from public.comments where author_id=v_user;
 select count(*) into v_days from (
   select created_at::date d from public.posts where author_id=v_user and status='published'
   union select created_at::date from public.comments where author_id=v_user
   union select created_at::date from public.live_rooms where host_id=v_user
 ) activity_days;
 select count(*) into v_lives from public.live_rooms where host_id=v_user and status='ended';
 select count(*) into v_friends from public.friend_requests where status='accepted' and (sender_id=v_user or recipient_id=v_user);
 select coalesce(max(greatest(0,current_date-joined_at::date)),0) into v_club_days from public.fan_club_memberships where user_id=v_user;
 for r in select achievement_key,target_value,metric_key from public.tikora_community_achievement_catalog loop
  insert into public.tikora_user_community_achievements(user_id,achievement_key,progress_value,earned_at,updated_at)
  values(v_user,r.achievement_key,least(r.target_value,case r.metric_key
    when 'posts_published' then v_posts when 'comments_created' then v_comments when 'days_active' then v_days
    when 'lives_hosted' then v_lives when 'friends_made' then v_friends when 'fan_club_participation' then v_club_days else 0 end),
    case when (case r.metric_key when 'posts_published' then v_posts when 'comments_created' then v_comments when 'days_active' then v_days when 'lives_hosted' then v_lives when 'friends_made' then v_friends when 'fan_club_participation' then v_club_days else 0 end)>=r.target_value then now() else null end,now())
  on conflict(user_id,achievement_key) do update set
   progress_value=excluded.progress_value,
   earned_at=case when excluded.progress_value>=r.target_value then coalesce(tikora_user_community_achievements.earned_at,now()) else null end,
   updated_at=now();
  v_changed:=v_changed+1;
 end loop;
 return v_changed;
end $$;
revoke all on function public.refresh_tikora_community_achievements() from public,anon;
grant execute on function public.refresh_tikora_community_achievements() to authenticated;


create or replace function public.admin_list_tikora_live_pro_memberships()
returns table(user_id uuid,username text,display_name text,level text,status text,expires_at timestamptz,suspension_reason text)
language plpgsql stable security definer set search_path='' set row_security=off as $$
begin
 perform public.require_tikora_admin();
 return query select m.user_id,p.username,p.display_name,m.level,m.status,m.expires_at,m.suspension_reason
 from public.tikora_live_pro_memberships m join public.profiles p on p.id=m.user_id
 order by m.updated_at desc;
end $$;
revoke all on function public.admin_list_tikora_live_pro_memberships() from public,anon;
grant execute on function public.admin_list_tikora_live_pro_memberships() to authenticated;

commit;
