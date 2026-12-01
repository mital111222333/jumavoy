-- Утренний отчёт агента (01.12.2026): team-bot утром задаёт агенту вопросы о вчерашнем дне, агент отвечает голосовым,
-- ИИ раскладывает ответ на визиты, обещания оплат, конкурентов, проблемы и план на сегодня, код сверяет это с CRM
-- (LINKO) и присылает руководителю карточку в его JUMAVOY. Одна строка = один агент за одно утро.
create table if not exists public.team_reports (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  chat_id bigint not null,
  agent text not null default '',
  day date not null,                 -- утро, когда задан отчёт
  about date not null,               -- рабочий день, о котором отчёт (вчера; в понедельник — суббота)
  status text not null default 'asked' check (status in ('asked', 'open', 'done', 'missed', 'off')),
  transcript text not null default '', -- всё, что агент ответил (голос уже расшифрован), по порядку
  data jsonb not null default '{}',  -- разбор ИИ: visits, promises, competitors, problems, requests, plan, said, missing, summary
  data_len integer not null default 0, -- длина transcript, по которой сделан data (поздний разбор не затирает более полный)
  facts jsonb not null default '{}', -- цифры CRM за тот день на момент вопроса
  followups integer not null default 0,
  asked_at timestamptz not null default now(),
  reminded_at timestamptz,
  done_at timestamptz,
  owner_sent_at timestamptz,
  unique (user_id, day)
);
create index if not exists team_reports_day_idx on public.team_reports (day, status);
create index if not exists team_reports_about_idx on public.team_reports (about);

alter table public.team_reports enable row level security; -- no policies: service role only
revoke all on public.team_reports from anon, authenticated;

-- ответы приходят несколькими голосовыми подряд: дописываем атомарно, чтобы два одновременных не потеряли друг друга
create or replace function public.team_report_append(p_id bigint, p_text text)
returns text language sql set search_path = '' as $$
  update public.team_reports
     set transcript = case when transcript = '' then p_text else transcript || E'\n' || p_text end,
         status = case when status in ('asked', 'missed') then 'open' else status end
   where id = p_id
  returning transcript;
$$;
revoke execute on function public.team_report_append(bigint, text) from public, anon, authenticated;
grant execute on function public.team_report_append(bigint, text) to service_role;
