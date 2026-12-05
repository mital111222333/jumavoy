-- 05.12.2026 (владелец): «Заявки клиентов».
-- Каждый агент в день минимум от 3 клиентов своего маршрута узнаёт, что именно клиент хочет купить и по какой цене
-- («Golden Booster 5W-30 4л — хочет по $20, по прайсу $29,32»). Агент говорит это голосом в отчёте после визита; team-bot
-- вынимает заявку (товар, сколько, желаемая цена) и кладёт сюда, нашу цену по прайсу ставит код. Руководитель в CRM
-- («Отчёт и план» → «⭐ Заявки») одобряет (можно со своей ценой) или отказывает с ответом — бот сразу пишет агенту, и агент продаёт.
-- Видят: РОП и админ — всё, супервайзер — своих агентов, владелец CRM агента — его заявки, агент — только свои.
-- Пишет функция team-bot (service key); решение — только через want_decide. Повторный запуск безопасен.
create table if not exists public.client_wants (
  id bigint generated always as identity primary key,
  user_id uuid not null,                       -- агент (profiles.id)
  supervisor_id uuid,
  owner_id uuid,                               -- владелец CRM, публикующий кабинет агента
  agent text not null default '',
  chat_id bigint,                              -- чат агента в JUMAVOY (куда сообщить решение)
  report_id bigint,                            -- team_visit_reports.id, откуда заявка
  day date not null,
  client text not null default '',
  product text not null default '',            -- что хочет: масло / товар, как назвал агент
  qty text not null default '',                -- сколько: «2 коробки», «10 шт»
  want_price numeric,                          -- по какой цене хочет клиент
  currency text not null default 'USD',
  our_price numeric,                           -- наш прайс за ту же позицию (код, по price.ts), если нашёлся однозначно
  our_item text not null default '',           -- позиция прайса, к которой привязана наша цена
  note text not null default '',               -- условия: отсрочка, бонус, почему такая цена (у конкурента дешевле…)
  status text not null default 'new' check (status in ('new', 'ok', 'no')),
  ok_price numeric,                            -- одобренная цена (если руководитель дал свою)
  answer text not null default '',             -- ответ руководителя агенту
  decided_by uuid,
  decided_at timestamptz,
  told_at timestamptz,                         -- когда бот сообщил агенту решение
  created_at timestamptz not null default now()
);
create index if not exists client_wants_day_idx on public.client_wants (day);
create index if not exists client_wants_user_idx on public.client_wants (user_id, day);
create index if not exists client_wants_new_idx on public.client_wants (created_at desc) where status = 'new';
create index if not exists client_wants_tell_idx on public.client_wants (decided_at) where status <> 'new' and told_at is null;
alter table public.client_wants enable row level security;
revoke all on public.client_wants from anon, authenticated;
grant select on public.client_wants to authenticated;
drop policy if exists cw_read on public.client_wants;
create policy cw_read on public.client_wants for select to authenticated
  using (public.is_manager() or supervisor_id = (select auth.uid()) or owner_id = (select auth.uid()) or user_id = (select auth.uid()));

-- одобрить (p_ok = true, можно со своей ценой p_price) или отказать (p_ok = false); p_answer — что сказать агенту.
-- Решение можно поменять: told_at сбрасывается, бот сообщит агенту новое решение.
create or replace function public.want_decide(p_id bigint, p_ok boolean, p_answer text default '', p_price numeric default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare w public.client_wants;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  select * into w from public.client_wants where id = p_id for update;
  if not found then raise exception 'not found'; end if;
  if not (public.is_manager() or w.supervisor_id = (select auth.uid()) or w.owner_id = (select auth.uid())) then raise exception 'forbidden'; end if;
  update public.client_wants set status = case when p_ok then 'ok' else 'no' end, ok_price = case when p_ok then p_price else null end,
    answer = left(coalesce(p_answer, ''), 500), decided_by = (select auth.uid()), decided_at = now(), told_at = null
  where id = p_id;
  return jsonb_build_object('status', case when p_ok then 'ok' else 'no' end);
end $$;
revoke all on function public.want_decide(bigint, boolean, text, numeric) from public, anon;
grant execute on function public.want_decide(bigint, boolean, text, numeric) to authenticated;

-- агент видит свои отчёты за день (итог периода в кабинете агента)
drop policy if exists tdr_read on public.team_day_reports;
create policy tdr_read on public.team_day_reports for select to authenticated
  using (public.is_manager() or supervisor_id = (select auth.uid()) or owner_id = (select auth.uid()) or user_id = (select auth.uid()));

notify pgrst, 'reload schema';
