-- JUMAVOY board: a task split into parts (подзадачи). steps = [{ "t": "название части", "d": true|false }, …].
-- Ticking a part sets the task's progress = done parts / all parts (4 parts, 1 ticked → 25 %); the server keeps
-- progress and status in step (>0 % → «В процессе», 100 % → «Готово»). Set from the board's card sheet (tasks.html).
alter table public.ai_tasks add column if not exists steps jsonb not null default '[]'::jsonb;
alter table public.ai_tasks drop constraint if exists ai_tasks_steps_array;
alter table public.ai_tasks add constraint ai_tasks_steps_array check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) <= 30);
