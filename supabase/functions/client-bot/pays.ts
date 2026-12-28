// client-bot: every payment is checked by the client himself (owner, 29.12.2026: «заплатил 500, а агент внёс 400»).
//   1. a payment appears in LINKO → the client is asked «is the sum right?»; «no» → the owner knows at once, the agent does not
//   2. «I have paid» of the client → the owner sees it at once, and it is compared with LINKO as soon as a payment comes there
//   3. a payment edited or deleted in LINKO after the client was asked → the owner knows
// LINKO itself is never changed from here.
// deno-lint-ignore-file no-explicit-any
import { activeLinks, ago, type Btn, clientOf, ikb, linksOf, local, n, nowIso, one, openApp, ownerSay, patch, r2, say, sb } from './core.ts';
import { groupPays, linko, type Linko, moneyOf, nm, nowLocal, type Pay, paysOf } from './linko.ts';
import { dm, T, usd, uzs } from './texts.ts';

const t = T.uz;
const q = encodeURIComponent;
export const money = (v: number, cur: string) => cur === 'UZS' ? uzs(v) : usd(v);
export const partsText = (parts: any[]) => parts.length > 1 || parts[0]?.uzs ? parts.map(p => p.uzs ? uzs(p.uzs) : usd(p.usd)).join(' + ') : '';
export const WHOM: Record<string, string> = { agent: 'агенту', boss: 'вам', card: 'на карту / счёт' };

// «500», «500$», «6 100 000», «6.1 mln», «6 mln 100 ming so'm» → the sum and the currency; '' = not understood
export function parseMoney(text: string): { v: number; cur: 'USD' | 'UZS' } | null {
  const s = text.toLowerCase().replace(/[ʻʼ‘’`´]/g, "'").replace(/ /g, ' ');
  const mln = s.match(/(\d+(?:[.,]\d+)?)\s*(mln|million|млн|миллион)/), ming = s.match(/(\d+(?:[.,]\d+)?)\s*(ming|минг|тыс)/), f = (x: string) => Number(x.replace(',', '.'));
  if (mln || ming) return { v: Math.round((mln ? f(mln[1]) * 1e6 : 0) + (ming ? f(ming[1]) * 1e3 : 0)), cur: 'UZS' };
  const m = s.match(/\d{1,3}(?:[ .,]\d{3})+(?:[.,]\d{1,2})?(?!\d)|\d+(?:[.,]\d{1,2})?/); if (!m) return null;
  const v = Number(m[0].replace(/[ .,](?=\d{3}(?!\d))/g, '').replace(',', '.')); if (!(v > 0) || v > 1e10) return null;
  return { v, cur: /\$|dol|долл|usd/.test(s) ? 'USD' : /so'?m|сум|uzs/.test(s) || v >= 50000 ? 'UZS' : 'USD' };
}
// does what the client says agree with LINKO? null — can not be compared (sums against dollars)
export function same(v: number, cur: string, amount: number, parts: any[]): boolean | null {
  if (cur === 'USD') return Math.abs(v - amount) <= 1;
  if (parts.length && parts.every((p: any) => p.uzs)) return Math.abs(v - parts.reduce((s: number, p: any) => s + n(p.uzs), 0)) <= 1000;
  return null;
}

export const receiptText = (r: any, left: number | null) => [t.gotT, '', `🏪 ${r.client}`, `💵 ${usd(n(r.amount))}${partsText(r.parts) ? ` (${partsText(r.parts)})` : ''}`, `🕒 ${dm(String(r.paid_at).slice(0, 10))} ${String(r.paid_at).slice(11, 16)}`,
  ...(r.agent ? [`👤 ${t.taker}: ${r.agent}`] : []), ...(left === null ? [] : [`💰 ${t.left2}: ${usd(Math.max(0, left))}`]), '', t.right].join('\n');
const askButtons = (id: number) => ikb([[t.yesPaid, `vy:${id}`]], [[t.noPaid, `vn:${id}`]]);
const bossButtons = (id: number): Btn[][] => [[['✅ Разобрались', `vc:${id}`]]];

async function chatsOf(client: string) { return (await activeLinks()).filter(l => l.client === client); }

export async function syncPays(): Promise<string> {
  const links = await activeLinks(); if (!links.length) return 'no clients';
  const D = await linko(), today = local().date; if (!D.pays) return 'no payments file';
  const since = new Map<string, string>(); // a client answers only for what came after he joined
  for (const l of links) { const s = new Date(Date.parse(l.created_at) + 5 * 36e5).toISOString().slice(0, 19), k = nm(l.client); if (!since.has(k) || s < since.get(k)!) since.set(k, s); }
  const nameOf = new Map(links.map(l => [nm(l.client), l.client]));
  const pays = paysOf(D, new Set(since.keys())), byId = new Map(pays.map(p => [p.id, p]));
  const old: any[] = (await sb(`client_pays?paid_at=gte.${D.from}&select=*&limit=5000`)) || [], seen = new Set(old.map(o => n(o.id)));
  await checkEdits(D, old, byId, since);

  let made = 0; const now = nowLocal();
  for (const g of groupPays(pays.filter(p => !seen.has(p.id) && p.at >= since.get(nm(p.client))!))) {
    if (Date.parse(now + 'Z') - Date.parse(g[g.length - 1].at + 'Z') < 4 * 6e4) continue; // he may still be typing the second part
    const client = nameOf.get(nm(g[0].client))!, parts = g.map(p => ({ usd: p.usd, uzs: p.uzs })), amount = r2(g.reduce((s, p) => s + p.usd, 0));
    const [r] = await sb('client_receipts', { method: 'POST', prefer: 'return=representation', body: { client, agent: g[0].agent, amount, parts, paid_at: g[0].at } });
    const own: any[] = (await sb('client_pays?on_conflict=id', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=representation', body: g.map(p => ({ id: p.id, receipt_id: r.id, client, amount: p.usd, paid_at: p.at })) })) || [];
    if (own.length !== g.length) { await sb(`client_receipts?id=eq.${r.id}`, { method: 'DELETE' }); continue; } // another tick took them
    made++;
    if (await matchClaim(r)) continue;
    await ask(r, D);
  }
  await lateClaims(today);
  return `payments ${made}`;
}
async function ask(r: any, D: Linko) {
  let asked = 0;
  for (const l of await chatsOf(r.client)) {
    const k = await clientOf(l), m = k ? await moneyOf(k, D) : null;
    if (await say(l.chat_id, receiptText(r, m ? m.debt : null), askButtons(r.id))) asked++;
  }
  await patch(`client_receipts?id=eq.${r.id}`, { asked });
}
// the client said «I have paid» before the agent typed it in
async function matchClaim(r: any): Promise<boolean> {
  const [c] = (await sb(`client_claims?client=eq.${q(r.client)}&status=eq.new&created_at=gte.${q(ago(10 * 864e5))}&select=*&order=id&limit=1`)) || [];
  if (!c || c.amount === null) return false;
  const eq = same(n(c.amount), c.cur, n(r.amount), r.parts); if (eq === null) return false; // the client is asked as usual
  const [mine] = await patch(`client_claims?id=eq.${c.id}&status=eq.new`, { status: 'matched', receipt_id: r.id, closed_at: nowIso() }); if (!mine) return false;
  await patch(`client_receipts?id=eq.${r.id}`, { status: eq ? 'ok' : 'bad', claimed: c.amount, claimed_cur: c.cur, answered_by: c.chat_id, answered_at: nowIso() });
  if (eq) { await say(c.chat_id, t.claimOk(usd(n(r.amount)))); return true; }
  await alarm({ ...r, claimed: c.amount, claimed_cur: c.cur });
  await say(c.chat_id, t.claimBad(money(n(c.amount), c.cur), usd(n(r.amount)))); return true;
}
export const alarm = (r: any) => ownerSay([`🚨 Сумма оплаты не сходится`, '', `🏪 ${r.client}`, `Клиент говорит: ${r.claimed == null ? 'сумма неверная' : money(n(r.claimed), r.claimed_cur || 'USD')}`,
  `В LINKO внесено: ${usd(n(r.amount))}${partsText(r.parts) ? ` (${partsText(r.parts)})` : ''}`, `Внёс: ${r.agent || '—'}, ${dm(String(r.paid_at).slice(0, 10))} ${String(r.paid_at).slice(11, 16)}`,
  ...(r.note ? ['', `«${r.note}»`] : []), '', 'Агенту ничего не отправлено.'].join('\n'), ikb(...bossButtons(r.id)));

async function checkEdits(D: Linko, old: any[], byId: Map<number, Pay>, since: Map<string, string>) {
  for (const o of old) {
    if (o.gone || !since.has(nm(o.client))) continue;
    const p = byId.get(n(o.id));
    if (p && Math.abs(p.usd - n(o.amount)) > 0.01) {
      const [mine] = await patch(`client_pays?id=eq.${o.id}&amount=eq.${o.amount}`, { amount: p.usd, missed: null });
      if (mine) await changed(o, p.usd);
    } else if (p && o.missed) await patch(`client_pays?id=eq.${o.id}`, { missed: null });
    else if (!p && !o.missed) await patch(`client_pays?id=eq.${o.id}`, { missed: D.at });
    else if (!p && o.missed !== D.at) { // missing in two different downloads
      const [mine] = await patch(`client_pays?id=eq.${o.id}&gone=is.false`, { gone: true, amount: 0 });
      if (mine) await changed(o, 0);
    }
  }
}
async function changed(o: any, to: number) {
  const r = await one(`client_receipts?id=eq.${o.receipt_id}&select=*`); if (!r) return;
  const amount = r2(n(r.amount) - n(o.amount) + to);
  await patch(`client_receipts?id=eq.${r.id}`, { status: 'changed', was: r.was ?? r.amount, amount, closed_at: null });
  await ownerSay([`✏️ Оплату в LINKO ${to ? 'изменили' : 'удалили'}`, '', `🏪 ${r.client}`, `Было: ${usd(n(o.amount))}`, `Стало: ${to ? usd(to) : 'оплаты нет'}`, `Внёс: ${r.agent || '—'}, ${dm(String(r.paid_at).slice(0, 10))}`,
    r.status === 'ok' ? 'Клиент уже подтвердил прежнюю сумму.' : 'Клиент сумму ещё не подтверждал.'].join('\n'), ikb(...bossButtons(r.id)));
}

// ───────────── the client answers ─────────────
export async function answerReceipt(chat: number, id: number, yes: boolean, v?: { v: number; cur: string } | null, note = ''): Promise<string> {
  const r = await one(`client_receipts?id=eq.${id}&select=*`), mine = r && (await linksOf(chat)).some(l => l.client === r.client);
  if (!mine) return 'no';
  if (!yes && v && same(v.v, v.cur, n(r.amount), r.parts) === true) yes = true; // the same sum after all
  if (r.status !== 'wait' && !(r.status === 'bad' && (yes || v))) return r.status === 'ok' ? 'already' : 'done';
  if (yes) {
    const [ok] = await patch(`client_receipts?id=eq.${id}&status=in.(wait,bad)`, { status: 'ok', answered_by: chat, answered_at: nowIso() });
    // a claim in other money could not be compared by itself: this answer settles it
    if (ok) for (const c of (await sb(`client_claims?client=eq.${q(r.client)}&status=eq.new&created_at=gte.${q(ago(3 * 864e5))}&select=*`)) || []) if (c.amount === null || same(n(c.amount), c.cur, n(r.amount), r.parts) === null) await patch(`client_claims?id=eq.${c.id}`, { status: 'matched', receipt_id: r.id, closed_at: nowIso() });
    if (ok && r.status === 'bad') await ownerSay(`↩️ ${r.client}: клиент исправился, сумма ${usd(n(r.amount))} верная.`);
    return ok ? 'ok' : 'done';
  }
  const [bad] = await patch(`client_receipts?id=eq.${id}&status=in.(wait,bad)`, { status: 'bad', answered_by: chat, answered_at: nowIso(), ...(v ? { claimed: v.v, claimed_cur: v.cur } : {}), ...(note ? { note } : {}) });
  if (!bad) return 'done';
  await alarm(bad);
  return 'bad';
}
export async function addClaim(chat: number, client: string, v: { v: number; cur: string } | null, whom: string, note: string) {
  // LINKO already has this payment and it waits for his answer → that is the answer
  const waits: any[] = v ? (await sb(`client_receipts?client=eq.${q(client)}&status=eq.wait&select=*&order=id.desc&limit=5`)) || [] : [];
  const hit = waits.find(r => same(v!.v, v!.cur, n(r.amount), r.parts) === true);
  if (hit) { await answerReceipt(chat, hit.id, true); return 'matched'; }
  const dup = await one(`client_claims?chat_id=eq.${chat}&client=eq.${q(client)}&status=eq.new&created_at=gte.${q(ago(12 * 36e5))}&select=*&order=id.desc&limit=1`);
  if (dup && (!v || (n(dup.amount) === v.v && dup.cur === v.cur))) return 'dup';
  const [c] = await sb('client_claims', { method: 'POST', prefer: 'return=representation', body: { chat_id: chat, client, amount: v?.v ?? null, cur: v?.cur || 'USD', whom, note } });
  const got = await ownerSay([`💵 Клиент говорит, что заплатил`, '', `🏪 ${client}`, `Сумма: ${v ? money(v.v, v.cur) : 'не указал'}`, `Кому: ${WHOM[whom] || whom}`, ...(note ? [`«${note}»`] : []), '', 'В LINKO этой оплаты пока нет. Когда появится, сверю сам.'].join('\n'), ikb([['✅ Разобрались', `cc:${c.id}`]]));
  return got ? 'new' : 'saved';
}
// a day has passed and LINKO still has no payment → once more
async function lateClaims(_today: string) {
  for (const c of (await sb(`client_claims?status=eq.new&late_told=is.false&created_at=lt.${q(ago(864e5))}&select=*&limit=20`)) || []) {
    const [mine] = await patch(`client_claims?id=eq.${c.id}&late_told=is.false`, { late_told: true });
    if (mine) await ownerSay(`🚨 Прошли сутки, а оплаты в LINKO нет\n\n🏪 ${c.client}\nКлиент отдал: ${c.amount === null ? 'сумму не указал' : money(n(c.amount), c.cur)} (${WHOM[c.whom]})`, ikb([['✅ Разобрались', `cc:${c.id}`]]));
  }
}
// a new shipped invoice → the client sees what he is said to have taken
export async function syncInvoices(): Promise<number> {
  const links = await activeLinks(); if (!links.length) return 0;
  const D = await linko(), by = new Map<string, any[]>(); for (const l of links) (by.get(nm(l.client)) || by.set(nm(l.client), []).get(nm(l.client))!).push(l);
  const list = D.orders.filter(o => ['3', '5'].includes(String(o.status)) && by.has(nm(o['client.name'])) && n(o.total_price) - n(o.total_return_price) > 0.5 && by.get(nm(o['client.name']))!.some(l => String(o.created_date).slice(0, 19) >= new Date(Date.parse(l.created_at) + 5 * 36e5).toISOString().slice(0, 19)));
  if (!list.length) return 0;
  const told = new Set(((await sb(`client_invoices?order_id=in.(${list.map(o => o.id).join(',')})&select=order_id`)) || []).map((x: any) => n(x.order_id)));
  let made = 0;
  for (const o of list.filter(o => !told.has(n(o.id))).slice(0, 20)) {
    const ls = by.get(nm(o['client.name']))!, [mine] = (await sb('client_invoices?on_conflict=order_id', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=representation', body: { order_id: o.id, client: ls[0].client } })) || [];
    if (!mine) continue;
    for (const l of ls) await say(l.chat_id, t.newInv(l.client, String(o.id), usd(n(o.total_price) - n(o.total_return_price))), openApp(t.see, `inv${o.id}`));
    made++;
  }
  return made;
}
