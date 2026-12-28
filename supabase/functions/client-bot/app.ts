// client-bot: the Mini App of a client (?api=app — signed by Telegram's initData) and the CRM section «Бот клиентов» (?api=crm —
// the login of MitalCRM, only people listed in client_settings.bosses).
// deno-lint-ignore-file no-explicit-any
import { PRICE, PRICE_DATES } from '../team-bot/price.ts';
import { activeLinks, addDays, ago, clientOf, cut, env, fetchT, type Known, known, linksOf, local, n, nowIso, nowMs, one, openApp, ownerChat, patch, r2, redact, say, sb, setting, tg, token } from './core.ts';
import { invoice, linko, moneyOf, nm, paysOf } from './linko.ts';
import { addClaim, answerReceipt } from './pays.ts';
import { answerRequest, closeReceipt, decideLink, OFF, sendRequest } from './index.ts';
import { T } from './texts.ts';

const t = T.uz, q = encodeURIComponent;
export const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function hmac(key: BufferSource, text: string) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, new TextEncoder().encode(text));
}
// Telegram's signature of the Mini App → the id of the person, 0 = not signed / older than a day
export async function whoIs(init: string): Promise<number> {
  const p = new URLSearchParams(init), hash = p.get('hash') || ''; p.delete('hash');
  if (!token() || !/^[0-9a-f]{64}$/.test(hash)) return 0;
  const text = [...p].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const mine = hex(await hmac(await hmac(new TextEncoder().encode('WebAppData'), token()), text));
  let d = 0; for (let i = 0; i < 64; i++) d |= mine.charCodeAt(i) ^ hash.charCodeAt(i);
  if (d || nowMs() / 1000 - n(p.get('auth_date')) > 86400) return 0;
  try { return n(JSON.parse(p.get('user') || '{}').id); } catch { return 0; }
}
export const mediaUrl = (path: string) => path ? `${env('SUPABASE_URL')}/storage/v1/object/public/client-media/${path}` : '';
const GROUPS: Record<string, string> = { motor: 'Motor moyi', diesel: 'Dizel', atf: 'Avtomat karobka', gear: 'Mexanika', antifreeze: 'Antifriz', 'oil filter': 'Moy filtri', 'air filter': 'Havo filtri' };
export const priceList = () => PRICE.filter(p => !OFF.includes(p.brand)).map((p, id) => ({ id, brand: p.brand, group: GROUPS[p.group] || p.group, name: p.name, spec: p.spec.replace('совместимо', 'mos').replace('вариатор', 'variator').replace('робот', 'robot').replace('антифриз', 'antifriz'), pack: p.pack, price: p.price, box: p.box, d: PRICE_DATES[p.brand] || '' }));

// a message for the owner; his reply to it (in Telegram or in the CRM) goes back to the client
export async function toOwnerTalk(chat: number, links: any[], text: string, kind: 'msg' | 'complaint', copy = 0): Promise<boolean> {
  const client = links.map(l => l.client).join(', '), head = `${kind === 'complaint' ? '🚨 Жалоба клиента' : '💬 Клиент пишет'}\n🏪 ${client}`;
  const k = links[0] ? await clientOf(links[0]).catch(() => null) : null, foot = `${k ? `Агент: ${k.agent}\n` : ''}Ответьте на это сообщение, и клиент получит ответ.`;
  const o = ownerChat(), body = `${head}\n\n${text}\n\n${foot}`;
  const r = !o ? { ok: false } : copy ? await tg('copyMessage', { chat_id: o, from_chat_id: chat, message_id: copy, caption: body.slice(0, 1000) }) : await tg('sendMessage', { chat_id: o, text: body.slice(0, 4000) });
  await sb('client_talk', { method: 'POST', body: { chat_id: chat, client, who: 'client', kind, text: text.slice(0, 3000), owner_msg: r.ok ? n(r.result?.message_id) || null : null } });
  return true; // it is kept in the CRM even if Telegram failed
}
const talkOf = async (chat: number, k = 60) => ((await sb(`client_talk?chat_id=eq.${chat}&select=id,who,kind,text,created_at,read_at&order=id.desc&limit=${k}`)) || []).reverse();
const promosNow = async () => ((await sb(`client_promos?active=is.true&select=*&order=id.desc&limit=30`)) || []).filter((p: any) => !p.until || p.until >= local().date).map((p: any) => ({ id: p.id, title: p.title, text: p.text, until: p.until, image: mediaUrl(p.image) }));

async function shop(k: Known, link: any) {
  const D = await linko(), m = await moneyOf(k, D);
  const rs: any[] = (await sb(`client_receipts?client=eq.${q(k.client)}&select=id,agent,amount,parts,paid_at,status,claimed,claimed_cur,was&order=paid_at.desc&limit=60`)) || [];
  const ids = rs.length ? (await sb(`client_pays?receipt_id=in.(${rs.map(r => r.id).join(',')})&select=id`)) || [] : [], seen = new Set(ids.map((x: any) => n(x.id)));
  const pays = [...rs.filter(r => n(r.amount) > 0 || r.status !== 'closed').map(r => ({ rid: r.id, at: String(r.paid_at).slice(0, 16), usd: n(r.amount), parts: r.parts, agent: r.agent, st: r.status, claimed: r.claimed, cur: r.claimed_cur })),
    ...paysOf(D, new Set([nm(k.client)])).filter(p => !seen.has(p.id)).map(p => ({ rid: 0, at: p.at.slice(0, 16), usd: p.usd, parts: [{ usd: p.usd, uzs: p.uzs }], agent: p.agent, st: '' }))].sort((a, b) => b.at.localeCompare(a.at));
  const claims = (await sb(`client_claims?client=eq.${q(k.client)}&status=eq.new&select=id,amount,cur,whom,created_at&order=id.desc&limit=10`)) || [];
  return { link: link?.id || 0, client: k.client, agent: k.agent, phone: k.phone, debt: m.debt, late: m.promise > local().date ? 0 : m.late, today: m.today, tomorrow: m.tomorrow, next: m.next, lastPay: m.lastPay, promise: m.promise > local().date ? m.promise : '', at: m.at,
    orders: m.orders.slice(0, 80).map(o => ({ id: o.id, d: o.d, s: o.s, left: o.left, due: o.parts.filter(p => p.u > 0.5)[0]?.d || '', st: o.status })), pays, claims, muted: !!link?.muted };
}
async function boot(chat: number, as: string) {
  const boss = chat === ownerChat(), links = as && boss ? [] : await linksOf(chat);
  let shops: any[] = [];
  if (as && boss) { const k = (await known()).find(x => x.client === as); if (k) shops = [await shop(k, null)]; }
  else shops = (await Promise.all(links.map(async l => { const k = await clientOf(l); return k ? shop(k, l) : { link: l.id, client: l.client, lost: true }; })));
  const all = boss && !shops.length ? (await known()).map(k => k.client).sort() : undefined;
  if (links.length) await patch(`client_links?chat_id=eq.${chat}&status=eq.active`, { app_at: nowIso() });
  const waits = !links.length && !boss ? !!await one(`client_links?chat_id=eq.${chat}&status=eq.pending&select=id&limit=1`) : false;
  return { ok: true, day: local().date, view: !!as && boss, all, waits, shops, ...(shops.length ? { promos: await promosNow(), price: priceList(), talk: as ? [] : await talkOf(chat) } : {}) };
}
export async function appApi(req: Request): Promise<Response> {
  if (req.method !== 'POST') return reply({ error: 'POST' }, 405);
  try {
    const b = await req.json().catch(() => ({})), chat = await whoIs(String(b.init || ''));
    if (!chat) return reply({ error: 'auth' }, 401);
    const boss = chat === ownerChat(), as = boss ? String(b.as || '') : '';
    if (b.act === 'boot') return reply(await boot(chat, as));
    const links = await linksOf(chat);
    if (b.act === 'invoice') {
      const D = await linko(), names = as ? [as] : links.map(l => l.client);
      for (const l of as ? [null] : links) {
        const k = l ? await clientOf(l) : (await known()).find(x => x.client === as); if (!k || !names.includes(k.client)) continue;
        const o = (await moneyOf(k, D)).orders.find(o => o.id === String(b.id)); if (o) return reply({ ok: true, client: k.client, agent: k.agent, ...await invoice(D, o) });
      }
      return reply({ error: 'none' }, 404);
    }
    if (as) return reply({ error: 'view' }, 403); // the owner only looks
    const l = links.find(x => x.id === n(b.link));
    if (b.act === 'receipt') {
      const v = b.yes ? null : money(b); if (!b.yes && !v) return reply({ error: 'sum' }, 400);
      const r = await answerReceipt(chat, Math.trunc(n(b.id)), !!b.yes, v, cut(b.note, 500)); return reply({ ok: r !== 'no', r }, r === 'no' ? 404 : 200);
    }
    if (!links.length) return reply({ error: 'link' }, 403);
    if (b.act === 'talk') {
      const text = String(b.text || '').trim().slice(0, 2000); if (!text) return reply({ error: 'text' }, 400);
      const many = (await sb(`client_talk?chat_id=eq.${chat}&who=eq.client&created_at=gte.${q(ago(36e5))}&select=id`)) || []; if (many.length >= 30) return reply({ error: 'many' }, 429);
      await toOwnerTalk(chat, links, text, b.kind === 'complaint' ? 'complaint' : 'msg'); return reply({ ok: true, talk: await talkOf(chat) });
    }
    if (!l) return reply({ error: 'link' }, 403);
    if (!await clientOf(l)) return reply({ error: 'lost' }, 403);
    if (b.act === 'paid') {
      const v = money(b); if (!v) return reply({ error: 'sum' }, 400);
      const many = (await sb(`client_claims?chat_id=eq.${chat}&created_at=gte.${q(ago(36e5))}&select=id`)) || []; if (many.length >= 10) return reply({ error: 'many' }, 429);
      return reply({ ok: true, r: await addClaim(chat, l.client, v, ['agent', 'boss', 'card'].includes(b.whom) ? b.whom : 'agent', cut(b.note, 500)) });
    }
    if (b.act === 'order') {
      const list = priceList(), items = (Array.isArray(b.items) ? b.items : []).slice(0, 60).map((i: any) => ({ p: list.find(p => p.name === i.name && p.pack === i.pack), qty: Math.trunc(n(i.qty)) })).filter((i: any) => i.p && i.qty > 0 && i.qty <= 100000);
      if (!items.length) return reply({ error: 'items' }, 400);
      const sum = r2(items.reduce((s: number, i: any) => s + i.qty * i.p.price, 0));
      const text = [...items.map((i: any) => `• ${i.p.name} ${i.p.pack} — ${i.qty} dona${i.p.box > 1 && i.qty % i.p.box === 0 ? ` (${i.qty / i.p.box} karobka)` : ''}`), '', `Prays bo'yicha: $${sum}`, ...(b.note ? [`Izoh: ${cut(b.note, 300)}`] : [])].join('\n');
      const err = await sendRequest(chat, l, 'order', text, items.map((i: any) => ({ name: i.p.name, pack: i.p.pack, qty: i.qty, price: i.p.price })));
      return err ? reply({ error: 'say', text: err }, 400) : reply({ ok: true });
    }
    if (b.act === 'mute') { await patch(`client_links?id=eq.${l.id}`, { muted: !!b.on }); return reply({ ok: true }); }
    return reply({ error: 'act' }, 400);
  } catch (e) { console.error('app', redact((e as Error).message)); return reply({ error: 'server' }, 500); }
}
function money(b: any): { v: number; cur: 'USD' | 'UZS' } | null { const v = r2(Number(b.sum)); return v > 0 && v < 1e10 ? { v, cur: b.cur === 'UZS' ? 'UZS' : 'USD' } : null; }

// ───────────── broadcasts ─────────────
export const cityOf = (client: string) => client.trim().split(/\s+/)[0] || '';
async function audience(f: any): Promise<number[]> {
  const links = await activeLinks(), kind = String(f?.kind || 'all'), v = String(f?.value || ''), out = new Set<number>();
  const D = kind === 'debt' ? await linko() : null, edge = addDays(local().date, -30);
  for (const l of links) {
    if (kind === 'all') { out.add(l.chat_id); continue; }
    if (kind === 'client') { if (l.client === v) out.add(l.chat_id); continue; }
    const k = await clientOf(l); if (!k) continue;
    const yes = kind === 'city' ? cityOf(k.client) === v : kind === 'agent' ? k.agent === v : kind === 'debt' ? (await moneyOf(k, D!)).late > 1 : kind === 'sleep' ? !!k.c.lastBuy && String(k.c.lastBuy).slice(0, 10) < edge : false;
    if (yes) out.add(l.chat_id);
  }
  return [...out];
}
export async function sendCasts(): Promise<number> {
  const rows: any[] = (await sb('client_cast_to?status=eq.wait&select=cast_id,chat_id&order=cast_id&limit=100')) || []; if (!rows.length) return 0;
  const cast = new Map<number, any>(); let made = 0;
  for (const r of rows) {
    if (!cast.has(r.cast_id)) { const c = await one(`client_casts?id=eq.${r.cast_id}&select=*`), p = c?.promo_id ? await one(`client_promos?id=eq.${c.promo_id}&select=*`) : null; cast.set(r.cast_id, { ...c, image: mediaUrl(p?.image || '') }); }
    const c = cast.get(r.cast_id), at = `client_cast_to?cast_id=eq.${r.cast_id}&chat_id=eq.${r.chat_id}`;
    const [mine] = await patch(`${at}&status=eq.wait`, { status: 'sending' }); if (!mine) continue;
    const kb = openApp(t.open, c.promo_id ? 'promo' : 'talk');
    const long = String(c.text).length > 1000;
    let ok = c.image ? !!(await tg('sendPhoto', { chat_id: r.chat_id, photo: c.image, ...(c.text && !long ? { caption: c.text } : {}), ...(long ? {} : { reply_markup: kb }) })).ok : false;
    if (!c.image || long || !ok) ok = c.text ? await say(r.chat_id, c.text, kb) : ok;
    await patch(at, { status: ok ? 'sent' : 'failed' });
    if (ok) { made++; await sb('client_talk', { method: 'POST', body: { chat_id: r.chat_id, who: 'boss', kind: 'cast', text: c.text || '🖼' } }); }
    if (rows.length > 20) await new Promise(f => setTimeout(f, 50)); // Telegram: up to 30 messages a second
  }
  return made;
}

// ───────────── the CRM ─────────────
async function crmUser(req: Request): Promise<string> {
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); if (!jwt) return '';
  const r = await fetchT(`${env('SUPABASE_URL')}/auth/v1/user`, { headers: { apikey: env('SUPABASE_SERVICE_ROLE_KEY'), Authorization: 'Bearer ' + jwt } });
  const id = r.ok ? String((await r.json())?.id || '') : (await r.body?.cancel(), ''); if (!id) return '';
  const who = await one(`profiles?id=eq.${q(id)}&is_active=is.true&select=id`), list = await setting('bosses', []);
  return who && Array.isArray(list) && list.includes(id) ? id : '';
}
let ME = '';
async function crmHome() {
  const [links, receipts, claims, requests, talk, promos, casts, reminders] = await Promise.all([
    sb('client_links?status=neq.off&select=*&order=client&limit=1000'), sb('client_receipts?select=*&order=id.desc&limit=300'), sb('client_claims?select=*&order=id.desc&limit=200'),
    sb('client_requests?select=id,chat_id,client,kind,text,status,created_at,handled_at&order=id.desc&limit=200'), sb('client_talk?kind=neq.cast&select=id,chat_id,client,who,kind,text,created_at,read_at&order=id.desc&limit=400'),
    sb('client_promos?select=*&order=id.desc&limit=60'), sb('client_casts?select=*&order=id.desc&limit=30'), sb('client_reminders?select=client,day,status,late,today,tomorrow,soon&order=id.desc&limit=60')]);
  const chats: any[] = links?.length || talk?.length ? (await sb('client_chats?select=chat_id,tg_name&limit=2000')) || [] : [], tgName = new Map(chats.map(c => [c.chat_id, c.tg_name]));
  const to: any[] = casts?.length ? (await sb(`client_cast_to?cast_id=in.(${casts.map((c: any) => c.id).join(',')})&select=cast_id,status&limit=10000`)) || [] : [];
  const all = await known(), D = await linko().catch(() => null);
  if (!ME) ME = (await tg('getMe', {})).result?.username || '';
  return { ok: true, bot: ME, at: D?.at || '', auto: await setting('remind_auto', true) === true,
    clients: all.map(k => ({ client: k.client, agent: k.agent, phone: k.phone, city: cityOf(k.client), debt: D?.bal?.has(nm(k.client)) ? r2(-D.bal.get(nm(k.client))!) : r2(n(k.c.debt)), lastBuy: String(k.c.lastBuy || '').slice(0, 10) })),
    links: (links || []).map((l: any) => ({ id: l.id, chat: l.chat_id, client: l.client, phone: l.phone, st: l.status, remind: l.remind, muted: l.muted, lost: !!l.lost_at, app_at: l.app_at, at: l.created_at, tg: tgName.get(l.chat_id) || '' })),
    receipts, claims, requests, talk, promos: (promos || []).map((p: any) => ({ ...p, url: mediaUrl(p.image) })), reminders,
    casts: (casts || []).map((c: any) => { const x = to.filter(r => r.cast_id === c.id); return { ...c, sent: x.filter(r => r.status === 'sent').length, failed: x.filter(r => r.status === 'failed').length }; }) };
}
async function upload(data: string): Promise<string> {
  const m = data.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/); if (!m || m[2].length > 4e6) throw new Error('picture');
  const path = `${crypto.randomUUID()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`, key = env('SUPABASE_SERVICE_ROLE_KEY');
  const r = await fetchT(`${env('SUPABASE_URL')}/storage/v1/object/client-media/${path}`, { method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': `image/${m[1]}` }, body: Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)) }, 30000);
  if (!r.ok) throw new Error('storage ' + r.status); await r.body?.cancel(); return path;
}
export async function crmApi(req: Request): Promise<Response> {
  if (req.method !== 'POST') return reply({ error: 'POST' }, 405);
  try {
    if (!await crmUser(req)) return reply({ error: 'Этот раздел открыт только руководителю' }, 403);
    const b = await req.json().catch(() => ({})), id = Math.trunc(n(b.id)), boss = ownerChat();
    switch (b.act) {
      case 'home': return reply(await crmHome());
      case 'close': return reply({ ok: await closeReceipt(id, cut(b.note, 500)) });
      case 'closeClaim': { const [c] = await patch(`client_claims?id=eq.${id}&status=eq.new`, { status: 'closed', closed_at: nowIso() }); return reply({ ok: !!c }); }
      case 'request': return reply({ ok: true, text: await answerRequest(id, !!b.yes, boss) });
      case 'link': return reply({ ok: true, text: await decideLink(id, !!b.yes, boss) });
      case 'off': await patch(`client_links?id=eq.${id}`, { status: 'off', decided_by: boss, decided_at: nowIso() }); return reply({ ok: true });
      case 'remind': await patch(`client_links?id=eq.${id}`, { remind: !!b.on }); return reply({ ok: true });
      case 'auto': await patch('client_settings?key=eq.remind_auto', { value: !!b.on }); return reply({ ok: true });
      case 'read': await patch(`client_talk?chat_id=eq.${Math.trunc(n(b.chat))}&who=eq.client&read_at=is.null`, { read_at: nowIso() }); return reply({ ok: true });
      case 'say': {
        const chat = Math.trunc(n(b.chat)), text = String(b.text || '').trim().slice(0, 3000); if (!text || !await one(`client_chats?chat_id=eq.${chat}&select=chat_id`)) return reply({ error: 'Нет текста или клиента' }, 400);
        if (!await say(chat, `${t.fromBoss}\n${text}`, openApp(t.open, 'talk'))) return reply({ error: 'Не доставлено: клиент закрыл бота' }, 400);
        await sb('client_talk', { method: 'POST', body: { chat_id: chat, client: (await linksOf(chat)).map(l => l.client).join(', '), who: 'boss', text } });
        await patch(`client_talk?chat_id=eq.${chat}&who=eq.client&read_at=is.null`, { read_at: nowIso() }); return reply({ ok: true });
      }
      case 'audience': return reply({ ok: true, n: (await audience(b.to)).length });
      case 'cast': {
        const text = String(b.text || '').trim().slice(0, 3500), promo = b.promo ? await one(`client_promos?id=eq.${Math.trunc(n(b.promo))}&select=id`) : null; if (!text && !promo) return reply({ error: 'Напишите текст' }, 400);
        const to = await audience(b.to); if (!to.length) return reply({ error: 'В этой группе нет подключённых клиентов' }, 400);
        const [c] = await sb('client_casts', { method: 'POST', prefer: 'return=representation', body: { text, promo_id: promo?.id ?? null, audience: cut(b.label, 80), total: to.length } });
        await sb('client_cast_to', { method: 'POST', body: to.map(chat_id => ({ cast_id: c.id, chat_id })) });
        if (to.length <= 20) await sendCasts(); // a few — at once; many — the schedule sends them, a hundred a minute
        return reply({ ok: true, n: to.length });
      }
      case 'promo': {
        const image = b.data ? await upload(String(b.data)) : undefined, body: any = { title: cut(b.title, 120), text: String(b.text || '').trim().slice(0, 2000), until: /^\d{4}-\d{2}-\d{2}$/.test(b.until || '') ? b.until : null, ...(image ? { image } : {}) };
        if (id) { await patch(`client_promos?id=eq.${id}`, body); return reply({ ok: true, id }); }
        if (!image && !body.title) return reply({ error: 'Добавьте картинку или название' }, 400);
        const [p] = await sb('client_promos', { method: 'POST', prefer: 'return=representation', body }); return reply({ ok: true, id: p.id });
      }
      case 'promoOn': await patch(`client_promos?id=eq.${id}`, { active: !!b.on }); return reply({ ok: true });
    }
    return reply({ error: 'act' }, 400);
  } catch (e) { console.error('crm', redact((e as Error).message)); return reply({ error: 'Ошибка сервера, попробуйте ещё раз' }, 500); }
}
