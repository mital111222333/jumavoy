-- 21.12: what the assistant learned from the owner's own corrections of the visit reports (team-bot, learn.ts; CRM «Отчёты агентов»).
-- Only adds one new table: nothing existing is touched, and the bot works without it.
create table if not exists public.team_words (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null default 'word' check (kind in ('word', 'hint')), -- word: always replaced; hint: the AI is told, it decides by the voice
  wrong text not null check (char_length(btrim(wrong)) between 2 and 80),
  good text not null check (char_length(btrim(good)) between 2 and 80),
  key text generated always as (lower(btrim(wrong))) stored,
  report_id bigint, client text not null default '',
  created_at timestamptz not null default now(),
  unique (owner_id, key)
);
alter table public.team_words enable row level security;
revoke all on public.team_words from anon, authenticated;
grant select, delete on public.team_words to authenticated;
grant insert (kind, wrong, good) on public.team_words to authenticated;
drop policy if exists tw_read on public.team_words;
create policy tw_read on public.team_words for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists tw_delete on public.team_words;
create policy tw_delete on public.team_words for delete to authenticated using (owner_id = (select auth.uid()));
drop policy if exists tw_insert on public.team_words;
create policy tw_insert on public.team_words for insert to authenticated
  with check (owner_id = (select auth.uid()) and public.my_role() in ('admin', 'rop', 'supervisor'));
