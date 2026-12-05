-- JUMAVOY: 👔 hiring interns. A candidate opens the team bot by the link t.me/<team bot>?start=ishga, answers the interview
-- (text or voice), the AI scores it; the owner's JUMAVOY shows the card with «Taklif qilish / Rad etish»; the team bot tells
-- the candidate. An invited candidate becomes an intern: 14 days, a lesson in the morning, «what did you do today» in the
-- evening, a verdict at the end for the owner. One row per Telegram chat. Service role only.
create table if not exists public.team_candidates (
  id bigint generated always as identity primary key,
  chat_id bigint not null unique,
  tg_name text not null default '',
  name text not null default '',
  phone text not null default '',
  city text not null default '',
  stage text not null default 'interview' check (stage in ('interview', 'done', 'invited', 'rejected', 'intern', 'intern_done', 'hired', 'dropped')),
  step smallint not null default 0,
  answers jsonb not null default '[]'::jsonb,
  score smallint,
  verdict text not null default '',
  summary text not null default '',
  note text not null default '',
  intern_from date,
  intern_log jsonb not null default '[]'::jsonb,
  owner_seen_at timestamptz,   -- the owner's bot has shown the card of this stage
  told_at timestamptz,         -- the team bot has told the candidate the owner's decision
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists team_candidates_stage_idx on public.team_candidates (stage, owner_seen_at);
alter table public.team_candidates enable row level security; -- no policies: service role only
revoke all on public.team_candidates from anon, authenticated;
revoke all on sequence public.team_candidates_id_seq from anon, authenticated;
