-- 23.12.2026 (owner): «Переписка агентов» — what every agent's JUMAVOY wrote to him and what he answered, read in MitalCRM.
-- Written only by the edge function team-bot (service key). Read by the leaders: a manager sees all, a supervisor his own agents;
-- agents see nothing here. Wallet and personal tasks are not written (chatlog.ts).
create table if not exists public.team_chat_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  chat_id bigint not null,
  dir text not null check (dir in ('in', 'out')),
  message_id bigint,
  text text not null default '',
  buttons jsonb,
  ok boolean not null default true,
  error text,
  voices jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create index if not exists team_chat_log_user_idx on public.team_chat_log (user_id, created_at);
create index if not exists team_chat_log_time_idx on public.team_chat_log (created_at);
create index if not exists team_chat_log_msg_idx on public.team_chat_log (chat_id, message_id);

alter table public.team_chat_log enable row level security;
revoke all on public.team_chat_log from anon, authenticated;
grant select on public.team_chat_log to authenticated;
drop policy if exists tcl_read on public.team_chat_log;
create policy tcl_read on public.team_chat_log for select to authenticated
  using (public.my_role() in ('admin', 'rop', 'supervisor') and public.can_see_person(user_id));
