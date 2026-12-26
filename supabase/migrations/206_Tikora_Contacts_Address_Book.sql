begin;

create table if not exists public.tikora_contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 160),
  avatar_url text,
  phone_number text,
  normalized_phone text generated always as (
    nullif(regexp_replace(coalesce(phone_number, ''), '[^0-9]', '', 'g'), '')
  ) stored,
  email text,
  normalized_email text generated always as (
    nullif(lower(btrim(coalesce(email, ''))), '')
  ) stored,
  additional_phones jsonb not null default '[]'::jsonb check (jsonb_typeof(additional_phones) = 'array'),
  additional_emails jsonb not null default '[]'::jsonb check (jsonb_typeof(additional_emails) = 'array'),
  company text,
  job_title text,
  addresses jsonb not null default '[]'::jsonb check (jsonb_typeof(addresses) = 'array'),
  important_dates jsonb not null default '[]'::jsonb check (jsonb_typeof(important_dates) = 'array'),
  relationship text,
  preferred_sim text not null default 'default' check (preferred_sim in ('default','sim1','sim2')),
  notes text not null default '',
  website text,
  custom_fields jsonb not null default '[]'::jsonb check (jsonb_typeof(custom_fields) = 'array'),
  field_visibility jsonb not null default
    '{"display_name":"private","phone_number":"private","email":"private","company":"private","job_title":"private","addresses":"private","important_dates":"private","relationship":"private","notes":"private","website":"private"}'::jsonb
    check (jsonb_typeof(field_visibility) = 'object'),
  is_favorite boolean not null default false,
  source text not null default 'manual'
    check (source in ('manual','android','ios','google','csv')),
  source_contact_id text,
  source_device_id text,
  last_synced_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tikora_contacts_owner_id_id_unique unique (owner_id, id)
);

create index if not exists tikora_contacts_owner_active_name_idx
  on public.tikora_contacts(owner_id, lower(display_name))
  where deleted_at is null;
create index if not exists tikora_contacts_owner_trash_idx
  on public.tikora_contacts(owner_id, deleted_at desc)
  where deleted_at is not null;
create unique index if not exists tikora_contacts_owner_phone_unique
  on public.tikora_contacts(owner_id, normalized_phone)
  where normalized_phone is not null and deleted_at is null;
create unique index if not exists tikora_contacts_owner_email_unique
  on public.tikora_contacts(owner_id, normalized_email)
  where normalized_email is not null and deleted_at is null;

create table if not exists public.tikora_contact_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  color text not null default '#8b7cf6',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tikora_contact_groups_owner_id_id_unique unique (owner_id, id)
);

create unique index if not exists tikora_contact_groups_owner_name_unique
  on public.tikora_contact_groups(owner_id, lower(btrim(name)));

create table if not exists public.tikora_contact_group_members (
  owner_id uuid not null references public.profiles(id) on delete cascade,
  group_id uuid not null,
  contact_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, group_id, contact_id),
  constraint tikora_contact_group_members_group_fk
    foreign key (owner_id, group_id)
    references public.tikora_contact_groups(owner_id, id) on delete cascade,
  constraint tikora_contact_group_members_contact_fk
    foreign key (owner_id, contact_id)
    references public.tikora_contacts(owner_id, id) on delete cascade
);

create index if not exists tikora_contact_group_members_contact_idx
  on public.tikora_contact_group_members(owner_id, contact_id);

alter table public.tikora_contacts enable row level security;
alter table public.tikora_contact_groups enable row level security;
alter table public.tikora_contact_group_members enable row level security;

revoke all on table public.tikora_contacts from public, anon;
revoke all on table public.tikora_contact_groups from public, anon;
revoke all on table public.tikora_contact_group_members from public, anon;

grant select, insert, update, delete on table public.tikora_contacts to authenticated;
grant select, insert, update, delete on table public.tikora_contact_groups to authenticated;
grant select, insert, delete on table public.tikora_contact_group_members to authenticated;

drop policy if exists tikora_contacts_owner_all on public.tikora_contacts;
create policy tikora_contacts_owner_all
  on public.tikora_contacts for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists tikora_contact_groups_owner_all on public.tikora_contact_groups;
create policy tikora_contact_groups_owner_all
  on public.tikora_contact_groups for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists tikora_contact_group_members_owner_all on public.tikora_contact_group_members;
create policy tikora_contact_group_members_owner_all
  on public.tikora_contact_group_members for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- No device address book is imported by the database. Every row is private to
-- its owner; a future contact-card sharing action must explicitly filter fields
-- using field_visibility rather than expose these private tables.
commit;
