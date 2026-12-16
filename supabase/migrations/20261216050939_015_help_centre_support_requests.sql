-- Tikora Help Centre support requests.
-- Apply after migrations 001-013. Request records are private to the account owner.
create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_type text not null
    check (request_type in ('contact_support', 'problem_report')),
  category text not null
    check (char_length(btrim(category)) between 2 and 60),
  subject text not null
    check (char_length(btrim(subject)) between 4 and 120),
  message text not null
    check (char_length(btrim(message)) between 20 and 5000),
  page_or_feature text
    check (page_or_feature is null or char_length(page_or_feature) <= 80),
  steps_to_reproduce text
    check (steps_to_reproduce is null or char_length(steps_to_reproduce) <= 3000),
  severity text not null default 'normal'
    check (severity in ('low', 'normal', 'high', 'urgent')),
  contact_email text not null
    check (char_length(btrim(contact_email)) between 3 and 254),
  status text not null default 'new'
    check (status in ('new', 'in_review', 'waiting_for_user', 'resolved', 'closed')),
  created_at timestamptz not null default now()
);

create index if not exists support_requests_user_created_idx
  on public.support_requests(user_id, created_at desc);

alter table public.support_requests enable row level security;

drop policy if exists "users can submit their own support requests" on public.support_requests;
create policy "users can submit their own support requests"
  on public.support_requests
  for insert
  to authenticated
  with check (auth.uid() = user_id and status = 'new');

drop policy if exists "users can view their own support requests" on public.support_requests;
create policy "users can view their own support requests"
  on public.support_requests
  for select
  to authenticated
  using (auth.uid() = user_id);

-- There is deliberately no client update/delete policy: users cannot rewrite
-- support status, remove audit records, or alter submitted request contents.
revoke all on public.support_requests from public, anon;
grant select, insert on public.support_requests to authenticated;
