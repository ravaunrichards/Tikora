-- Store private browser push endpoints and Android FCM tokens for authenticated TIKORA call recipients.
-- Push credentials remain in Supabase Edge Function secrets; device registrations are service-role only.
begin;

create table if not exists public.tikora_call_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  platform text not null check (platform in ('web', 'android')),
  endpoint text unique,
  p256dh text,
  auth_key text,
  fcm_token text unique,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint tikora_call_push_device_shape check (
    (platform = 'web'
      and endpoint is not null and endpoint like 'https://%'
      and p256dh is not null and char_length(p256dh) between 40 and 256
      and auth_key is not null and char_length(auth_key) between 16 and 128
      and fcm_token is null)
    or
    (platform = 'android'
      and endpoint is null and p256dh is null and auth_key is null
      and fcm_token is not null and char_length(fcm_token) between 80 and 4096)
  )
);

create index if not exists tikora_call_push_subscriptions_user_idx
  on public.tikora_call_push_subscriptions (user_id, platform, last_seen_at desc);

alter table public.tikora_call_push_subscriptions enable row level security;
revoke all on table public.tikora_call_push_subscriptions from anon, authenticated;
grant all on table public.tikora_call_push_subscriptions to service_role;

comment on table public.tikora_call_push_subscriptions is
  'Private Web Push endpoints and Android FCM tokens for direct call alerts; accessible only to trusted server-side service-role code.';

commit;
