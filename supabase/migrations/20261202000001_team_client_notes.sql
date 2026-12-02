-- Досье клиента (02.12.2026, этап 2 «второго мозга» агента). Отчёты после визитов (team_visit_reports) team-bot хранит полгода,
-- а досье — постоянная короткая память о клиенте: кто хозяин, что берёт, какие машины обслуживает, как платит, чьё масло стоит,
-- на что реагирует. После каждого отчёта ИИ переписывает досье с учётом нового визита. Одна строка = один клиент (общая для
-- агентов: клиент перешёл к другому агенту — память осталась). Пишет только функция team-bot (service key); CRM может читать.
create table if not exists public.team_client_notes (
  client text primary key,                 -- имя клиента в CRM (или как место назвал GPS, если в CRM не нашлось)
  notes text not null default '',          -- досье по-узбекски (латиница), до ~900 символов
  visits integer not null default 0,       -- сколько отчётов вошло в досье
  last_day date,                           -- день последнего визита, вошедшего в досье
  last_user uuid,                          -- агент, чей отчёт был последним
  updated_at timestamptz not null default now()
);
alter table public.team_client_notes enable row level security;
revoke all on public.team_client_notes from anon, authenticated;
grant select on public.team_client_notes to authenticated;
drop policy if exists team_client_notes_read on public.team_client_notes;
create policy team_client_notes_read on public.team_client_notes for select to authenticated using (public.is_manager());
notify pgrst, 'reload schema';
