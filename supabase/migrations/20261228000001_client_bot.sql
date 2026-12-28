-- client-bot: JUMAVOY for MITAL's clients (a separate Telegram bot, function client-bot).
-- Only the function (service key) reads and writes these tables; nobody reaches them from a browser.

-- a Telegram chat of a client: language and what the bot is waiting for
create table if not exists public.client_chats (
  chat_id bigint primary key,
  tg_name text not null default '',
  lang text not null default 'uz' check (lang in ('uz', 'ru')),
  state jsonb not null default '{}'::jsonb,
  unknown_told boolean not null default false,
  created_at timestamptz not null default now()
);
-- chat ↔ client of LINKO (by the phone number Telegram confirmed). One chat may own several shops.
-- pending = several clients share this number: nothing is shown until the agent or the owner confirms
create table if not exists public.client_links (
  id bigint generated always as identity primary key,
  chat_id bigint not null references public.client_chats (chat_id) on delete cascade,
  phone text not null,
  client text not null,
  status text not null default 'pending' check (status in ('pending', 'active', 'off')),
  remind boolean not null default false, -- the owner switches reminders on client by client
  muted boolean not null default false,  -- the client asked not to be reminded
  created_at timestamptz not null default now(),
  asked_at timestamptz not null default now(), -- when the agent was asked to confirm
  escalated_at timestamptz,                    -- when the owner was told that nobody confirmed
  decided_by bigint,
  decided_at timestamptz,
  unique (chat_id, client)
);
create index if not exists client_links_phone_idx on public.client_links (phone);
-- what a client asked for: an order, a promise to pay, «I have paid», a question for the agent
create table if not exists public.client_requests (
  id bigint generated always as identity primary key,
  chat_id bigint not null references public.client_chats (chat_id) on delete cascade,
  link_id bigint not null references public.client_links (id) on delete cascade,
  client text not null,
  kind text not null check (kind in ('order', 'promise', 'paid', 'call')),
  text text not null,
  status text not null default 'new' check (status in ('new', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  handled_by bigint,
  handled_at timestamptz,
  escalated_at timestamptz
);
create index if not exists client_requests_new_idx on public.client_requests (created_at) where status = 'new';
create index if not exists client_requests_link_idx on public.client_requests (link_id, created_at desc);
create index if not exists client_requests_chat_idx on public.client_requests (chat_id, created_at desc);
-- payment reminders: at most one a day per chat and client
create table if not exists public.client_reminders (
  id bigint generated always as identity primary key,
  chat_id bigint not null references public.client_chats (chat_id) on delete cascade,
  link_id bigint not null references public.client_links (id) on delete cascade,
  client text not null,
  day date not null,
  late numeric(14,2) not null default 0,
  today numeric(14,2) not null default 0,
  tomorrow numeric(14,2) not null default 0,
  status text not null default 'wait' check (status in ('wait', 'sending', 'sent', 'skipped', 'failed')),
  note text not null default '',
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (chat_id, client, day)
);
create index if not exists client_reminders_link_idx on public.client_reminders (link_id, day desc);
-- the conversation, so that the owner can check what the bot told a client
create table if not exists public.client_messages (
  id bigint generated always as identity primary key,
  chat_id bigint not null,
  role text not null check (role in ('user', 'bot')),
  text text not null,
  created_at timestamptz not null default now()
);
create index if not exists client_messages_chat_idx on public.client_messages (chat_id, id desc);
-- AI requests per client per day
create table if not exists public.client_usage (
  day date not null,
  chat_id bigint not null,
  requests integer not null default 0,
  primary key (day, chat_id)
);

alter table public.client_chats enable row level security;
alter table public.client_links enable row level security;
alter table public.client_requests enable row level security;
alter table public.client_reminders enable row level security;
alter table public.client_messages enable row level security;
alter table public.client_usage enable row level security;
revoke all on public.client_chats, public.client_links, public.client_requests, public.client_reminders, public.client_messages, public.client_usage from anon, authenticated;

create or replace function public.client_usage_add(p_day date, p_chat bigint)
returns integer language sql set search_path = '' as $$
  insert into public.client_usage as u (day, chat_id, requests) values (p_day, p_chat, 1)
  on conflict (day, chat_id) do update set requests = u.requests + 1
  returning requests;
$$;
revoke execute on function public.client_usage_add(date, bigint) from public, anon, authenticated;
grant execute on function public.client_usage_add(date, bigint) to service_role;

-- the schedule password lives only in Vault (as for team-bot)
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'client_bot_cron') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'client_bot_cron', 'client-bot: password of the every-minute schedule');
  end if;
end $$;
create or replace function public.client_cron_check(p text)
returns boolean language sql security definer set search_path = '' as $$
  select coalesce(p <> '' and p = (select decrypted_secret from vault.decrypted_secrets where name = 'client_bot_cron'), false);
$$;
revoke execute on function public.client_cron_check(text) from public, anon, authenticated;
grant execute on function public.client_cron_check(text) to service_role;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'client-bot-tick') then perform cron.unschedule('client-bot-tick'); end if;
end $$;
select cron.schedule('client-bot-tick', '* * * * *', $$
  select net.http_post(
    url := 'https://oxchgcfyzszemqlvdjjr.supabase.co/functions/v1/client-bot?cron=1',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-client-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'client_bot_cron')),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
$$);
