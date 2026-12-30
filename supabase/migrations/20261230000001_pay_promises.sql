-- 30.12.2026: the promises to pay — from the agents' visit reports and told to JUMAVOY in words — with what was really paid since
-- (agent_cabinets: LINKO cash + card). Read only by the bots (service role).
create table if not exists public.pay_promises (
  id bigint generated always as identity primary key,
  user_id uuid,                                -- the agent of the client (profiles.id)
  agent text not null default '',
  client text not null,
  day date not null default ((now() at time zone 'Asia/Tashkent')::date),  -- when it was promised
  date text not null check (date ~ '^\d{4}-\d{2}-\d{2}$'),                  -- the day of the payment
  amount numeric, currency text not null default 'USD', note text not null default '',
  src text not null default 'agent' check (src in ('agent', 'owner')),
  created_at timestamptz not null default now()
);
create index if not exists pay_promises_date_idx on public.pay_promises (date);
alter table public.pay_promises enable row level security;
revoke all on public.pay_promises from anon, authenticated;

create or replace view public.pay_promise_state with (security_invoker = on) as
with src as (
  select 'v' || r.id as key, r.user_id, r.agent, r.day, coalesce(r.crm_client, r.client) as client,
    case when jsonb_typeof(r.data->'payment'->'promise_amount') = 'number' then (r.data->'payment'->>'promise_amount')::numeric end as amount,
    coalesce(nullif(r.data->'payment'->>'currency', ''), 'USD') as currency, r.data->'payment'->>'promise_date' as date,
    coalesce(r.ended_at, r.asked_at) as at
  from public.team_visit_reports r
  where r.status in ('open', 'review', 'done') and r.day >= current_date - 60 and r.data->'payment'->>'promise_date' ~ '^\d{4}-\d{2}-\d{2}$'
  union all
  select 'p' || p.id, p.user_id, p.agent, p.day, p.client, p.amount, p.currency, p.date, p.created_at from public.pay_promises p where p.day >= current_date - 90
)
select s.key, s.user_id, s.agent, s.day, s.client, s.amount, s.currency, s.date, s.at, c.debt, c.phone, p.paid, p.last_paid
from src s
left join public.agent_cabinets a on a.agent_id = s.user_id
left join lateral (select (x->>'debt')::numeric as debt, x->>'phone' as phone
  from jsonb_array_elements(case when jsonb_typeof(a.data->'clients') = 'array' then a.data->'clients' else '[]'::jsonb end) x where x->>'name' = s.client limit 1) c on true
left join lateral (select sum((y->>'s')::numeric) as paid, max(y->>'d') as last_paid
  from jsonb_array_elements(case when jsonb_typeof(a.data->'cards'->s.client->'pay') = 'array' then a.data->'cards'->s.client->'pay' else '[]'::jsonb end) y
  -- the money taken in that same visit is not the promised rest («$500 bugun, qolgani 30-kuni»); a promise for the same day counts from the visit on
  where y->>'d' > s.day::text or (y->>'d' = s.day::text and s.date = s.day::text and (coalesce(y->>'t', '') = '' or y->>'t' > to_char(s.at at time zone 'Asia/Tashkent', 'HH24:MI')))) p on true;
revoke all on public.pay_promise_state from anon, authenticated;
