-- VHire live interview orchestration foundation.
alter table public.interviews
  add column if not exists provider_name text not null default 'unconfigured',
  add column if not exists provider_room_id text,
  add column if not exists provider_join_url text,
  add column if not exists recording_enabled boolean not null default false,
  add column if not exists started_at timestamptz,
  add column if not exists completed_at timestamptz;

alter table public.interview_questions
  add column if not exists question_type text not null default 'primary',
  add column if not exists answered_at timestamptz,
  add column if not exists is_follow_up boolean not null default false;

alter table public.interviews
  add constraint interviews_provider_name_check
  check (provider_name in ('unconfigured','livekit','daily','agora','custom'));
alter table public.interview_questions
  add constraint interview_questions_question_type_check
  check (question_type in ('primary','follow_up'));

create index if not exists interviews_candidate_status_idx
  on public.interviews(candidate_user_id,status,scheduled_at);
create index if not exists interview_questions_interview_sequence_idx
  on public.interview_questions(interview_id,sequence);
