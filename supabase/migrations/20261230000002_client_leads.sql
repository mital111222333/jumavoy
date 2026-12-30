-- 30.12.2026: a new client → a deal: stage, next step, its day (JUMAVOY, leads.ts). Read and written only by the bot (service role).
create table if not exists public.client_leads (
  id bigint generated always as identity primary key,
  chat_id bigint not null,
  client text not null,                        -- the name in the client base (ai_client_info.client)
  region text not null default '',
  klass text not null default '' check (klass in ('', 'A', 'B', 'C')),
  volume numeric,                              -- $ a month, by his words
  stage text not null default 'new' check (stage in ('new', 'talk', 'offer', 'trial', 'contract', 'won', 'lost')),
  next_step text not null default '',
  next_date date,
  note text not null default '',               -- the client's last words
  log jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (chat_id, client)
);
create index if not exists client_leads_due_idx on public.client_leads (chat_id, next_date) where stage not in ('won', 'lost');
alter table public.client_leads enable row level security;
revoke all on public.client_leads from anon, authenticated;
