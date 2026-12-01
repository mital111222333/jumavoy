-- Отчёты агентов в CRM (01.12.2026, вечер): владелец не хочет карточки в Telegram — всё смотрит в MitalCRM → Пульс → «Отчёты агентов».
-- 1) Утренний отчёт (team_reports) получает супервайзера агента и красные флажки, посчитанные кодом, — CRM читает их напрямую
--    (RLS: администратор / РОП видят всех, супервайзер — только своих агентов).
-- 2) Отчёт после визита (team_visit_reports): field-watch по GPS видит, что агент вышел от клиента (field_visits.ended_at), team-bot
--    задаёт агенту вопросы про этот визит, агент отвечает голосовым, ИИ раскладывает ответ на поля. Одна строка = один визит.
-- Всё старше 31 дня team-bot удаляет сам раз в день.
alter table public.team_reports add column if not exists supervisor_id uuid;
alter table public.team_reports add column if not exists flags jsonb not null default '[]';
alter table public.team_reports add column if not exists checks jsonb not null default '[]';
update public.team_reports r set supervisor_id = p.supervisor_id from public.profiles p where p.id = r.user_id and r.supervisor_id is null;
create index if not exists team_reports_sup_idx on public.team_reports (supervisor_id, day);

create table if not exists public.team_visit_reports (
  id bigint generated always as identity primary key,
  visit_id bigint not null unique,      -- field_visits.id
  user_id uuid not null references public.profiles (id) on delete cascade,
  chat_id bigint not null,
  supervisor_id uuid,
  agent text not null default '',
  day date not null,
  client text not null default '',      -- как место назвал GPS / LINKO
  crm_client text,                      -- точное имя клиента в CRM, если нашлось
  planned boolean not null default false,
  started_at timestamptz,
  ended_at timestamptz,
  minutes integer not null default 0,
  facts jsonb not null default '{}',    -- что знала CRM в момент вопроса: долг, последний заказ, итог LINKO
  status text not null default 'asked' check (status in ('asked', 'open', 'done', 'skipped', 'absent', 'missed')),
  transcript text not null default '',
  data jsonb not null default '{}',
  data_len integer not null default 0,
  flags jsonb not null default '[]',
  followups integer not null default 0,
  asked_msg bigint,
  asked_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists team_visit_reports_day_idx on public.team_visit_reports (day, supervisor_id);
create index if not exists team_visit_reports_user_idx on public.team_visit_reports (user_id, asked_at desc);

create or replace function public.team_visit_append(p_id bigint, p_text text)
returns text language sql set search_path = '' as $$
  update public.team_visit_reports
     set transcript = case when transcript = '' then p_text else transcript || E'\n' || p_text end,
         status = case when status in ('asked', 'missed') then 'open' else status end
   where id = p_id
  returning transcript;
$$;
revoke execute on function public.team_visit_append(bigint, text) from public, anon, authenticated;
grant execute on function public.team_visit_append(bigint, text) to service_role;

-- CRM reads (only reads; writes stay with the team-bot function and its service key)
alter table public.team_visit_reports enable row level security;
revoke all on public.team_visit_reports from anon, authenticated;
grant select on public.team_reports, public.team_visit_reports to authenticated;
drop policy if exists team_reports_read on public.team_reports;
drop policy if exists team_visit_reports_read on public.team_visit_reports;
create policy team_reports_read on public.team_reports for select to authenticated using (public.is_manager() or supervisor_id = (select auth.uid()));
create policy team_visit_reports_read on public.team_visit_reports for select to authenticated using (public.is_manager() or supervisor_id = (select auth.uid()));
