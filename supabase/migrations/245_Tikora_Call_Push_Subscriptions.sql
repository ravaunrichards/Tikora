-- Store private browser push endpoints for authenticated TIKORA direct-call recipients.
-- Push credentials are held only in Supabase Edge Function secrets; this table never
-- exposes device endpoints or subscription keys to ordinary authenticated clients.
begin;

create table if not exists public.tikora_call_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint tikora_call_push_endpoint_https check (endpoint like 'https://%'),
  constraint tikora_call_push_key_lengths check (
    char_length(p256dh) between 40 and 256
    and char_length(auth_key) between 16 and 128
  )
);

create index if not exists tikora_call_push_subscriptions_user_idx
  on public.tikora_call_push_subscriptions (user_id, last_seen_at desc);

alter table public.tikora_call_push_subscriptions enable row level security;
revoke all on table public.tikora_call_push_subscriptions from anon, authenticated;
grant all on table public.tikora_call_push_subscriptions to service_role;

comment on table public.tikora_call_push_subscriptions is
  'Private Web Push subscriptions for direct call alerts; accessible only to trusted server-side service-role code.';

commit;
