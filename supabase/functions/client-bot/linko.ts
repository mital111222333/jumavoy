// client-bot: what LINKO says about a client — debt, payment dates, invoices, payments.
// The files are written by the CRM's loader (autolinko.gs) every 5 minutes, with or without an open CRM: mitalcrm-data
//   linko-fast.json  orders, goods, payments since the 16th, the real balance of every client («Баланс на конец»)
//   inst-orders.json every order of 180 days; inst-state.json — what is still open on each order and the agreed parts
//   inst-rules.json  the terms agreed in the CRM (discount, bonus, conditions of a confirmed special offer)
// Payment dates: a contract / a promise / an agreed schedule — as in the CRM; an ordinary invoice — ONE date, 30 days after it
// (owner, 29.12.2026: «30 дней автоматически»).
// deno-lint-ignore-file no-explicit-any
import { openRows } from '../team-bot/debt.ts';
import { addDays, env, fetchT, type Known, local, n, nowMs, num, one, r2 } from './core.ts';

export type Linko = { at: string; from: string; bal: Map<string, number> | null; orders: any[]; items: any[]; pays: any[] | null; ledger: any[]; state: any; rules: any };
export const nm = (s: any) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/[ʻʼ‘’`´]/g, "'").replace(/\s+/g, ' ').trim();
const day = (s: any) => String(s ?? '').slice(0, 10);
const person = (x: any, k = 'user') => [x[k + '.first_name'], x[k + '.second_name']].filter(Boolean).join(' ');

async function gh(path: string): Promise<any> {
  const r = await fetchT(`https://api.github.com/repos/${env('GH_OWNER', 'mital111222333')}/${env('GH_REPO', 'mitalcrm-data')}/contents/${path}`, {
    headers: { Authorization: 'Bearer ' + env('GH_TOKEN').replace(/[^\x21-\x7e]/g, ''), Accept: 'application/vnd.github.raw', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'mital-client-bot' },
  }, 20000);
  if (!r.ok) { await r.body?.cancel(); throw new Error(`GitHub ${r.status}: ${path}`); }
  return path.endsWith('.gz') ? JSON.parse(await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).text()) : r.json();
}
let L0: { at: number; p: Promise<Linko> } | null = null;
const OLD = new Map<string, any[]>();
const CAL = new Map<string, { at: number; v: any }>();
export const _resetLinko = () => { L0 = null; OLD.clear(); CAL.clear(); }; // tests only
export function linko(fresh = false): Promise<Linko> {
  if (L0 && Date.now() - L0.at < (fresh ? 15e3 : 90e3)) return L0.p;
  const p = (async () => {
    const [f, o, s, r] = await Promise.all([gh('linko-fast.json'), gh('inst-orders.json'), gh('inst-state.json'), gh('inst-rules.json')]);
    const d = f?.data || {}, bal = Array.isArray(d.bal) && d.bal.length ? new Map<string, number>() : null;
    if (bal) for (const b of d.bal) bal.set(nm(b.name), n(bal.get(nm(b.name))) + n(b.b));
    return { at: String(f?.at || ''), from: day(f?.from), bal, orders: d.orders || [], items: d.items || [], pays: Array.isArray(d.pays) && !f?.errors?.pays ? d.pays : null, ledger: o?.orders || [], state: s || {}, rules: r?.orders || {} };
  })();
  L0 = { at: Date.now(), p }; p.catch(() => { L0 = null; });
  return p;
}
export const freshMin = (D: Linko) => (nowMs() - Date.parse(D.at)) / 6e4;

// the promises and contract months of this client from his agent's cabinet (they live only in the CRM)
async function calOf(k: Known): Promise<any[]> {
  const hit = CAL.get(k.agent_id);
  let v = hit && Date.now() - hit.at < 120e3 ? hit.v : null;
  if (!v) { v = (await one(`agent_cabinets?agent_id=eq.${k.agent_id}&select=cal:data->cal,long:data->contracts->long`)) || {}; CAL.set(k.agent_id, { at: Date.now(), v }); }
  return [(Array.isArray(v.cal) ? v.cal : []).filter((x: any) => x?.client === k.client), (Array.isArray(v.long) ? v.long : []).filter((x: any) => x?.client === k.client)];
}
export type Part = { d: string; s: number; u: number };
export type Order = { id: string; d: string; s: number; left: number; parts: Part[]; status: string; own: boolean };
// every order of a client, newest first, with what is still open on it
export function ordersOf(D: Linko, client: string, contract = false): Order[] {
  const key = nm(client), st = (D.state?.clients || []).find((c: any) => nm(c.name) === key), days = n(st?.days) || 30;
  const open = new Map<string, any>((st?.orders || []).map((o: any) => [String(o.id), o])), live = new Map<string, any>(D.orders.map(o => [String(o.id), o]));
  const debt = D.bal ? -n(D.bal.get(key)) : n(st?.debt);
  return D.ledger.filter(o => nm(o.c) === key).map(o => {
    const id = String(o.id), w = open.get(id), x = D.rules[id] || {}, s = x.free ? 0 : x.sum != null && x.sum !== '' ? Math.min(n(x.sum), n(o.s)) : n(o.s), left = debt > 0.5 ? Math.min(s, n(w?.left)) : 0;
    let paid = s - left; // the oldest parts are paid first
    const src = w?.own ? (w.parts || []) : contract ? [] : [{ d: addDays(day(o.d), days), s }];
    const parts = src.map((p: any) => { const c = Math.min(n(p.s), Math.max(0, paid)); paid -= c; return { d: day(p.d), s: r2(n(p.s)), u: r2(n(p.s) - c) }; });
    return { id, d: day(o.d), s: r2(s), left: r2(left), parts, status: String(live.get(id)?.status ?? '3'), own: !!w?.own };
  }).sort((a, b) => b.d.localeCompare(a.d) || Number(b.id) - Number(a.id));
}
export async function moneyOf(k: Known, D: Linko) {
  const today = local().date, [cal, long] = await calOf(k), key = nm(k.client), ct = cal.some((x: any) => x.kind === 'ct');
  const bal = D.bal ? D.bal.get(key) : undefined, debt = r2(bal === undefined ? n(k.c.debt) : -bal), orders = ordersOf(D, k.client, ct), st = (D.state?.clients || []).find((c: any) => nm(c.name) === key);
  const parts = orders.filter(o => o.left > 0.5).flatMap(o => o.parts.map(p => ({ ...p, id: o.id })));
  const old = ct ? 0 : Math.min(n(st?.old), Math.max(0, debt)); // older than every known order
  const first = parts.map(p => p.d).sort()[0], oldDay = first && first < today ? addDays(first, -1) : addDays(today, -1);
  if (old > 0.5) parts.unshift({ d: oldDay, s: old, u: old, id: '' });
  const rows = openRows({ clients: [{ name: k.client, debt }], cards: { [k.client]: { ord: [{ parts }] } }, contracts: { long },
    cal: [...cal.filter((x: any) => x.kind !== 'spec'), ...(parts.length ? [{ kind: 'spec', client: k.client, d: parts[0].d, s: 0, st: 'wait' }] : [])] }, today);
  const sum = (f: (d: string) => boolean) => r2(rows.filter(x => f(x.d)).reduce((s, x) => s + n(x.s), 0));
  const paid = (D.pays || []).filter(p => n(p.type) === 1 && nm(p['client.name']) === key).map(p => day(p.created_date)).sort().pop() || '';
  return { debt, late: sum(d => d < today), today: sum(d => d === today), tomorrow: sum(d => d === addDays(today, 1)), soon: sum(d => d === addDays(today, 3)),
    next: rows.filter(x => x.d >= today).slice(0, 12).map(x => ({ d: x.d, s: r2(n(x.s)) })), orders,
    lastPay: [paid, day(k.c.lastPay)].sort().pop() || '', promise: day(k.c.promise?.d), at: D.at, fresh: D.bal !== null && freshMin(D) <= num('CLIENT_FRESH_MIN', 60) };
}
export type Money = Awaited<ReturnType<typeof moneyOf>>;

// ───────────── payments ─────────────
export type Pay = { id: number; client: string; at: string; usd: number; uzs: number | null; agent: string };
export function paysOf(D: Linko, clients: Set<string>): Pay[] {
  return (D.pays || []).filter(p => n(p.type) === 1 && n(p.amount) > 0 && clients.has(nm(p['client.name']))).map(p => {
    const usd = r2(n(p.amount)), real = Math.round(n(p.real_amount));
    return { id: n(p.id), client: p['client.name'], at: String(p.created_date).slice(0, 19), usd, uzs: real > usd * 100 ? real : null, agent: person(p) };
  }).sort((a, b) => a.at.localeCompare(b.at) || a.id - b.id);
}
const secs = (s: string) => Date.parse(s + 'Z') / 1000;
export const nowLocal = () => new Date(nowMs() + 5 * 36e5).toISOString().slice(0, 19); // Tashkent, as LINKO writes it
// dollars and sums of one visit are separate payments in LINKO: they are asked about together
export function groupPays(pays: Pay[], gapMin = 20): Pay[][] {
  const out: Pay[][] = [];
  for (const p of pays) {
    const g = out.find(g => nm(g[0].client) === nm(p.client) && g[0].agent === p.agent && secs(p.at) - secs(g[g.length - 1].at) <= gapMin * 60);
    if (g) g.push(p); else out.push([p]);
  }
  return out;
}

// ───────────── one invoice ─────────────
async function itemsOf(D: Linko, id: string, d: string): Promise<any[]> {
  const now = D.items.filter(i => String(i.order_id) === id); if (now.length || d >= D.from) return now;
  // an earlier plan period: its last day is kept in the archive (from the 16th to the 15th)
  const [y, m, x] = d.split('-').map(Number), end = new Date(Date.UTC(y, x >= 16 ? m : m - 1, 15)).toISOString().slice(0, 10);
  if (d < '2026-10-16') return [];
  if (!OLD.has(end)) {
    let got: any[] = [];
    for (const e of [end, addDays(end, -1), addDays(end, -2)]) {
      const f = await gh(`archive/${e.slice(0, 4)}/${e.slice(5, 7)}/${e}/fast.json.gz`).catch(() => null);
      if (f?.data?.items) { got = f.data.items; break; }
    }
    if (got.length) OLD.set(end, got); else return [];
  }
  return OLD.get(end)!.filter(i => String(i.order_id) === id);
}
export async function invoice(D: Linko, o: Order) {
  const x = D.rules[o.id] || {}, live = D.orders.find(v => String(v.id) === o.id), raw = await itemsOf(D, o.id, o.d);
  let items = raw.map(i => ({ name: String(i.product_name || '').trim(), qty: r2(n(i.amount) - n(i.return_amount)), price: r2(n(i.price)), sum: r2(n(i.price) * (n(i.amount) - n(i.return_amount))), gift: !!i.is_bonus || n(i.price) === 0 })).filter(i => i.qty > 0);
  if (!items.length && Array.isArray(x.snap?.l)) items = x.snap.l.map((i: any) => ({ name: String(i.product || ''), qty: n(i.qty), price: n(i.qty) ? r2(n(i.sum) / n(i.qty)) : 0, sum: r2(n(i.sum)), gift: !!i.bonus || n(i.sum) === 0 }));
  const goods = r2(items.reduce((a: number, i: any) => a + i.sum, 0)), promo = goods - o.s > 0.5 ? r2(goods - o.s) : 0; // the CRM took a promotion off the LINKO sum
  const cut = r2(n(live?.discount_price)), full = r2((goods || o.s) + cut), said = x.ok ? x : {}; // conditions only from a confirmed offer
  return { id: o.id, d: o.d, s: o.s, left: o.left, parts: o.parts, own: o.own, items, status: o.status,
    disc: n(said.disc) || (cut > 0.5 && full ? Math.round(cut / full * 1000) / 10 : 0), saved: cut, goods, promo, bonus: String(said.bonus || '').trim().slice(0, 800), cond: String(said.cond || '').trim().slice(0, 300) };
}
