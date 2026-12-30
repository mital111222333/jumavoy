-- 🔐 the owner's safe: ciphertext only (AES-GCM inside ai-bot); the key is born in Vault and is read only by service_role
create table if not exists public.safe_items (
  id bigint generated always as identity primary key,
  chat_id bigint not null,
  data text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists safe_items_chat_idx on public.safe_items (chat_id);
alter table public.safe_items enable row level security;
revoke all on public.safe_items from anon, authenticated;

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'jumavoy_safe_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'base64'), 'jumavoy_safe_key', 'JUMAVOY: key of safe_items (AES-GCM, used only inside ai-bot)');
  end if;
end $$;

create or replace function public.safe_key() returns text language sql stable security definer set search_path = '' as
$$ select decrypted_secret from vault.decrypted_secrets where name = 'jumavoy_safe_key' limit 1 $$;
revoke all on function public.safe_key() from public, anon, authenticated;
grant execute on function public.safe_key() to service_role;
