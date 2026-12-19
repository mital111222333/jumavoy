-- 19.12.2026 (владелец): рабочий день агента в JUMAVOY — от «Начать день» до «Итога дня».
--   1. team_shifts — день агента: начал, маршрут, у какого клиента сейчас, закончил, итог, подтвердил ли агент и руководитель.
--   2. team_visit_reports — отчёт о визите теперь проходит два подтверждения: агент читает готовый отчёт и подтверждает (status
--      'review' → 'done'), потом руководитель (owner_state: new → ok, или back — вернуть агенту с замечанием).
--   3. client_prices — цены В МАГАЗИНЕ клиента: каждое масло (конкурентов и наше), почём клиент ПОКУПАЕТ и почём ПРОДАЁТ.
--      Старые цены не стираются: действующая — последняя по дате, остальные — история.
--   4. kb_pending.report_id — сведения из отчёта привязаны к визиту: одно «Подтвердить» руководителя подтверждает их все.
-- Пишет функция team-bot (service key); решения — только через visit_review / shift_review. Повторный запуск безопасен.

-- ───────────── 1. День агента ─────────────
create table if not exists public.team_shifts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  supervisor_id uuid,
  owner_id uuid,
  agent text not null default '',
  chat_id bigint,
  day date not null,
  status text not null default 'active' check (status in ('active', 'review', 'done', 'auto')), -- auto: закрыт ночью без подтверждения
  started_at timestamptz not null default now(),
  start_by text not null default 'button' check (start_by in ('button', 'gps')),  -- gps: кнопку не нажал, первый визит увидел GPS
  route jsonb not null default '[]'::jsonb,        -- клиенты маршрута по порядку
  cur_client text,                                 -- к кому едет / у кого сейчас
  cur_route boolean,                               -- по маршруту или вне его
  ask_after timestamptz,                           -- раньше этого времени не спрашивать «день закончен?»
  asked_at timestamptz,                            -- когда спросили
  ended_at timestamptz,
  data jsonb not null default '{}'::jsonb,         -- итог дня (см. team-bot/shift.ts)
  confirmed_at timestamptz,                        -- подтвердил агент
  owner_state text check (owner_state in ('new', 'ok')),
  owner_at timestamptz,
  unique (user_id, day)
);
create index if not exists team_shifts_day_idx on public.team_shifts (day);
alter table public.team_shifts enable row level security;
revoke all on public.team_shifts from anon, authenticated;
grant select on public.team_shifts to authenticated;
drop policy if exists ts_read on public.team_shifts;
create policy ts_read on public.team_shifts for select to authenticated
  using (public.is_manager() or supervisor_id = (select auth.uid()) or owner_id = (select auth.uid()));

-- ───────────── 2. Два подтверждения визита ─────────────
alter table public.team_visit_reports drop constraint if exists team_visit_reports_status_check;
alter table public.team_visit_reports add constraint team_visit_reports_status_check
  check (status in ('asked', 'open', 'review', 'done', 'skipped', 'absent', 'missed'));
alter table public.team_visit_reports add column if not exists review_at timestamptz;     -- когда готовый отчёт показан агенту
alter table public.team_visit_reports add column if not exists agent_ok_at timestamptz;   -- когда агент подтвердил
alter table public.team_visit_reports add column if not exists owner_state text;          -- null — по-старому, new / ok / back
alter table public.team_visit_reports add column if not exists owner_note text not null default '';
alter table public.team_visit_reports add column if not exists owner_at timestamptz;
alter table public.team_visit_reports add column if not exists owner_told timestamptz;    -- бот передал агенту замечание
alter table public.team_visit_reports drop constraint if exists team_visit_reports_owner_state_check;
alter table public.team_visit_reports add constraint team_visit_reports_owner_state_check check (owner_state in ('new', 'ok', 'back'));
create index if not exists team_visit_reports_owner_idx on public.team_visit_reports (done_at desc) where owner_state = 'new';
create index if not exists team_visit_reports_back_idx on public.team_visit_reports (owner_at) where owner_state = 'back' and owner_told is null;

-- ───────────── 3. Цены в магазине клиента ─────────────
create table if not exists public.client_prices (
  id bigint generated always as identity primary key,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  user_id uuid not null,                          -- агент
  supervisor_id uuid,
  agent text not null default '',
  report_id bigint,                               -- team_visit_reports.id
  day date not null,
  client text not null,                           -- имя в CRM, если нашлось
  region text not null default '',
  ours boolean not null default false,            -- наш товар (Mitanol, Golden Booster, Liman, DELPIN, ECO FILTER, MATTEX)
  brand text not null check (length(brand) between 1 and 120),
  product text not null default '',
  pack text not null default '',                  -- 1L / 4L / 208L …
  per text not null default 'pack' check (per in ('l', 'pack')), -- цена за литр или за упаковку
  buy numeric check (buy >= 0),                   -- почём клиент покупает
  sell numeric check (sell >= 0),                 -- почём продаёт в магазине
  currency text not null default 'UZS' check (currency in ('UZS', 'USD')),            -- валюта закупки
  sell_currency text not null default 'UZS' check (sell_currency in ('UZS', 'USD')),  -- валюта продажи
  supplier text not null default '',              -- у кого покупает
  terms text not null default '',                 -- отсрочка, бонус, акция
  stock text not null default '',                 -- остаток у клиента
  top boolean not null default false,             -- продаётся лучше всего
  vs jsonb,                                       -- против нас на день отчёта: {ours, our_l, rival_l, pct} / для нашего — {item, price} по прайсу
  pkey text not null default '',                  -- бренд|товар|фасовка|за что, без пробелов и регистра: одна позиция = один ключ
  status text not null default 'new' check (status in ('new', 'ok', 'no')), -- new: подтвердил агент, ждёт руководителя
  created_at timestamptz not null default now()
);
create index if not exists client_prices_client_idx on public.client_prices (client, day desc);
create index if not exists client_prices_owner_idx on public.client_prices (owner_id, day desc) where status <> 'no';
create index if not exists client_prices_report_idx on public.client_prices (report_id);
alter table public.client_prices enable row level security;
revoke all on public.client_prices from anon, authenticated;
grant select on public.client_prices to authenticated;
drop policy if exists cp_read on public.client_prices;
create policy cp_read on public.client_prices for select to authenticated
  using (public.is_manager() or owner_id = (select auth.uid()) or supervisor_id = (select auth.uid()));

-- ───────────── 4. Одно подтверждение на весь визит ─────────────
alter table public.kb_pending add column if not exists report_id bigint;
create index if not exists kb_pending_report_idx on public.kb_pending (report_id) where status = 'new';

-- общее ядро. Наружу не выдаётся, вызывают две функции ниже.
create or replace function public.visit_review_core(p_id bigint, p_ok boolean, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v public.team_visit_reports; k record; saved int := 0;
begin
  select * into v from public.team_visit_reports where id = p_id for update;
  if not found then raise exception 'not found'; end if;
  if v.owner_state is distinct from 'new' then
    return jsonb_build_object('status', coalesce(v.owner_state, v.status), 'client', coalesce(v.crm_client, v.client), 'agent', v.agent, 'already', true);
  end if;
  if p_ok then
    for k in select id from public.kb_pending where report_id = p_id and status = 'new' order by id loop
      perform public.kb_review(k.id, true); saved := saved + 1;
    end loop;
    update public.client_prices set status = 'ok' where report_id = p_id and status = 'new';
    update public.team_visit_reports set owner_state = 'ok', owner_note = '', owner_at = now() where id = p_id;
  else
    -- вернули агенту: то, что ждало проверки, снимается — после исправления агент подтвердит заново
    update public.kb_pending set status = 'auto' where report_id = p_id and status = 'new';
    delete from public.client_prices where report_id = p_id and status = 'new';
    update public.team_visit_reports set owner_state = 'back', owner_note = left(coalesce(p_note, ''), 1000), owner_at = now(), owner_told = null, status = 'review' where id = p_id;
  end if;
  return jsonb_build_object('status', case when p_ok then 'ok' else 'back' end, 'saved', saved, 'client', coalesce(v.crm_client, v.client), 'agent', v.agent);
end $$;
revoke all on function public.visit_review_core(bigint, boolean, text) from public, anon, authenticated, service_role;

-- из CRM: под своим логином. База принадлежит владельцу CRM: подтверждает он (или РОП / админ), как и kb_review
create or replace function public.visit_review(p_id bigint, p_ok boolean, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  if not public.is_manager() and not exists (select 1 from public.team_visit_reports r join public.agent_cabinets c on c.agent_id = r.user_id
      where r.id = p_id and c.updated_by = (select auth.uid())) then raise exception 'forbidden'; end if;
  return public.visit_review_core(p_id, p_ok, p_note);
end $$;
revoke all on function public.visit_review(bigint, boolean, text) from public, anon;
grant execute on function public.visit_review(bigint, boolean, text) to authenticated;

-- из JUMAVOY владельца (кнопка в Telegram; бот сам проверяет, что нажал владелец): от имени владельца базы этого агента
create or replace function public.visit_review_bot(p_id bigint, p_ok boolean, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  select c.updated_by into o from public.team_visit_reports r join public.agent_cabinets c on c.agent_id = r.user_id where r.id = p_id;
  if o is null then raise exception 'not found'; end if;
  perform set_config('request.jwt.claim.sub', o::text, true);
  return public.visit_review_core(p_id, p_ok, p_note);
end $$;
revoke all on function public.visit_review_bot(bigint, boolean, text) from public, anon, authenticated;
grant execute on function public.visit_review_bot(bigint, boolean, text) to service_role;

-- итог дня: руководитель прочитал и принял
create or replace function public.shift_review(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  update public.team_shifts set owner_state = 'ok', owner_at = now()
   where id = p_id and (public.is_manager() or supervisor_id = (select auth.uid()) or owner_id = (select auth.uid()));
  if not found then raise exception 'forbidden'; end if;
end $$;
revoke all on function public.shift_review(bigint) from public, anon;
grant execute on function public.shift_review(bigint) to authenticated;

notify pgrst, 'reload schema';
