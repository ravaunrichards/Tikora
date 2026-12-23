create table public.mw_breakout_assignments (
  room_id uuid not null,
  user_subject text not null,
  assigned_by text not null,
  assigned_at timestamp with time zone default now() not null,
  constraint mw_breakout_assignments_pkey PRIMARY KEY (room_id, user_subject)
);

create table public.mw_breakout_rooms (
  id uuid default gen_random_uuid() not null,
  meeting_id uuid not null,
  name character varying(120) not null,
  status text default 'open'::text not null,
  created_at timestamp with time zone default now() not null,
  constraint mw_breakout_rooms_meeting_id_name_key UNIQUE (meeting_id, name),
  constraint mw_breakout_rooms_pkey PRIMARY KEY (id),
  constraint mw_breakout_rooms_status_check CHECK ((status = ANY (ARRAY['open'::text, 'closed'::text])))
);

create table public.mw_hand_raises (
  meeting_id uuid not null,
  user_subject text not null,
  is_raised boolean default true not null,
  raised_at timestamp with time zone,
  updated_at timestamp with time zone default now() not null,
  constraint mw_hand_raises_pkey PRIMARY KEY (meeting_id, user_subject)
);

create table public.mw_meeting_access (
  meeting_id uuid not null,
  user_subject text not null,
  role text not null,
  created_at timestamp with time zone default now() not null,
  constraint mw_meeting_access_pkey PRIMARY KEY (meeting_id, user_subject),
  constraint mw_meeting_access_role_check CHECK ((role = ANY (ARRAY['host'::text, 'co_host'::text, 'participant'::text])))
);

create table public.mw_meeting_audit (
  id bigint not null,
  meeting_id uuid not null,
  actor_subject text not null,
  event_type character varying(100) not null,
  details jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default now() not null,
  constraint mw_meeting_audit_pkey PRIMARY KEY (id)
);

create table public.mw_meeting_invitations (
  id uuid default gen_random_uuid() not null,
  meeting_id uuid not null,
  invitee_subject text,
  invitee_email text,
  token_hash text,
  invited_by text not null,
  status text default 'pending'::text not null,
  expires_at timestamp with time zone default (now() + '7 days'::interval) not null,
  created_at timestamp with time zone default now() not null,
  constraint mw_meeting_invitations_check CHECK (((invitee_subject IS NOT NULL) OR (invitee_email IS NOT NULL) OR (token_hash IS NOT NULL))),
  constraint mw_meeting_invitations_pkey PRIMARY KEY (id),
  constraint mw_meeting_invitations_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'declined'::text, 'revoked'::text, 'expired'::text])))
);

create table public.mw_meeting_messages (
  id uuid default gen_random_uuid() not null,
  meeting_id uuid not null,
  sender_subject text not null,
  message text not null,
  message_type text default 'text'::text not null,
  created_at timestamp with time zone default now() not null,
  edited_at timestamp with time zone,
  deleted_at timestamp with time zone,
  constraint mw_meeting_messages_message_check CHECK (((char_length(message) >= 1) AND (char_length(message) <= 4000))),
  constraint mw_meeting_messages_message_type_check CHECK ((message_type = ANY (ARRAY['text'::text, 'system'::text, 'file_reference'::text]))),
  constraint mw_meeting_messages_pkey PRIMARY KEY (id)
);

create table public.mw_meeting_questions (
  id uuid default gen_random_uuid() not null,
  meeting_id uuid not null,
  asker_subject text not null,
  question text not null,
  anonymous boolean default false not null,
  status text default 'open'::text not null,
  upvotes integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  answered_by text,
  answered_at timestamp with time zone,
  constraint mw_meeting_questions_pkey PRIMARY KEY (id),
  constraint mw_meeting_questions_question_check CHECK (((char_length(question) >= 1) AND (char_length(question) <= 2000))),
  constraint mw_meeting_questions_status_check CHECK ((status = ANY (ARRAY['open'::text, 'answered'::text, 'dismissed'::text]))),
  constraint mw_meeting_questions_upvotes_check CHECK ((upvotes >= 0))
);

create table public.mw_meeting_reactions (
  id uuid default gen_random_uuid() not null,
  meeting_id uuid not null,
  user_subject text not null,
  reaction text not null,
  created_at timestamp with time zone default now() not null,
  constraint mw_meeting_reactions_pkey PRIMARY KEY (id),
  constraint mw_meeting_reactions_reaction_check CHECK ((reaction = ANY (ARRAY['👍'::text, '👏'::text, '❤️'::text, '😂'::text, '😮'::text, '🎉'::text, '👎'::text])))
);

create table public.mw_meeting_settings (
  meeting_id uuid not null,
  waiting_room_enabled boolean default false not null,
  meeting_locked boolean default false not null,
  mute_on_entry boolean default false not null,
  participant_screen_share boolean default true not null,
  participant_chat text default 'everyone'::text not null,
  participant_rename boolean default true not null,
  recording_policy text default 'host'::text not null,
  captions_enabled boolean default false not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint mw_meeting_settings_participant_chat_check CHECK ((participant_chat = ANY (ARRAY['disabled'::text, 'host_only'::text, 'everyone'::text]))),
  constraint mw_meeting_settings_pkey PRIMARY KEY (meeting_id),
  constraint mw_meeting_settings_recording_policy_check CHECK ((recording_policy = ANY (ARRAY['disabled'::text, 'host'::text, 'automatic'::text])))
);

create table public.mw_meetings (
  id uuid default gen_random_uuid() not null,
  host_subject text not null,
  title character varying(160) not null,
  meeting_code character varying(12) not null,
  visibility text not null,
  status text not null,
  scheduled_at timestamp with time zone,
  started_at timestamp with time zone,
  ended_at timestamp with time zone,
  max_participants integer default 100 not null,
  idempotency_key character varying(128) not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint mw_meetings_host_subject_idempotency_key_key UNIQUE (host_subject, idempotency_key),
  constraint mw_meetings_max_participants_check CHECK (((max_participants >= 2) AND (max_participants <= 1000))),
  constraint mw_meetings_meeting_code_key UNIQUE (meeting_code),
  constraint mw_meetings_pkey PRIMARY KEY (id),
  constraint mw_meetings_status_check CHECK ((status = ANY (ARRAY['scheduled'::text, 'active'::text, 'ended'::text, 'cancelled'::text]))),
  constraint mw_meetings_visibility_check CHECK ((visibility = ANY (ARRAY['private'::text, 'unlisted'::text, 'public'::text])))
);

create table public.mw_participants (
  meeting_id uuid not null,
  user_subject text not null,
  role text not null,
  status text not null,
  joined_at timestamp with time zone,
  updated_at timestamp with time zone default now() not null,
  constraint mw_participants_pkey PRIMARY KEY (meeting_id, user_subject),
  constraint mw_participants_role_check CHECK ((role = ANY (ARRAY['host'::text, 'co_host'::text, 'participant'::text]))),
  constraint mw_participants_status_check CHECK ((status = ANY (ARRAY['invited'::text, 'waiting'::text, 'joined'::text, 'left'::text, 'removed'::text])))
);

create table public.mw_poll_votes (
  poll_id uuid not null,
  voter_subject text not null,
  selected_options jsonb not null,
  created_at timestamp with time zone default now() not null,
  constraint mw_poll_votes_pkey PRIMARY KEY (poll_id, voter_subject),
  constraint mw_poll_votes_selected_options_check CHECK (((jsonb_typeof(selected_options) = 'array'::text) AND ((jsonb_array_length(selected_options) >= 1) AND (jsonb_array_length(selected_options) <= 20))))
);

create table public.mw_polls (
  id uuid default gen_random_uuid() not null,
  meeting_id uuid not null,
  created_by text not null,
  question text not null,
  options jsonb not null,
  anonymous boolean default false not null,
  multiple_choice boolean default false not null,
  status text default 'draft'::text not null,
  closes_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  constraint mw_polls_options_check CHECK (((jsonb_typeof(options) = 'array'::text) AND ((jsonb_array_length(options) >= 2) AND (jsonb_array_length(options) <= 20)))),
  constraint mw_polls_pkey PRIMARY KEY (id),
  constraint mw_polls_question_check CHECK (((char_length(question) >= 1) AND (char_length(question) <= 1000))),
  constraint mw_polls_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'open'::text, 'closed'::text])))
);

create table public.mw_question_votes (
  question_id uuid not null,
  voter_subject text not null,
  created_at timestamp with time zone default now() not null,
  constraint mw_question_votes_pkey PRIMARY KEY (question_id, voter_subject)
);

create table public.mw_recordings (
  id uuid default gen_random_uuid() not null,
  meeting_id uuid not null,
  provider text default 'livekit'::text not null,
  provider_asset_id text,
  status text default 'requested'::text not null,
  started_at timestamp with time zone,
  ended_at timestamp with time zone,
  duration_seconds integer,
  storage_key text,
  created_by text not null,
  created_at timestamp with time zone default now() not null,
  constraint mw_recordings_duration_seconds_check CHECK (((duration_seconds IS NULL) OR (duration_seconds >= 0))),
  constraint mw_recordings_pkey PRIMARY KEY (id),
  constraint mw_recordings_status_check CHECK ((status = ANY (ARRAY['requested'::text, 'recording'::text, 'processing'::text, 'ready'::text, 'failed'::text, 'deleted'::text])))
);

create table public.mw_waiting_room (
  meeting_id uuid not null,
  user_subject text not null,
  status text default 'waiting'::text not null,
  requested_at timestamp with time zone default now() not null,
  reviewed_by text,
  reviewed_at timestamp with time zone,
  constraint mw_waiting_room_pkey PRIMARY KEY (meeting_id, user_subject),
  constraint mw_waiting_room_status_check CHECK ((status = ANY (ARRAY['waiting'::text, 'admitted'::text, 'denied'::text, 'cancelled'::text])))
);

create table public.mw_webinar_registrations (
  id uuid default gen_random_uuid() not null,
  webinar_id uuid not null,
  user_subject text,
  email text,
  display_name text not null,
  status text default 'pending'::text not null,
  registered_at timestamp with time zone default now() not null,
  constraint mw_webinar_registrations_check CHECK (((user_subject IS NOT NULL) OR (email IS NOT NULL))),
  constraint mw_webinar_registrations_pkey PRIMARY KEY (id),
  constraint mw_webinar_registrations_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text]))),
  constraint mw_webinar_registrations_webinar_id_user_subject_key UNIQUE (webinar_id, user_subject)
);

create table public.mw_webinars (
  id uuid default gen_random_uuid() not null,
  meeting_id uuid not null,
  registration_required boolean default true not null,
  approval_required boolean default false not null,
  attendee_limit integer,
  questions_enabled boolean default true not null,
  attendee_chat_enabled boolean default false not null,
  created_at timestamp with time zone default now() not null,
  constraint mw_webinars_attendee_limit_check CHECK (((attendee_limit IS NULL) OR ((attendee_limit >= 1) AND (attendee_limit <= 100000)))),
  constraint mw_webinars_meeting_id_key UNIQUE (meeting_id),
  constraint mw_webinars_pkey PRIMARY KEY (id)
);

alter table public.mw_breakout_assignments add constraint mw_breakout_assignments_room_id_fkey FOREIGN KEY (room_id) REFERENCES mw_breakout_rooms(id) ON DELETE CASCADE;
alter table public.mw_breakout_rooms add constraint mw_breakout_rooms_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES mw_meetings(id) ON DELETE CASCADE;
alter table public.mw_hand_raises add constraint mw_hand_raises_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES mw_meetings(id) ON DELETE CASCADE;
alter table public.mw_meeting_access add constraint mw_meeting_access_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES mw_meetings(id) ON DELETE CASCADE;
alter table public.mw_meeting_audit add constraint mw_meeting_audit_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES mw_meetings(id) ON DELETE CASCADE;
alter table public.mw_meeting_invitations add constraint mw_meeting_invitations_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES mw_meetings(id) ON DELETE CASCADE;
alter table public.mw_meeting_messages add constraint mw_meeting_messages_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES mw_meetings(id) ON DELETE CASCADE;
alter table public.mw_meeting_questions add constraint mw_meeting_questions_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES mw_meetings(id) ON DELETE CASCADE;
alter table public.mw_meeting_reactions add constraint mw_meeting_reactions_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES mw_meetings(id) ON DELETE CASCADE;
alter table public.mw_meeting_settings add constraint mw_meeting_settings_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES mw_meetings(id) ON DELETE CASCADE;
alter table public.mw_participants add constraint mw_participants_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES mw_meetings(id) ON DELETE CASCADE;
alter table public.mw_poll_votes add constraint mw_poll_votes_poll_id_fkey FOREIGN KEY (poll_id) REFERENCES mw_polls(id) ON DELETE CASCADE;
alter table public.mw_polls add constraint mw_polls_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES mw_meetings(id) ON DELETE CASCADE;
alter table public.mw_question_votes add constraint mw_question_votes_question_id_fkey FOREIGN KEY (question_id) REFERENCES mw_meeting_questions(id) ON DELETE CASCADE;
alter table public.mw_recordings add constraint mw_recordings_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES mw_meetings(id) ON DELETE CASCADE;
alter table public.mw_waiting_room add constraint mw_waiting_room_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES mw_meetings(id) ON DELETE CASCADE;
alter table public.mw_webinar_registrations add constraint mw_webinar_registrations_webinar_id_fkey FOREIGN KEY (webinar_id) REFERENCES mw_webinars(id) ON DELETE CASCADE;
alter table public.mw_webinars add constraint mw_webinars_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES mw_meetings(id) ON DELETE CASCADE;

CREATE INDEX mw_meeting_access_subject_idx ON public.mw_meeting_access USING btree (user_subject, meeting_id);
CREATE INDEX mw_meeting_audit_meeting_id_created_at_idx ON public.mw_meeting_audit USING btree (meeting_id, created_at DESC);
CREATE INDEX mw_meeting_invitations_invitee_subject_status_idx ON public.mw_meeting_invitations USING btree (invitee_subject, status) WHERE (invitee_subject IS NOT NULL);
CREATE INDEX mw_meeting_invitations_meeting_id_status_idx ON public.mw_meeting_invitations USING btree (meeting_id, status);
CREATE INDEX mw_meeting_messages_meeting_id_created_at_idx ON public.mw_meeting_messages USING btree (meeting_id, created_at);
CREATE INDEX mw_meeting_questions_meeting_id_status_created_at_idx ON public.mw_meeting_questions USING btree (meeting_id, status, created_at);
CREATE INDEX mw_meeting_reactions_meeting_id_created_at_idx ON public.mw_meeting_reactions USING btree (meeting_id, created_at DESC);
CREATE INDEX mw_meetings_host_created_idx ON public.mw_meetings USING btree (host_subject, created_at DESC);
CREATE INDEX mw_meetings_schedule_idx ON public.mw_meetings USING btree (scheduled_at) WHERE (status = 'scheduled'::text);
CREATE INDEX mw_participants_user_idx ON public.mw_participants USING btree (user_subject, status);
CREATE INDEX mw_polls_meeting_id_status_idx ON public.mw_polls USING btree (meeting_id, status);
CREATE INDEX mw_recordings_meeting_id_created_at_idx ON public.mw_recordings USING btree (meeting_id, created_at DESC);

alter table public.mw_breakout_assignments enable row level security;
alter table public.mw_breakout_rooms enable row level security;
alter table public.mw_hand_raises enable row level security;
alter table public.mw_meeting_access enable row level security;
alter table public.mw_meeting_audit enable row level security;
alter table public.mw_meeting_invitations enable row level security;
alter table public.mw_meeting_messages enable row level security;
alter table public.mw_meeting_questions enable row level security;
alter table public.mw_meeting_reactions enable row level security;
alter table public.mw_meeting_settings enable row level security;
alter table public.mw_meetings enable row level security;
alter table public.mw_participants enable row level security;
alter table public.mw_poll_votes enable row level security;
alter table public.mw_polls enable row level security;
alter table public.mw_question_votes enable row level security;
alter table public.mw_recordings enable row level security;
alter table public.mw_waiting_room enable row level security;
alter table public.mw_webinar_registrations enable row level security;
alter table public.mw_webinars enable row level security;
create policy mw_breakout_assignments_manage on public.mw_breakout_assignments as permissive for all to public using ((EXISTS ( SELECT 1
   FROM (mw_breakout_rooms b
     JOIN mw_meeting_access a ON ((a.meeting_id = b.meeting_id)))
  WHERE ((b.id = mw_breakout_assignments.room_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)))))) with check (((assigned_by = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (EXISTS ( SELECT 1
   FROM (mw_breakout_rooms b
     JOIN mw_meeting_access a ON ((a.meeting_id = b.meeting_id)))
  WHERE ((b.id = mw_breakout_assignments.room_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text])))))));
create policy mw_breakout_manage on public.mw_breakout_rooms as permissive for all to public using ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_breakout_rooms.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)))))) with check ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_breakout_rooms.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text]))))));
create policy mw_hand_raises_manage on public.mw_hand_raises as permissive for all to public using ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_hand_raises.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)))))) with check (((user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_hand_raises.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)))))));
create policy mw_meeting_access_insert on public.mw_meeting_access as permissive for insert to public with check (((user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (((role = 'host'::text) AND (EXISTS ( SELECT 1
   FROM mw_meetings m
  WHERE ((m.id = mw_meeting_access.meeting_id) AND (m.host_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)))))) OR ((role = 'participant'::text) AND (EXISTS ( SELECT 1
   FROM mw_meetings m
  WHERE ((m.id = mw_meeting_access.meeting_id) AND (m.visibility = 'public'::text))))))));
create policy mw_meeting_access_select on public.mw_meeting_access as permissive for select to public using ((user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)));
create policy mw_audit_insert on public.mw_meeting_audit as permissive for insert to public with check (((actor_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_meeting_audit.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)))))));
create policy mw_audit_read on public.mw_meeting_audit as permissive for select to public using ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_meeting_audit.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text]))))));
create policy mw_invitations_manage on public.mw_meeting_invitations as permissive for all to public using (((invitee_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) OR (EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_meeting_invitations.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text]))))))) with check ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_meeting_invitations.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text]))))));
create policy mw_messages_insert on public.mw_meeting_messages as permissive for insert to public with check (((sender_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_meeting_messages.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)))))));
create policy mw_messages_read on public.mw_meeting_messages as permissive for select to public using ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_meeting_messages.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting))))));
create policy mw_messages_update on public.mw_meeting_messages as permissive for update to public using ((sender_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting))) with check ((sender_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)));
create policy mw_questions_insert on public.mw_meeting_questions as permissive for insert to public with check (((asker_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_meeting_questions.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)))))));
create policy mw_questions_manage on public.mw_meeting_questions as permissive for update to public using ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_meeting_questions.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text])))))) with check (((answered_by = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) OR (answered_by IS NULL)));
create policy mw_questions_read on public.mw_meeting_questions as permissive for select to public using ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_meeting_questions.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting))))));
create policy mw_reactions_insert on public.mw_meeting_reactions as permissive for insert to public with check (((user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_meeting_reactions.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)))))));
create policy mw_reactions_read on public.mw_meeting_reactions as permissive for select to public using ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_meeting_reactions.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting))))));
create policy mw_settings_manage on public.mw_meeting_settings as permissive for all to public using ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_meeting_settings.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)))))) with check ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_meeting_settings.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text]))))));
create policy mw_meetings_insert on public.mw_meetings as permissive for insert to public with check ((host_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)));
create policy mw_meetings_select on public.mw_meetings as permissive for select to public using (((host_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) OR (EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_meetings.id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting))))) OR (visibility = 'public'::text)));
create policy mw_meetings_update on public.mw_meetings as permissive for update to public using ((host_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting))) with check ((host_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)));
create policy mw_participants_insert on public.mw_participants as permissive for insert to public with check ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_participants.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = mw_participants.role)))));
create policy mw_participants_select on public.mw_participants as permissive for select to public using (((user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) OR (EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_participants.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text])))))));
create policy mw_participants_update on public.mw_participants as permissive for update to public using (((user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (role = 'participant'::text))) with check (((user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (role = 'participant'::text) AND (status = ANY (ARRAY['joined'::text, 'left'::text]))));
create policy mw_poll_votes_insert on public.mw_poll_votes as permissive for insert to public with check (((voter_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (EXISTS ( SELECT 1
   FROM (mw_polls p
     JOIN mw_meeting_access a ON ((a.meeting_id = p.meeting_id)))
  WHERE ((p.id = mw_poll_votes.poll_id) AND (p.status = 'open'::text) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)))))));
create policy mw_poll_votes_read on public.mw_poll_votes as permissive for select to public using ((EXISTS ( SELECT 1
   FROM (mw_polls p
     JOIN mw_meeting_access a ON ((a.meeting_id = p.meeting_id)))
  WHERE ((p.id = mw_poll_votes.poll_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting))))));
create policy mw_polls_manage on public.mw_polls as permissive for all to public using ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_polls.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)))))) with check ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_polls.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text]))))));
create policy mw_question_votes_insert on public.mw_question_votes as permissive for insert to public with check (((voter_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (EXISTS ( SELECT 1
   FROM (mw_meeting_questions q
     JOIN mw_meeting_access a ON ((a.meeting_id = q.meeting_id)))
  WHERE ((q.id = mw_question_votes.question_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)))))));
create policy mw_question_votes_read on public.mw_question_votes as permissive for select to public using ((EXISTS ( SELECT 1
   FROM (mw_meeting_questions q
     JOIN mw_meeting_access a ON ((a.meeting_id = q.meeting_id)))
  WHERE ((q.id = mw_question_votes.question_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting))))));
create policy mw_recordings_manage on public.mw_recordings as permissive for all to public using ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_recordings.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text])))))) with check ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_recordings.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text]))))));
create policy mw_waiting_insert on public.mw_waiting_room as permissive for insert to public with check (((user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (EXISTS ( SELECT 1
   FROM mw_meetings m
  WHERE ((m.id = mw_waiting_room.meeting_id) AND (m.status = ANY (ARRAY['active'::text, 'scheduled'::text])) AND ((m.visibility = ANY (ARRAY['public'::text, 'unlisted'::text])) OR (EXISTS ( SELECT 1
           FROM mw_meeting_access a
          WHERE ((a.meeting_id = m.id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)))))))))));
create policy mw_waiting_manage on public.mw_waiting_room as permissive for update to public using ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_waiting_room.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text])))))) with check ((reviewed_by = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)));
create policy mw_waiting_read on public.mw_waiting_room as permissive for select to public using (((user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) OR (EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_waiting_room.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text])))))));
create policy mw_webinar_registrations_manage on public.mw_webinar_registrations as permissive for all to public using ((EXISTS ( SELECT 1
   FROM (mw_webinars w
     JOIN mw_meeting_access a ON ((a.meeting_id = w.meeting_id)))
  WHERE ((w.id = mw_webinar_registrations.webinar_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text])))))) with check ((EXISTS ( SELECT 1
   FROM (mw_webinars w
     JOIN mw_meeting_access a ON ((a.meeting_id = w.meeting_id)))
  WHERE ((w.id = mw_webinar_registrations.webinar_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text]))))));
create policy mw_webinars_manage on public.mw_webinars as permissive for all to public using ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_webinars.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text])))))) with check ((EXISTS ( SELECT 1
   FROM mw_meeting_access a
  WHERE ((a.meeting_id = mw_webinars.meeting_id) AND (a.user_subject = ( SELECT current_setting('app.user_subject'::text, true) AS current_setting)) AND (a.role = ANY (ARRAY['host'::text, 'co_host'::text]))))));

CREATE OR REPLACE FUNCTION public.mw_create_meeting(p_host_subject text, p_title text, p_meeting_code text, p_visibility text, p_status text, p_scheduled_at timestamp with time zone, p_max_participants integer, p_idempotency_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_meeting public.mw_meetings%ROWTYPE;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_host_subject || ':' || p_idempotency_key, 0));
 SELECT * INTO v_meeting FROM public.mw_meetings
  WHERE host_subject=p_host_subject AND idempotency_key=p_idempotency_key;
 IF FOUND THEN RETURN to_jsonb(v_meeting); END IF;

 INSERT INTO public.mw_meetings(host_subject,title,meeting_code,visibility,status,scheduled_at,max_participants,idempotency_key)
 VALUES(p_host_subject,p_title,p_meeting_code,p_visibility,p_status,p_scheduled_at,p_max_participants,p_idempotency_key)
 RETURNING * INTO v_meeting;

 INSERT INTO public.mw_meeting_access(meeting_id,user_subject,role)
 VALUES(v_meeting.id,p_host_subject,'host');
 INSERT INTO public.mw_participants(meeting_id,user_subject,role,status,joined_at)
 VALUES(v_meeting.id,p_host_subject,'host','joined',now());
 INSERT INTO public.mw_meeting_settings(meeting_id) VALUES(v_meeting.id);
 RETURN to_jsonb(v_meeting);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.mw_join_meeting(p_meeting_id uuid, p_user_subject text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
 v_meeting public.mw_meetings%ROWTYPE;
 v_role text;
 v_status text;
 v_count integer;
BEGIN
 SELECT * INTO v_meeting FROM public.mw_meetings WHERE id=p_meeting_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'MEETING_NOT_FOUND' USING ERRCODE='P0002'; END IF;
 IF v_meeting.status IN ('ended','cancelled') THEN RAISE EXCEPTION 'MEETING_CLOSED' USING ERRCODE='P0001'; END IF;

 SELECT role INTO v_role FROM public.mw_meeting_access
  WHERE meeting_id=p_meeting_id AND user_subject=p_user_subject;
 SELECT status INTO v_status FROM public.mw_participants
  WHERE meeting_id=p_meeting_id AND user_subject=p_user_subject;
 IF v_status='removed' THEN RAISE EXCEPTION 'REMOVED_FROM_MEETING' USING ERRCODE='42501'; END IF;
 IF v_role IS NULL AND v_meeting.visibility='private' THEN
  RAISE EXCEPTION 'INVITATION_REQUIRED' USING ERRCODE='42501';
 END IF;
 IF v_role IS NULL THEN v_role:='participant'; END IF;

 IF v_status IS DISTINCT FROM 'joined' THEN
  SELECT count(*)::integer INTO v_count FROM public.mw_participants
   WHERE meeting_id=p_meeting_id AND status='joined';
  IF v_count >= v_meeting.max_participants AND v_role NOT IN ('host','co_host') THEN
   RAISE EXCEPTION 'MEETING_FULL' USING ERRCODE='P0001';
  END IF;
 END IF;

 INSERT INTO public.mw_meeting_access(meeting_id,user_subject,role)
 VALUES(p_meeting_id,p_user_subject,v_role)
 ON CONFLICT(meeting_id,user_subject) DO NOTHING;
 INSERT INTO public.mw_participants(meeting_id,user_subject,role,status,joined_at,updated_at)
 VALUES(p_meeting_id,p_user_subject,v_role,'joined',now(),now())
 ON CONFLICT(meeting_id,user_subject) DO UPDATE
 SET role=EXCLUDED.role,status='joined',joined_at=now(),updated_at=now();
 RETURN jsonb_build_object('meetingId',p_meeting_id,'role',v_role,'status','joined');
END;
$function$
;

CREATE OR REPLACE FUNCTION public.mw_vote_question(p_question_id uuid, p_meeting_id uuid, p_user_subject text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_inserted integer;
BEGIN
 INSERT INTO public.mw_question_votes(question_id,voter_subject)
 SELECT q.id,p_user_subject FROM public.mw_meeting_questions q
 WHERE q.id=p_question_id AND q.meeting_id=p_meeting_id AND q.status='open'
 ON CONFLICT(question_id,voter_subject) DO NOTHING;
 GET DIAGNOSTICS v_inserted = ROW_COUNT;
 IF v_inserted=1 THEN
  UPDATE public.mw_meeting_questions SET upvotes=upvotes+1
  WHERE id=p_question_id AND meeting_id=p_meeting_id;
 END IF;
 RETURN v_inserted=1;
END;
$function$
;