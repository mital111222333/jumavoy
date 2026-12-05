-- JUMAVOY for the team: an agent's task split into parts (подзадачи), like the owner's (20261205000003_ai_task_steps.sql).
-- steps = [{ "t": "название части", "d": true|false }, …]; progress = done parts / all parts, set by team-bot (taskPatch).
alter table public.team_tasks add column if not exists steps jsonb not null default '[]'::jsonb;
alter table public.team_tasks drop constraint if exists team_tasks_steps_array;
alter table public.team_tasks add constraint team_tasks_steps_array check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) <= 30);
