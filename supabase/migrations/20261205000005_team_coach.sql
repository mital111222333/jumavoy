-- JUMAVOY for the team: 🎓 the weekly coach. One row per agent and week (Monday): his numbers, the skill to work on, a
-- personal plan, a short lesson and a 3-question quiz sent to his team bot, his answers and score. team-bot writes it; the
-- owner's ai-bot reads it (coach_report, the Monday brief). Service role only.
create table if not exists public.team_coach (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  week date not null,
  agent text not null default '',
  chat_id bigint,
  metrics jsonb not null default '{}'::jsonb,
  focus text not null default '',
  plan text not null default '',
  lesson text not null default '',
  quiz jsonb not null default '[]'::jsonb,
  answers jsonb not null default '{}'::jsonb,
  score smallint,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, week)
);
create index if not exists team_coach_week_idx on public.team_coach (week desc);
alter table public.team_coach enable row level security; -- no policies: service role only
revoke all on public.team_coach from anon, authenticated;
revoke all on sequence public.team_coach_id_seq from anon, authenticated;
