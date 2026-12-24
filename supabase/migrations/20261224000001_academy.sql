-- MITAL Academy (https://mital111222333.github.io/academy/): its old database is gone, so it lives here now.
-- Nobody of the academy gets into auth.users / profiles: a newcomer has no rights in the CRM at all. Every table is closed to
-- clients (RLS on, no policies, no grants); the site talks only to the function team-bot/academy (academy.ts).
create table if not exists public.academy_users (
  id uuid primary key default gen_random_uuid(),
  tg_id bigint not null unique,
  full_name text not null default '',
  named boolean not null default false,          -- he has confirmed the name himself (it is printed on the certificate)
  phone text not null default '',
  username text not null default '',
  role text not null default 'agent' check (role in ('agent', 'admin')),
  created_at timestamptz not null default now(),
  last_seen timestamptz
);
create table if not exists public.academy_logins (
  code text primary key,                         -- goes to Telegram in the link
  poll_hash text not null unique,                -- sha-256 of the secret only the browser knows
  tg_id bigint,
  user_id uuid references public.academy_users (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists academy_logins_tg_idx on public.academy_logins (tg_id);
create table if not exists public.academy_sessions (
  token_hash text primary key,
  user_id uuid not null references public.academy_users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists academy_sessions_user_idx on public.academy_sessions (user_id);
create table if not exists public.academy_progress (
  user_id uuid not null references public.academy_users (id) on delete cascade,
  lesson_id text not null,
  score int, total int,
  passed boolean not null default false,
  task_done boolean not null default false,
  attempts int not null default 0,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create table if not exists public.academy_exams (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.academy_users (id) on delete cascade,
  cid text not null,                             -- made by the browser: a repeated send is not a second attempt
  score int not null, total int not null, percent int not null, passed boolean not null,
  duration_sec int, by_module jsonb, wrong jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, cid)
);
create table if not exists public.academy_videos (
  lesson_id text primary key, url text not null, updated_at timestamptz not null default now()
);
create table if not exists public.academy_content (
  key text primary key, data jsonb not null, updated_at timestamptz not null default now(),
  updated_by uuid references public.academy_users (id) on delete set null
);
create table if not exists public.academy_content_history (
  id bigint generated always as identity primary key,
  key text not null, data jsonb not null, note text,
  saved_at timestamptz not null default now(),
  saved_by uuid references public.academy_users (id) on delete set null
);
create index if not exists academy_history_idx on public.academy_content_history (saved_at desc);
create index if not exists academy_history_by_idx on public.academy_content_history (saved_by);
create index if not exists academy_content_by_idx on public.academy_content (updated_by);
create index if not exists academy_logins_user_idx on public.academy_logins (user_id);

do $$ declare t text; begin
  foreach t in array array['academy_users','academy_logins','academy_sessions','academy_progress','academy_exams','academy_videos','academy_content','academy_content_history'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;
revoke all on sequence public.academy_exams_id_seq, public.academy_content_history_id_seq from anon, authenticated;

-- pictures of the lessons: anyone may see them by the link, only the function writes
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('academy-media', 'academy-media', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
-- The leader is set by hand, never «the first one who came»:
--   insert into public.academy_users (tg_id, role) values (<Telegram id>, 'admin') on conflict (tg_id) do update set role = 'admin';
