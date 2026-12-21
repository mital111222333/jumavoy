-- 21.12: a reminder set on a card of the agent's own board (team-bot, tasks.html) — the row knows its card.
-- Only adds an empty column: old reminders and the running bot are not touched. A deleted card takes its reminders with it.
alter table public.team_reminders add column if not exists task_id bigint references public.team_tasks (id) on delete cascade;
create index if not exists team_reminders_task_idx on public.team_reminders (task_id) where task_id is not null;
