-- monthly reminders («каждый месяц 30-го»); repeat_day keeps the wanted day through short months
alter table public.ai_reminders drop constraint if exists ai_reminders_repeat_check;
alter table public.ai_reminders add constraint ai_reminders_repeat_check check (repeat = any (array['daily'::text, 'weekly'::text, 'monthly'::text]));
alter table public.ai_reminders add column if not exists repeat_day smallint;
