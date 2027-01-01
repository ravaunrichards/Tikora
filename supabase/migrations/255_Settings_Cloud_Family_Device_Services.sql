-- Tikora migration 255: Settings cloud, family and device services
-- Native Supabase version: 20270101081200
-- Additive user-owned settings services. No existing user data is rewritten.

create table public.tikora_family_groups (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index tikora_family_groups_one_active_owner
  on public.tikora_family_groups(owner_user_id) where status = 'active';

create table public.tikora_family_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.tikora_family_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner', 'guardian', 'child', 'member')),
  invited_by uuid references public.profiles(id) on delete set null,
  daily_screen_time_limit_minutes integer check (
    daily_screen_time_limit_minutes is null or daily_screen_time_limit_minutes between 1 and 1440
  ),
  quiet_hours_start time,
  quiet_hours_end time,
  supervision_enabled boolean not null default false,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  created_at timestamptz not null default now(),
  unique (group_id, user_id),
  check ((quiet_hours_start is null) = (quiet_hours_end is null)),
  check (role <> 'owner' or supervision_enabled = false)
);

create unique index tikora_family_members_one_active_group_per_user
  on public.tikora_family_members(user_id) where left_at is null;

create table public.tikora_family_invitations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.tikora_family_groups(id) on delete cascade,
  invitee_user_id uuid not null references public.profiles(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('guardian', 'child', 'member')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'revoked', 'expired')),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  check (invitee_user_id <> invited_by)
);

create unique index tikora_family_invitations_one_pending
  on public.tikora_family_invitations(group_id, invitee_user_id) where status = 'pending';

create table public.tikora_registered_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_key_hash text not null check (device_key_hash ~ '^[a-f0-9]{64}$'),
  device_name text not null check (char_length(btrim(device_name)) between 1 and 80),
  platform text not null check (platform in ('web', 'android', 'ios')),
  device_type text not null default 'phone' check (device_type in ('phone', 'tablet', 'desktop', 'other')),
  app_version text,
  last_active_at timestamptz not null default now(),
  location_sharing_enabled boolean not null default false,
  last_location_lat double precision,
  last_location_lng double precision,
  last_location_accuracy_m double precision,
  location_updated_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, device_key_hash),
  check (
    (last_location_lat is null and last_location_lng is null) or
    (last_location_lat between -90 and 90 and last_location_lng between -180 and 180)
  ),
  check (location_sharing_enabled or (last_location_lat is null and last_location_lng is null))
);

create table public.tikora_cloud_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null unique,
  original_name text not null check (char_length(original_name) between 1 and 255),
  content_type text not null default 'application/octet-stream',
  size_bytes bigint not null check (size_bytes between 1 and 104857600),
  checksum_sha256 text not null check (checksum_sha256 ~ '^[a-f0-9]{64}$'),
  encryption_scheme text not null default 'TIKORA-AES-256-GCM-PBKDF2-SHA256',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (storage_path like user_id::text || '/%')
);

create index tikora_cloud_files_owner_created_idx
  on public.tikora_cloud_files(user_id, created_at desc);

create or replace function private.is_tikora_family_owner(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $function$
  select auth.uid() is not null and exists (
    select 1 from public.tikora_family_groups g
    where g.id = p_group_id and g.owner_user_id = auth.uid()
  );
$function$;

create or replace function private.is_tikora_family_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $function$
  select auth.uid() is not null and (
    private.is_tikora_family_owner(p_group_id) or exists (
      select 1 from public.tikora_family_members m
      where m.group_id = p_group_id
        and m.user_id = auth.uid()
        and m.left_at is null
    )
  );
$function$;

revoke all on function private.is_tikora_family_owner(uuid) from public, anon;
revoke all on function private.is_tikora_family_member(uuid) from public, anon;
grant execute on function private.is_tikora_family_owner(uuid) to authenticated;
grant execute on function private.is_tikora_family_member(uuid) to authenticated;

alter table public.tikora_family_groups enable row level security;
alter table public.tikora_family_members enable row level security;
alter table public.tikora_family_invitations enable row level security;
alter table public.tikora_registered_devices enable row level security;
alter table public.tikora_cloud_files enable row level security;

revoke all on public.tikora_family_groups, public.tikora_family_members,
  public.tikora_family_invitations, public.tikora_registered_devices,
  public.tikora_cloud_files from anon, authenticated;

grant select, insert, update, delete on public.tikora_family_groups to authenticated;
grant select, insert, update, delete on public.tikora_family_members to authenticated;
grant select, insert on public.tikora_family_invitations to authenticated;
grant update (status, accepted_at) on public.tikora_family_invitations to authenticated;
grant select, insert, update, delete on public.tikora_registered_devices to authenticated;
grant select, insert, update, delete on public.tikora_cloud_files to authenticated;

create policy tikora_family_groups_read_member
  on public.tikora_family_groups for select to authenticated
  using (private.is_tikora_family_member(id));
create policy tikora_family_groups_insert_owner
  on public.tikora_family_groups for insert to authenticated
  with check (owner_user_id = (select auth.uid()));
create policy tikora_family_groups_update_owner
  on public.tikora_family_groups for update to authenticated
  using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));
create policy tikora_family_groups_delete_owner
  on public.tikora_family_groups for delete to authenticated
  using (owner_user_id = (select auth.uid()));

create policy tikora_family_members_read_self_or_owner
  on public.tikora_family_members for select to authenticated
  using (user_id = (select auth.uid()) or private.is_tikora_family_owner(group_id));
create policy tikora_family_members_insert_owner_or_invitee
  on public.tikora_family_members for insert to authenticated
  with check (
    (role = 'owner' and user_id = (select auth.uid()) and private.is_tikora_family_owner(group_id))
    or (
      user_id = (select auth.uid())
      and exists (
        select 1 from public.tikora_family_invitations i
        where i.group_id = tikora_family_members.group_id
          and i.invitee_user_id = (select auth.uid())
          and i.role = tikora_family_members.role
          and i.status = 'pending'
          and i.expires_at > now()
      )
    )
  );
create policy tikora_family_members_update_owner
  on public.tikora_family_members for update to authenticated
  using (private.is_tikora_family_owner(group_id))
  with check (private.is_tikora_family_owner(group_id));
create policy tikora_family_members_delete_owner_or_self
  on public.tikora_family_members for delete to authenticated
  using (private.is_tikora_family_owner(group_id) or (user_id = (select auth.uid()) and role <> 'owner'));

create policy tikora_family_invitations_read_participants
  on public.tikora_family_invitations for select to authenticated
  using (invitee_user_id = (select auth.uid()) or private.is_tikora_family_owner(group_id));
create policy tikora_family_invitations_insert_owner
  on public.tikora_family_invitations for insert to authenticated
  with check (
    invited_by = (select auth.uid())
    and private.is_tikora_family_owner(group_id)
    and expires_at > now()
  );
create policy tikora_family_invitations_update_participants
  on public.tikora_family_invitations for update to authenticated
  using (invitee_user_id = (select auth.uid()) or private.is_tikora_family_owner(group_id))
  with check (
    (invitee_user_id = (select auth.uid()) and status in ('accepted', 'declined'))
    or (private.is_tikora_family_owner(group_id) and status in ('pending', 'revoked', 'expired'))
  );

create policy tikora_registered_devices_owner_all
  on public.tikora_registered_devices for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy tikora_cloud_files_owner_all
  on public.tikora_cloud_files for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tikora-cloud', 'tikora-cloud', false, 104857600, array['application/octet-stream'])
on conflict (id) do update set
  public = false,
  file_size_limit = 104857600,
  allowed_mime_types = array['application/octet-stream'];

create policy tikora_cloud_storage_read_own
  on storage.objects for select to authenticated
  using (bucket_id = 'tikora-cloud' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy tikora_cloud_storage_insert_own
  on storage.objects for insert to authenticated
  with check (bucket_id = 'tikora-cloud' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy tikora_cloud_storage_update_own
  on storage.objects for update to authenticated
  using (bucket_id = 'tikora-cloud' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'tikora-cloud' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy tikora_cloud_storage_delete_own
  on storage.objects for delete to authenticated
  using (bucket_id = 'tikora-cloud' and (storage.foldername(name))[1] = (select auth.uid())::text);


create or replace function private.archive_tikora_family_group_cleanup()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $function$
begin
  if old.status = 'active' and new.status = 'archived' then
    update public.tikora_family_members
      set left_at = coalesce(left_at, now())
      where group_id = new.id and left_at is null;
    update public.tikora_family_invitations
      set status = 'revoked'
      where group_id = new.id and status = 'pending';
  end if;
  return new;
end;
$function$;

revoke all on function private.archive_tikora_family_group_cleanup() from public, anon, authenticated;

create trigger tikora_family_group_archive_cleanup
  after update of status on public.tikora_family_groups
  for each row execute function private.archive_tikora_family_group_cleanup();

comment on table public.tikora_family_groups is 'TIKORA Family group ownership and membership container. Child supervision is explicit and guardian-authorized.';
comment on table public.tikora_registered_devices is 'Opt-in TIKORA device registry. Location is stored only when the owner explicitly enables sharing; registry removal is not OS-level remote sign-out.';
comment on table public.tikora_cloud_files is 'Encrypted client-side TIKORA Cloud files. Object contents are AES-256-GCM encrypted before upload; recovery passphrases are never stored.';
