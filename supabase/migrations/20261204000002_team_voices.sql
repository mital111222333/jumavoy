-- 04.12.2026: the agent's own voice next to the recognised text of a report.
-- The audio itself stays in Telegram (0 bytes here): each report keeps only the Telegram file_id of every voice
-- in voices = [{ "t": "08:41", "fid": "<file_id>", "sec": 37 }]. MitalCRM plays it through team-bot?act=voice,
-- which reads the row WITH the viewer's own login (RLS decides who may listen) and streams the OGG from Telegram.
alter table public.team_reports       add column if not exists voices jsonb not null default '[]'::jsonb;
alter table public.team_visit_reports add column if not exists voices jsonb not null default '[]'::jsonb;

-- append one voice atomically (two voices in a row must not overwrite each other); service role only
create or replace function public.team_voice_add(p_kind text, p_id bigint, p_voice jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  if p_kind = 'rep' then
    update public.team_reports set voices = coalesce(voices, '[]'::jsonb) || jsonb_build_array(p_voice) where id = p_id;
  elsif p_kind = 'vr' then
    update public.team_visit_reports set voices = coalesce(voices, '[]'::jsonb) || jsonb_build_array(p_voice) where id = p_id;
  end if;
end;
$$;
revoke execute on function public.team_voice_add(text, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.team_voice_add(text, bigint, jsonb) to service_role;
