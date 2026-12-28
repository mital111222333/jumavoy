// client-bot: what every part of it uses — settings, the database, Telegram, the clients of the cabinets, the owner.
// deno-lint-ignore-file no-explicit-any
export const env = (k: string, d = '') => String((globalThis as any).Deno?.env.get(k) || '').replace(/[\s\u200b-\u200f\u2060\ufeff]+/g, ' ').trim().replace(/^["']+|["']+$/g, '') || d;
export const num = (k: string, d: number) => { const v = Number(env(k)); return Number.isFinite(v) && v > 0 ? v : d; };
export const redact = (s: any) => String(s ?? '').replace(/bot\d+:[\w-]{20,}/g, 'bot***').replace(/AIza[\w-]{30,}/g, 'AIza***');
export const token = () => env('CLIENT_TG_TOKEN');
// a person, never a group (a group id is negative): the owner's buttons are checked by the id of who presses
export const ownerChat = () => [env('CLIENT_OWNER_CHAT'), env('TEAM_REPORT_CHAT'), ...env('ALLOWED_USERS').split(/[,\s]+/)].map(Number).find(x => x > 0) || 0;
export const n = (v: any) => Number(v) || 0;
export const r2 = (v: number) => Math.round(v * 100) / 100;
export const q = encodeURIComponent;
export const cut = (s: any, k: number) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, k);
export const addDays = (d: string, k: number) => new Date(Date.parse(d + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);
export const phone9 = (p: any) => { const d = String(p ?? '').replace(/\D/g, ''); return d.length >= 9 ? d.slice(-9) : ''; };
let CLOCK = () => new Date();
export const _setClock = (f: () => Date) => { CLOCK = f; }; // tests only
export const ago = (ms: number) => new Date(CLOCK().getTime() - ms).toISOString();
export function local(d = CLOCK()) {
  const p: Record<string, string> = {};
  for (const x of new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tashkent', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' }).formatToParts(d)) p[x.type] = x.value;
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, h: +p.hour, min: +p.minute, wd: p.weekday };
}

// ───────────── network ─────────────
export async function fetchT(url: string, init: RequestInit = {}, ms = 15000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...init, signal: c.signal }); } finally { clearTimeout(t); }
}
export async function sb(path: string, o: { method?: string; body?: any; prefer?: string } = {}): Promise<any> {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  if (!key.startsWith('sb_')) headers.Authorization = 'Bearer ' + key;
  if (o.prefer) headers.Prefer = o.prefer;
  const r = await fetchT(`${env('SUPABASE_URL')}/rest/v1/${path}`, { method: o.method || 'GET', headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const t = await r.text();
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}
export const patch = async (path: string, body: any): Promise<any[]> => (await sb(path, { method: 'PATCH', body, prefer: 'return=representation' })) || [];
export const one = async (path: string): Promise<any> => (await sb(path))?.[0] || null;
export async function tg(method: string, params: any): Promise<any> {
  try {
    const r = await fetchT(`https://api.telegram.org/bot${token()}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params) }, 30000);
    const j = await r.json().catch(() => ({ ok: false }));
    if (!j.ok) console.warn('telegram', method, r.status, String(j.description || '').slice(0, 160));
    return j;
  } catch (e) { console.warn('telegram', method, redact((e as Error).message)); return { ok: false }; }
}
export const log = (chat_id: number, role: 'user' | 'bot', text: string) => sb('client_messages', { method: 'POST', body: { chat_id, role, text: String(text).slice(0, 4000) } }).catch(e => console.warn('log', redact((e as Error).message)));
export async function say(chat: number, text: string, kb?: any): Promise<boolean> {
  const r = await tg('sendMessage', { chat_id: chat, text: text.slice(0, 4000), disable_web_page_preview: true, ...(kb ? { reply_markup: kb } : {}) });
  if (r.ok) await log(chat, 'bot', text);
  return !!r.ok;
}
export type Btn = [string, string];
export const ikb = (...rows: Btn[][]) => ({ inline_keyboard: rows.map(r => r.map(([text, callback_data]) => ({ text, callback_data }))) });

// ───────────── the clients of the cabinets ─────────────
export type Known = { client: string; phone: string; agent_id: string; agent: string; c: any; data_at: string; updated_at: string };
let IDX: { at: number; v: Known[] } | null = null;
export const _resetCore = () => { IDX = null; }; // tests only
export async function known(fresh = false): Promise<Known[]> {
  if (!fresh && IDX && Date.now() - IDX.at < 60e3) return IDX.v;
  const rows = (await sb('agent_cabinets?select=agent_id,updated_at,agent:data->>agent,data_at:data->>data_at,clients:data->clients')) || [];
  const v: Known[] = rows.flatMap((r: any) => (Array.isArray(r.clients) ? r.clients : []).filter((c: any) => c?.name).map((c: any) => (
    { client: c.name, phone: phone9(c.phone), agent_id: r.agent_id, agent: r.agent || '', c, data_at: String(r.data_at || '').slice(0, 10), updated_at: r.updated_at })));
  IDX = { at: Date.now(), v }; return v;
}
// the client of a link, checked again on every read: exactly one client has this name AND this number
export async function clientOf(link: any, fresh = false): Promise<Known | null> {
  const hit = (await known(fresh)).filter(k => k.client === link.client && k.phone && k.phone === link.phone);
  return hit.length === 1 ? hit[0] : null;
}
export const nowMs = () => CLOCK().getTime();
export const nowIso = () => CLOCK().toISOString();
// an agent = a chat linked in the agents' JUMAVOY with an active agent login (a private chat id is the same for every bot)
export async function agentOf(chat: number): Promise<string | null> {
  const r = await one(`team_users?chat_id=eq.${chat}&select=user_id,profiles(role,is_active)`);
  return r?.profiles?.role === 'agent' && r.profiles.is_active === true ? r.user_id : null;
}
export async function ownerSay(text: string, kb?: any): Promise<number> {
  const o = ownerChat(), r = o ? await tg('sendMessage', { chat_id: o, text: text.slice(0, 4000), disable_web_page_preview: true, ...(kb ? { reply_markup: kb } : {}) }) : { ok: false };
  if (!r.ok) console.warn('the owner did not get a message (has the owner pressed Start in this bot?)');
  return r.ok ? n(r.result?.message_id) || 1 : 0;
}
export const linksOf = async (chat: number): Promise<any[]> => (await sb(`client_links?chat_id=eq.${chat}&status=eq.active&select=*&order=id`)) || [];
export const activeLinks = async (): Promise<any[]> => (await sb('client_links?status=eq.active&select=*&order=id')) || [];
// the Mini App
export const APP = () => env('CLIENT_APP_URL', 'https://mital111222333.github.io/jumavoy/client.html');
export const openApp = (text: string, to = '') => ({ inline_keyboard: [[{ text, web_app: { url: APP() + (to ? `?to=${to}` : '') } }]] });
export async function setting(key: string, d: any) { return (await one(`client_settings?key=eq.${key}&select=value`))?.value ?? d; }
