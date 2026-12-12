-- TIKORA direct messaging foundation: one-to-one conversations with database-enforced privacy.
-- Apply only to the dedicated TIKORA Supabase project after migrations 001-007.

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  conversation_type text not null default 'direct' check (conversation_type = 'direct'),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);

create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> recipient_id)
);

create index if not exists conversation_participants_user_idx
  on public.conversation_participants (user_id, joined_at desc);
create index if not exists direct_messages_conversation_created_idx
  on public.direct_messages (conversation_id, created_at desc);
create index if not exists direct_messages_recipient_unread_idx
  on public.direct_messages (recipient_id, created_at desc) where read_at is null;

create or replace function private.tikora_is_conversation_member(target_conversation_id uuid, target_user_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $tikora$
  select auth.uid() is not null
    and exists (
      select 1 from public.conversation_participants caller
      where caller.conversation_id = target_conversation_id
        and caller.user_id = auth.uid()
    )
    and exists (
      select 1 from public.conversation_participants target
      where target.conversation_id = target_conversation_id
        and target.user_id = target_user_id
    );
$tikora$;
revoke all on function private.tikora_is_conversation_member(uuid, uuid) from public;
grant execute on function private.tikora_is_conversation_member(uuid, uuid) to authenticated;

alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.direct_messages enable row level security;

drop policy if exists "TIKORA participants read conversations" on public.conversations;
create policy "TIKORA participants read conversations"
  on public.conversations for select to authenticated
  using (exists (
    select 1 from public.conversation_participants cp
    where cp.conversation_id = conversations.id and cp.user_id = (select auth.uid())
  ));

drop policy if exists "TIKORA users read own conversation memberships" on public.conversation_participants;
create policy "TIKORA users read own conversation memberships"
  on public.conversation_participants for select to authenticated
  using (private.tikora_is_conversation_member(conversation_id, user_id));

drop policy if exists "TIKORA participants read direct messages" on public.direct_messages;
create policy "TIKORA participants read direct messages"
  on public.direct_messages for select to authenticated
  using (
    exists (
      select 1 from public.conversation_participants cp
      where cp.conversation_id = direct_messages.conversation_id
        and cp.user_id = (select auth.uid())
    )
    and not private.tikora_accounts_block_each_other(direct_messages.sender_id)
    and not private.tikora_accounts_block_each_other(direct_messages.recipient_id)
  );

drop policy if exists "TIKORA active participants send direct messages" on public.direct_messages;
create policy "TIKORA active participants send direct messages"
  on public.direct_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and read_at is null
    and exists (
      select 1 from public.profiles sender
      where sender.id = (select auth.uid()) and sender.account_status = 'active'
    )
    and exists (
      select 1 from public.profiles recipient
      where recipient.id = direct_messages.recipient_id and recipient.account_status = 'active'
    )
    and exists (
      select 1 from public.conversation_participants sender_member
      join public.conversation_participants recipient_member
        on recipient_member.conversation_id = sender_member.conversation_id
      where sender_member.conversation_id = direct_messages.conversation_id
        and sender_member.user_id = (select auth.uid())
        and recipient_member.user_id = direct_messages.recipient_id
    )
    and not private.tikora_accounts_block_each_other(direct_messages.recipient_id)
  );

drop policy if exists "TIKORA recipients mark messages read" on public.direct_messages;
create policy "TIKORA recipients mark messages read"
  on public.direct_messages for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

revoke all on public.conversations from anon, authenticated;
revoke all on public.conversation_participants from anon, authenticated;
revoke all on public.direct_messages from anon, authenticated;
grant select on public.conversations, public.conversation_participants, public.direct_messages to authenticated;
grant insert (conversation_id, sender_id, recipient_id, body) on public.direct_messages to authenticated;
grant update (read_at) on public.direct_messages to authenticated;

-- The only supported way to start a direct conversation is this RPC. It validates
-- both accounts, blocks, and existing membership before creating the two-person room.
create or replace function public.tikora_start_direct_conversation(other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $tikora$
declare
  current_user_id uuid := auth.uid();
  new_conversation_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if other_user_id is null or other_user_id = current_user_id then
    raise exception 'Choose another account' using errcode = '22023';
  end if;
  if private.tikora_accounts_block_each_other(other_user_id) then
    raise exception 'Messaging is unavailable for this account' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = current_user_id and p.account_status = 'active'
  ) or not exists (
    select 1 from public.profiles p
    where p.id = other_user_id and p.account_status = 'active'
  ) then
    raise exception 'Messaging is unavailable for this account' using errcode = '42501';
  end if;

  select c.id into new_conversation_id
  from public.conversations c
  where c.conversation_type = 'direct'
    and exists (select 1 from public.conversation_participants a where a.conversation_id = c.id and a.user_id = current_user_id)
    and exists (select 1 from public.conversation_participants b where b.conversation_id = c.id and b.user_id = other_user_id)
    and (select count(*) from public.conversation_participants n where n.conversation_id = c.id) = 2
  limit 1;

  if new_conversation_id is null then
    insert into public.conversations (created_by) values (current_user_id)
    returning id into new_conversation_id;
    insert into public.conversation_participants (conversation_id, user_id)
    values (new_conversation_id, current_user_id), (new_conversation_id, other_user_id);
  end if;

  return new_conversation_id;
end;
$tikora$;

revoke all on function public.tikora_start_direct_conversation(uuid) from public;
grant execute on function public.tikora_start_direct_conversation(uuid) to authenticated;

-- Enable Supabase Realtime delivery where the publication is present. The migration
-- remains safe on local PostgreSQL installations without a supabase_realtime publication.
do $tikora$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.direct_messages;
    exception when duplicate_object then
      null;
    end;
  end if;
end;
$tikora$;
