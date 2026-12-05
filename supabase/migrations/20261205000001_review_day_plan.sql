-- 05.12.2026 (владелец): три вещи.
--   1. kb_pending — «На проверке». Всё, что агенты приносят ассистенту (факты о клиенте, конкуренты, фото, досье клиента от ИИ),
--      больше НЕ пишется сразу в базу клиентов / «Конкуренты». team-bot кладёт это сюда; владелец (или РОП / админ) в CRM
--      подтверждает как есть, исправляет или отклоняет. Только подтверждённое попадает в ai_client_info / competitor_info /
--      kb_photos / team_client_notes — функцией kb_review (одна транзакция; «было → стало» через replaced_by, как раньше).
--   2. team_day_reports — готовый отчёт за вчера по каждому агенту (к 9:00): у кого был, что говорил, заказ, оплата, долг,
--      остатки, о чём договорились, конкуренты, кого из маршрута пропустил. Собирает team-bot из отчётов после визитов, LINKO
--      и кабинета агента. Утренний отчёт агентов (вопросы в 8:30) больше не нужен — бот его не спрашивает.
--   3. team_day_plans — план агента на сегодня (8:50): маршрут, по каждому клиенту долг, о чём договаривались, что спросить и
--      предложить, с кого начать. Тот же план, что агент получил в JUMAVOY, — владелец видит его в CRM.
-- Видят: супервайзер — своих агентов, РОП и админ — всех; владелец базы — свою очередь проверки. Агенты — нет.
-- Пишет только функция team-bot (service key); CRM подтверждает через kb_review. Повторный запуск безопасен.

-- ───────────── 1. На проверке ─────────────
create table if not exists public.kb_pending (
  id bigint generated always as identity primary key,
  owner_id uuid not null references public.profiles (id) on delete cascade,   -- чья база (владелец CRM агента)
  kind text not null check (kind in ('fact', 'rival', 'photo', 'dossier')),
  client text not null default '',
  agent text not null default '',
  user_id uuid,                                                                -- агент
  day date not null default current_date,
  src text not null default '',                                                -- откуда: visit / report / photo
  row jsonb not null,                                                          -- что предлагается записать (строка целевой таблицы)
  old_ids bigint[] not null default '{}',                                      -- какие текущие записи она заменит (было → стало)
  prev text,                                                                   -- досье: прежний текст; факт/конкурент: прежнее значение
  status text not null default 'new' check (status in ('new', 'ok', 'edited', 'no', 'auto')), -- auto: агент потом сказал новее
  target_id bigint,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists kb_pending_new_idx on public.kb_pending (owner_id, created_at desc) where status = 'new';
create index if not exists kb_pending_day_idx on public.kb_pending (day);
alter table public.kb_pending enable row level security;
revoke all on public.kb_pending from anon, authenticated;
grant select on public.kb_pending to authenticated;
drop policy if exists kq_read on public.kb_pending;
create policy kq_read on public.kb_pending for select to authenticated using (owner_id = (select auth.uid()) or public.is_manager());

-- подтвердить (p_ok = true, можно с исправленной строкой p_row и своим списком заменяемых p_old) или отклонить (p_ok = false)
create or replace function public.kb_review(p_id bigint, p_ok boolean, p_row jsonb default null, p_old bigint[] default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  q public.kb_pending;
  r jsonb;
  tid bigint;
  olds bigint[];
  edited boolean;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  select * into q from public.kb_pending where id = p_id for update;
  if not found then raise exception 'not found'; end if;
  if q.owner_id <> (select auth.uid()) and not public.is_manager() then raise exception 'forbidden'; end if;
  if q.status <> 'new' then return jsonb_build_object('status', q.status, 'target_id', q.target_id); end if;
  if not p_ok then
    update public.kb_pending set status = 'no', reviewed_by = (select auth.uid()), reviewed_at = now() where id = p_id;
    return jsonb_build_object('status', 'no');
  end if;
  r := q.row || coalesce(p_row, '{}'::jsonb);
  edited := p_row is not null and r <> q.row;
  olds := coalesce(p_old, q.old_ids);
  if q.kind = 'fact' then
    insert into public.ai_client_info (owner_id, chat_id, client, crm_client, category, subject, party, side, detail, price, currency, unit, valid_from, valid_to, source)
    values (q.owner_id, nullif(r->>'chat_id', '')::bigint, left(coalesce(nullif(r->>'client', ''), q.client), 200), nullif(r->>'crm_client', ''),
      coalesce(nullif(r->>'category', ''), 'note'), coalesce(r->>'subject', ''), coalesce(r->>'party', ''), coalesce(r->>'side', ''),
      coalesce(r->>'detail', ''), nullif(r->>'price', '')::numeric, case when nullif(r->>'price', '') is null then null else coalesce(nullif(r->>'currency', ''), 'USD') end,
      coalesce(r->>'unit', ''), nullif(r->>'valid_from', '')::date, nullif(r->>'valid_to', '')::date, 'bot')
    returning id into tid;
    update public.ai_client_info set replaced_by = tid where id = any(olds) and owner_id = q.owner_id and replaced_by is null and id <> tid;
  elsif q.kind = 'rival' then
    insert into public.competitor_info (owner_id, brand, product, kind, price, currency, unit, side, detail, region, client, agent, user_id, source, seen_day, valid_to, photo)
    values (q.owner_id, left(r->>'brand', 120), coalesce(r->>'product', ''), coalesce(nullif(r->>'kind', ''), 'note'), nullif(r->>'price', '')::numeric,
      case when nullif(r->>'price', '') is null then null else coalesce(nullif(r->>'currency', ''), 'USD') end, coalesce(r->>'unit', ''),
      case when nullif(r->>'price', '') is null then '' else coalesce(r->>'side', '') end, coalesce(r->>'detail', ''), coalesce(r->>'region', ''),
      coalesce(r->>'client', ''), coalesce(r->>'agent', q.agent), q.user_id, coalesce(nullif(r->>'source', ''), 'agent'),
      coalesce(nullif(r->>'seen_day', '')::date, q.day), nullif(r->>'valid_to', '')::date, nullif(r->>'photo', ''))
    returning id into tid;
    update public.competitor_info set replaced_by = tid where id = any(olds) and owner_id = q.owner_id and replaced_by is null and id <> tid;
  elsif q.kind = 'photo' then
    insert into public.kb_photos (owner_id, kind, client, crm_client, brand, path, caption, agent, user_id, source, day)
    values (q.owner_id, coalesce(nullif(r->>'kind', ''), 'client'), coalesce(r->>'client', ''), nullif(r->>'crm_client', ''), coalesce(r->>'brand', ''),
      r->>'path', coalesce(r->>'caption', ''), coalesce(r->>'agent', q.agent), q.user_id, 'bot', coalesce(nullif(r->>'day', '')::date, q.day))
    on conflict (path) do update set caption = excluded.caption, client = excluded.client, crm_client = excluded.crm_client, brand = excluded.brand
    returning id into tid;
  elsif q.kind = 'dossier' then
    insert into public.team_client_notes (client, notes, visits, last_day, last_user, owner_id, updated_at)
    values (r->>'client', left(coalesce(r->>'notes', ''), 4000), coalesce(nullif(r->>'visits', '')::int, 1), nullif(r->>'last_day', '')::date,
      nullif(r->>'last_user', '')::uuid, q.owner_id, now())
    on conflict (client) do update set notes = excluded.notes, visits = excluded.visits, last_day = excluded.last_day,
      last_user = excluded.last_user, owner_id = excluded.owner_id, updated_at = now();
    -- the client's other names (one client — one dossier): their copies go once the merged one is saved
    delete from public.team_client_notes where client <> (r->>'client')
      and client in (select jsonb_array_elements_text(coalesce(r->'dups', '[]'::jsonb)));
  end if;
  update public.kb_pending set status = case when edited then 'edited' else 'ok' end, row = r, target_id = tid,
    reviewed_by = (select auth.uid()), reviewed_at = now() where id = p_id;
  return jsonb_build_object('status', case when edited then 'edited' else 'ok' end, 'target_id', tid);
end $$;
revoke all on function public.kb_review(bigint, boolean, jsonb, bigint[]) from public, anon;
grant execute on function public.kb_review(bigint, boolean, jsonb, bigint[]) to authenticated;

-- ───────────── 2. Отчёт за вчера · 3. План на сегодня ─────────────
create table if not exists public.team_day_reports (
  id bigint generated always as identity primary key,
  user_id uuid not null,                     -- агент (profiles.id)
  supervisor_id uuid,
  owner_id uuid,                             -- владелец CRM, публикующий кабинет агента
  agent text not null default '',
  day date not null,                         -- рабочий день, о котором отчёт
  data jsonb not null default '{}'::jsonb,   -- итоги + по каждому клиенту (см. team-bot/day.ts)
  built_at timestamptz not null default now(),
  unique (user_id, day)
);
create index if not exists team_day_reports_day_idx on public.team_day_reports (day);
create table if not exists public.team_day_plans (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  supervisor_id uuid,
  owner_id uuid,
  agent text not null default '',
  day date not null,
  chat_id bigint,                            -- куда ушло в Telegram (пусто — агент не подключил ассистента)
  text text not null default '',             -- ровно то, что агент получил (закреплённое сообщение)
  details text not null default '',          -- второе сообщение: сведения по каждому клиенту
  data jsonb not null default '{}'::jsonb,   -- маршрут и строки по клиентам для CRM
  sent_at timestamptz,
  msg_id bigint,
  built_at timestamptz not null default now(),
  unique (user_id, day)
);
create index if not exists team_day_plans_day_idx on public.team_day_plans (day);
alter table public.team_day_reports enable row level security;
alter table public.team_day_plans enable row level security;
revoke all on public.team_day_reports, public.team_day_plans from anon, authenticated;
grant select on public.team_day_reports, public.team_day_plans to authenticated;
drop policy if exists tdr_read on public.team_day_reports;
create policy tdr_read on public.team_day_reports for select to authenticated
  using (public.is_manager() or supervisor_id = (select auth.uid()) or owner_id = (select auth.uid()));
drop policy if exists tdp_read on public.team_day_plans;
create policy tdp_read on public.team_day_plans for select to authenticated
  using (public.is_manager() or supervisor_id = (select auth.uid()) or owner_id = (select auth.uid()));

notify pgrst, 'reload schema';
