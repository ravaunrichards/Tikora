-- Keep meeting-history clearing personal to each Tikora account.
-- Hiding a row never deletes or cancels the shared meeting or its participant data.
create table if not exists public.mw_meeting_list_state (
  user_subject text not null,
  meeting_id uuid not null references public.mw_meetings(id) on delete cascade,
  hidden_at timestamptz not null default now(),
  primary key (user_subject, meeting_id)
);

create index if not exists mw_meeting_list_state_user_hidden_idx
  on public.mw_meeting_list_state (user_subject, hidden_at desc);

alter table public.mw_meeting_list_state enable row level security;
alter table public.mw_meeting_list_state force row level security;
revoke all on table public.mw_meeting_list_state from public, anon, authenticated;
grant all on table public.mw_meeting_list_state to service_role;
