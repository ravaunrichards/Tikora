-- Short-lived, single-use assessment challenges. Answer keys remain on the server.
begin;
create table if not exists public.academy_assessment_challenges (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 course_id text not null references public.academy_course_controls(course_id) on update cascade on delete cascade,
 assessment_key text not null,
 question_indices integer[] not null,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now() + interval '45 minutes'),
 consumed_at timestamptz,
 foreign key(course_id,assessment_key) references public.academy_course_lesson_catalog(course_id,lesson_key) on update cascade on delete cascade,
 check(cardinality(question_indices)>0 and cardinality(question_indices)<=60),
 check(expires_at>created_at)
);
create index if not exists academy_assessment_challenges_user_idx on public.academy_assessment_challenges(user_id,created_at desc);
alter table public.academy_assessment_challenges enable row level security;
revoke all on public.academy_assessment_challenges from anon,authenticated;
grant all on public.academy_assessment_challenges to service_role;
comment on table public.academy_assessment_challenges is 'Short-lived single-use assessment question selections; answer keys remain server-side.';
commit;