-- client-bot, step 2 (29.12.2026): the clients' Mini App — payments a client confirms himself, «I have paid», the owner's chat with
-- clients, promotions, broadcasts. As before only the function (service key) touches these tables; the CRM goes through the function.

alter table public.client_links alter column remind set default true; -- reminders are on by default (the client can mute them)
alter table public.client_links add column if not exists lost_at timestamptz;  -- the client's name / number changed in LINKO (told once)
alter table public.client_links add column if not exists app_at timestamptz;   -- last time he opened the app
alter table public.client_reminders add column if not exists soon numeric(14,2) not null default 0; -- due in 3 days
alter table public.client_requests add column if not exists items jsonb;       -- the basket of an order

-- one payment the client is asked about = one or several LINKO payments made one after another (dollars and sums apart)
create table if not exists public.client_receipts (
  id bigint generated always as identity primary key,
  client text not null,
  agent text not null default '',
  amount numeric(14,2) not null,              -- USD, as in LINKO
  parts jsonb not null default '[]'::jsonb,   -- [{ usd, uzs|null }]
  paid_at timestamp not null,                 -- Tashkent time, as in LINKO
  status text not null default 'wait' check (status in ('wait', 'ok', 'bad', 'changed', 'closed')),
  claimed numeric(16,2),                      -- what the client says he gave
  claimed_cur text check (claimed_cur in ('USD', 'UZS')),
  was numeric(14,2),                          -- the sum before LINKO was edited
  note text not null default '',
  asked integer not null default 0,           -- how many chats got the question
  answered_by bigint,
  answered_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists client_receipts_client_idx on public.client_receipts (client, paid_at desc);
create index if not exists client_receipts_open_idx on public.client_receipts (status) where status in ('wait', 'bad', 'changed');
-- LINKO payments already seen: a payment edited or deleted later is noticed
create table if not exists public.client_pays (
  id bigint primary key,                      -- the LINKO payment id
  receipt_id bigint not null references public.client_receipts (id) on delete cascade,
  client text not null,
  amount numeric(14,2) not null,
  paid_at timestamp not null,
  missed text,                                -- the LINKO snapshot in which it was first missing
  gone boolean not null default false
);
create index if not exists client_pays_receipt_idx on public.client_pays (receipt_id);
-- «I have paid»: catches money that never got into LINKO
create table if not exists public.client_claims (
  id bigint generated always as identity primary key,
  chat_id bigint not null references public.client_chats (chat_id) on delete cascade,
  client text not null,
  amount numeric(16,2),
  cur text not null default 'USD' check (cur in ('USD', 'UZS')),
  whom text not null default 'agent' check (whom in ('agent', 'boss', 'card')),
  note text not null default '',
  status text not null default 'new' check (status in ('new', 'matched', 'closed')),
  receipt_id bigint references public.client_receipts (id) on delete set null,
  late_told boolean not null default false,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists client_claims_open_idx on public.client_claims (client) where status = 'new';
create index if not exists client_claims_chat_idx on public.client_claims (chat_id);
create index if not exists client_claims_receipt_idx on public.client_claims (receipt_id);
-- invoices a client was told about
create table if not exists public.client_invoices (
  order_id bigint primary key,
  client text not null,
  told_at timestamptz not null default now()
);
-- the owner's chat with clients
create table if not exists public.client_talk (
  id bigint generated always as identity primary key,
  chat_id bigint not null references public.client_chats (chat_id) on delete cascade,
  client text not null default '',
  who text not null check (who in ('client', 'boss')),
  kind text not null default 'msg' check (kind in ('msg', 'complaint', 'cast')),
  text text not null,
  owner_msg bigint,                           -- the owner's Telegram message: his reply to it goes back to the client
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists client_talk_chat_idx on public.client_talk (chat_id, id desc);
create index if not exists client_talk_owner_idx on public.client_talk (owner_msg) where owner_msg is not null;
create table if not exists public.client_promos (
  id bigint generated always as identity primary key,
  title text not null default '',
  text text not null default '',
  image text not null default '',             -- path in the bucket client-media
  until date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.client_casts (
  id bigint generated always as identity primary key,
  text text not null default '',
  promo_id bigint references public.client_promos (id) on delete set null,
  audience text not null default '',
  total integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists client_casts_promo_idx on public.client_casts (promo_id);
create table if not exists public.client_cast_to (
  cast_id bigint not null references public.client_casts (id) on delete cascade,
  chat_id bigint not null references public.client_chats (chat_id) on delete cascade,
  status text not null default 'wait' check (status in ('wait', 'sending', 'sent', 'failed')),
  primary key (cast_id, chat_id)
);
create index if not exists client_cast_wait_idx on public.client_cast_to (cast_id) where status = 'wait';
create index if not exists client_cast_chat_idx on public.client_cast_to (chat_id);
create table if not exists public.client_settings (key text primary key, value jsonb not null);
insert into public.client_settings (key, value) values ('remind_auto', 'true'::jsonb) on conflict (key) do nothing;
-- who may open «Бот клиентов» in the CRM
insert into public.client_settings (key, value)
  select 'bosses', coalesce(jsonb_agg(id), '[]'::jsonb) from public.profiles where is_active and login in ('saidbonur405', 'saidbonur')
  on conflict (key) do nothing;

do $$
declare t text;
begin
  foreach t in array array['client_receipts', 'client_pays', 'client_claims', 'client_invoices', 'client_talk', 'client_promos', 'client_casts', 'client_cast_to', 'client_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- pictures of promotions: anyone with the address may look, only the function writes
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('client-media', 'client-media', true, 3145728, array['image/jpeg', 'image/png', 'image/webp']) on conflict (id) do nothing;
