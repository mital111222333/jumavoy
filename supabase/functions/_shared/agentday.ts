// deno-lint-ignore-file no-explicit-any
// 18.12.2026 (owner): «every morning at 9:00 a ready report about yesterday: whom every agent visited, how many minutes, what was
// said, what was done; on the route or not; every cent — first from LINKO, then checked with MitalCRM».
// Pure functions only. ai-bot reads the data, team-bot uses moneyDay() for the CRM page «Отчёт за вчера».
//
// WHERE EVERYTHING COMES FROM
//   money    — LINKO documents one by one (orders, payments, returns: number, time, sum). Cancelled ones are not counted.
//   minutes  — the full GPS track of the day (field_days.stops).
//   talk     — the agent's own report after the visit (team_visit_reports).
//   route    — the owner's weekly route (team-bot/routes.ts), for the others — the visits planned in LINKO.
//   check    — the same documents in the agents' cabinets (= MitalCRM). A difference is shown, never hidden.

const n = (v: any) => (Number.isFinite(+v) ? +v : 0);
export const r2 = (v: number) => Math.round((v + Math.sign(v) * 1e-9) * 100) / 100;
const clip = (s: any, k: number) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > k ? t.slice(0, k - 1) + '…' : t; };
const TR: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h' };
export const nkey = (s: any) => String(s || '').toLowerCase().replace(/[а-яёўқғҳ]/g, ch => TR[ch] ?? ch).replace(/[ʻʼ'’`‘´]/g, '').replace(/h/g, 'x').replace(/(.)\1+/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();
const SELF = /(^|[\s(])(007|уй|уйи|uy|uyi|uyim|дом|home)([\s).,]|$)/i; // his own point (home, «007»)
const BASE = /(^|\s)(sklad|склад|ofis|офис|office)(\s|$)/i;              // warehouse / office

// ── money: LINKO documents of one day, per agent ──
export type Doc = { kind: 'order' | 'pay' | 'ret'; id: string; client: string; time: string; sum: number; cur: string; items?: { name: string; qty: number; price: number; bonus: boolean }[]; how?: string; crm?: 'ok' | 'diff' | 'none' | 'stale'; crm_sum?: number; acc?: string };
export type AgentMoney = { agent: string; docs: Doc[]; cancelled: Doc[] };
const dead = (s: any) => { const t = String(s ?? '').trim().toLowerCase(); return t === '4' || t === '5' || /cancel|reject|отмен|отклон|request|запрос|unconfirm/.test(t); };
const who = (o: any, p: string) => [o?.[p + '.first_name'], o?.[p + '.second_name']].filter(Boolean).join(' ').trim();
const curOf = (o: any) => { const c = String(o?.['currency.name'] || 'USD').toUpperCase(); return /USD|\$|ДОЛЛ/.test(c) ? 'USD' : /SUM|UZS|СУМ|SO/.test(c) ? 'UZS' : c; };
const HOW: Record<string, string> = { cash: 'наличные', card: 'карта', transfer: 'перечисление', bank: 'перечисление' };
// fast = linko-fast.json .data, returns = linko-extra.json .data.returns (null — no such file: the type-3 credits are used)
export function moneyDay(fast: any, returns: any[] | null | undefined, day: string): Map<string, AgentMoney> {
  const out = new Map<string, AgentMoney>();
  const add = (agent: string, d: Doc, off: boolean) => {
    const name = agent || 'Без агента', k = nkey(name); let a = out.get(k);
    if (!a) out.set(k, a = { agent: name, docs: [], cancelled: [] });
    (off ? a.cancelled : a.docs).push(d);
  };
  const on = (o: any) => String(o?.created_date || '').slice(0, 10) === day, hm = (o: any) => String(o?.created_date || '').slice(11, 16);
  const items = new Map<string, any[]>();
  for (const i of fast?.items || []) { const k = String(i.order_id); if (!items.has(k)) items.set(k, []); items.get(k)!.push(i); }
  const name = (o: any) => String(o?.['client.name'] || o?.['market.name'] || '').trim() || '—';
  for (const o of fast?.orders || []) if (on(o)) {
    // fact_price is exact (754.236), total_price is rounded to cents (754.24)
    const sum = o.fact_price != null && o.fact_price !== '' ? n(o.fact_price) + n(o.total_return_price) : n(o.total_price);
    add(who(o, 'user'), { kind: 'order', id: String(o.id), client: name(o), time: hm(o), sum, cur: curOf(o),
      items: (items.get(String(o.id)) || []).map(i => ({ name: String(i.product_name || '—'), qty: n(i.amount), price: n(i.price), bonus: !!i.is_bonus })) }, dead(o.status));
  }
  for (const p of fast?.pays || []) if (on(p) && (n(p.type) === 1 || (n(p.type) === 3 && !Array.isArray(returns))))
    add(who(p, 'user'), { kind: n(p.type) === 1 ? 'pay' : 'ret', id: String(p.id), client: name(p), time: hm(p), sum: n(p.type) === 3 ? Math.abs(n(p.amount)) : n(p.amount), cur: curOf(p), how: HOW[p.payment_type] || p.payment_type || '' }, false);
  for (const r of returns || []) if (on(r) && n(r.total_price))
    add(who(r, 'responsible_agent') || who(r, 'created_by'), { kind: 'ret', id: String(r.id), client: name(r), time: hm(r), sum: n(r.total_price), cur: curOf(r) }, dead(r.status));
  for (const a of out.values()) a.docs.sort((x, y) => x.time.localeCompare(y.time));
  return out;
}
export const sumOf = (docs: Doc[], kind: string, cur = 'USD') => r2(docs.filter(d => d.kind === kind && d.cur === cur).reduce((s, d) => s + d.sum, 0));

// ── the same documents in MitalCRM (the agents' cabinets). «stale» — that cabinet was last written before the document existed ──
export function crmCheck(docs: Doc[], cabs: { data: any; updated_at: string }[], day: string, utc: (day: string, hm: string) => number) {
  for (const d of docs) {
    if (d.cur !== 'USD') { d.crm = 'none'; continue; }
    const k = nkey(d.client), hit = cabs.find(c => Object.keys(c.data?.cards || {}).some(x => nkey(x) === k));
    if (!hit) { d.crm = 'none'; continue; }
    const card: any = Object.entries<any>(hit.data.cards).find(([x]) => nkey(x) === k)![1];
    const list = (f: string) => (Array.isArray(card?.[f]) ? card[f] : []).filter((x: any) => x?.d === day);
    if (d.kind === 'order') {
      const o = list('ord').find((x: any) => String(x.id) === d.id);
      if (o) { d.crm = Math.abs(n(o.s) - d.sum) < 0.011 ? 'ok' : 'diff'; d.crm_sum = n(o.s); }
    } else {
      const rows = list(d.kind === 'pay' ? 'pay' : 'ret'), same = rows.find((x: any) => !x._used && Math.abs(n(x.s) - d.sum) < 0.011);
      if (same) { d.crm = 'ok'; d.crm_sum = n(same.s); }
      else if (rows.length) { d.crm = 'diff'; d.crm_sum = r2(rows.reduce((s: number, x: any) => s + n(x.s), 0)); }
    }
    if (!d.crm) d.crm = Date.parse(hit.updated_at) < utc(day, d.time) + 30 * 60e3 ? 'stale' : 'diff';
  }
  return docs;
}

// ── names: LINKO, GPS zones and the route spell one client differently («Doston Gulnoz» = «To'raqo'rg'on Doston Gulnoz») ──
// «Uychi Sardor Xizrobod» and «… Spets» / «… Shartnoma» are two LINKO accounts of one shop: one visit
export const family = (s: any) => nkey(s).split(' ').filter(w => !['spets', 'spes', 'shartnoma'].includes(w)).join(' ');
const phon = (s: any) => nkey(s).replace(/q/g, 'k').replace(/o/g, 'a').replace(/(.)\1+/g, '$1');
const grams = (s: string) => { const g = new Set<string>(); const t = ` ${s} `; for (let i = 0; i < t.length - 1; i++) g.add(t.slice(i, i + 2)); return g; };
// The server allows about 2 s of CPU for everything. Comparing each zone with each client took 4.5 s (18.12, the live run was cut off),
// so the words of all clients are indexed by their letter pairs once, and one index serves all agents.
const RES = new WeakMap<string[], (name: string) => string | null>();
export function resolver(clients: string[]) {
  const ready = RES.get(clients); if (ready) return ready;
  const exact = new Map(clients.map(c => [nkey(c), c])), memo = new Map<string, string | null>();
  const fam = clients.map(family), words = clients.map(c => phon(c).split(' ').filter(Boolean));
  const vocab = new Map<string, number>(), size: number[] = [], owners: number[][] = [], index = new Map<string, number[]>(), scored = new Map<string, Map<number, number>>();
  words.forEach((ws, c) => { for (const w of new Set(ws)) {
    let id = vocab.get(w);
    if (id === undefined) { vocab.set(w, id = size.length); const g = grams(w); size.push(g.size); owners.push([]); for (const x of g) { const l = index.get(x); if (l) l.push(id); else index.set(x, [id]); } }
    owners[id].push(c);
  } });
  // one word → every client that has a similar word (Dice ≥ 0.55) with the best similarity
  const like = (w: string) => {
    let m = scored.get(w); if (m) return m;
    scored.set(w, m = new Map());
    const g = grams(w), cnt = new Map<number, number>();
    for (const x of g) for (const id of index.get(x) || []) cnt.set(id, (cnt.get(id) || 0) + 1);
    for (const [id, k] of cnt) { const d = 2 * k / (g.size + size[id]); if (d >= 0.55) for (const c of owners[id]) if (d > (m.get(c) || 0)) m.set(c, d); }
    return m;
  };
  const find = (name: string): string | null => {
    const k = nkey(name); if (!k) return null;
    if (exact.has(k)) return exact.get(k)!;
    if (memo.has(k)) return memo.get(k)!;
    const q = phon(name).split(' ').filter(w => w.length > 2 && !['aka', 'uka'].includes(w));
    let res: string | null = null;
    if (q.length >= 2) {
      const hits = q.map(like), sc: { i: number; s: number }[] = [];
      for (const c of hits[0].keys()) { let sum = 0; for (const h of hits) { const d = h.get(c); if (!d) { sum = -1; break; } sum += d; } if (sum > 0) sc.push({ i: c, s: sum / q.length - Math.max(0, words[c].length - q.length) * 0.03 }); }
      sc.sort((a, b) => b.s - a.s || a.i - b.i);
      const rival = sc.find(x => fam[x.i] !== fam[sc[0].i]); // the accounts of one shop are not rivals
      if (sc[0]?.s >= 0.8 && sc[0].s - (rival?.s || 0) >= 0.02) res = clients[sc[0].i];
    }
    memo.set(k, res); return res;
  };
  RES.set(clients, find); return find;
}

// ── one agent's day ──
const RAD = Math.PI / 180;
export const dist = (a: number, b: number, c: number, d: number) => { const x = (d - b) * RAD * Math.cos((a + c) / 2 * RAD), y = (c - a) * RAD; return Math.sqrt(x * x + y * y) * 6371000; };
export type Zone = { name: string; lat: number; lon: number };
export type DayInput = {
  day: string; agent: string; money: AgentMoney | null;
  stops: { a: string; b: string; name?: string; lat: number; lon: number }[] | null; km: number | null; // null — no GPS that day
  linko: any[] | null;      // the LINKO visit list of this agent (visits.json → agents[id].plan); null — no file
  route: string[] | null;   // the owner's route of that weekday; null — take LINKO's plan
  reports: any[];           // team_visit_reports of this agent and day
  zones: Zone[];            // the GPS zones
  clients: string[];        // every LINKO client
  debts: Map<string, number>; // nkey → debt now
  hm: (iso: string) => string; utc: (day: string, hm: string) => number;
};
const NEAR = 100; // m — the radius of field-watch
const ACT: Record<string, string> = { order: 'заказ', payment: 'оплата', order_return: 'возврат', rejection: 'отказ', march_report: 'фотоотчёт', quiz_answer: 'опрос', delivery: 'доставка', custom: 'задача', visit: 'визит', no_plan_visit: 'визит вне плана' };
const said = (r: any) => (r?.status === 'done' || r?.status === 'open') && r.data?.is_report !== false && (r.data?.talk || r.data?.summary || r.data?.answer);

export function agentDay(o: DayInput) {
  const res = resolver(o.clients), canon = (s: string) => res(s) || String(s || '').trim();
  const docs = o.money?.docs || [];
  // LINKO plan and what was recorded at every client
  const acts = new Map<string, { client: string; list: { t: string; type: string; text: string }[]; why: string; service: number; undone: string[] }>(), linkoPlan: string[] = [];
  let workStart = '';
  for (const s of o.linko || []) {
    const name = String(s?.market?.name || '').trim(); if (!name) continue;
    const tasks = Array.isArray(s.plans) ? s.plans : [];
    const done = tasks.filter((t: any) => t.status === 'done');
    if (SELF.test(name)) { const t = done.map((x: any) => String(x.done_time || '').slice(11, 16)).filter(Boolean).sort()[0]; if (t && (!workStart || t < workStart)) workStart = t; continue; }
    if (tasks.some((t: any) => t.type === 'visit')) linkoPlan.push(canon(name));
    const undone = tasks.filter((t: any) => t.status === 'undone' && /отмен/i.test(t.text || '')).map((t: any) => clip(t.text, 120));
    if (!done.length && !undone.length) continue;
    let service = 0; for (const t of done) if (t.type === 'service_time') { const all = String(t.text).match(/(\d+)\s*(час|мин|сек)/gi) || []; for (const x of all) { const v = parseInt(x), u = x.replace(/\d+\s*/, '')[0].toLowerCase(); service += u === 'ч' ? v * 60 : u === 'м' ? v : v / 60; } }
    acts.set(nkey(canon(name)), { client: canon(name), service: Math.round(service), undone,
      list: done.filter((t: any) => ACT[t.type]).map((t: any) => ({ t: String(t.done_time || '').slice(11, 16), type: t.type, text: clip(t.text, 120) })).sort((a: any, b: any) => a.t.localeCompare(b.t)),
      why: clip(done.filter((t: any) => t.type === 'rejection').map((t: any) => String(t.text || '').replace(/^\s*Отказ:\s*/i, '')).join('; '), 200) });
  }
  const plan = [...new Map((o.route ? o.route.map(canon) : linkoPlan).map(c => [family(c), c])).values()];
  const planKeys = new Set(plan.map(nkey)), planFam = new Set(plan.map(family));
  const busy = new Set<string>([...acts.entries()].filter(([, a]) => a.list.length).map(([k]) => k)); for (const d of docs) busy.add(nkey(canon(d.client)));
  // where every client stands: the GPS zones; a LINKO point only when there is no zone and it is not a default one far away
  const places: { k: string; name: string; lat: number; lon: number; base: boolean }[] = [];
  for (const z of o.zones) if (!SELF.test(z.name) && Number.isFinite(z.lat) && Number.isFinite(z.lon)) { const c = canon(z.name); places.push({ k: nkey(c), name: c, lat: z.lat, lon: z.lon, base: BASE.test(z.name) }); }
  const zoned = new Set(places.map(p => p.k));
  for (const s of o.linko || []) { const l = s?.market?.location, c = canon(s?.market?.name || ''); if (c && l && !SELF.test(c) && !zoned.has(nkey(c)) && n(l.lat)) places.push({ k: nkey(c), name: c, lat: +l.lat, lon: +l.lon, base: false }); }
  const placeOf = (k: string) => places.filter(p => p.k === k);

  const by = new Map<string, any>();
  const entry = (name: string) => {
    const c = canon(name), k = nkey(c); let e = by.get(k);
    if (!e) by.set(k, e = { client: c, known: !!res(c), planned: planFam.has(family(c)), gps: [] as any[], minutes: 0, live: 0, docs: [] as Doc[], acts: [] as any[], why: '', service: 0, undone: [] as string[], reps: [] as any[], notes: [] as string[], debt: o.debts.has(k) ? r2(o.debts.get(k)!) : null });
    return e;
  };
  // ── GPS stops ──
  const stops = (o.stops || []).map(s => ({ ...s, from: o.hm(s.a), to: o.hm(s.b), min: Math.max(0, Math.round((Date.parse(s.b) - Date.parse(s.a)) / 60e3)), night: Date.parse(s.a) < o.utc(o.day, '05:00') }));
  const home = stops.find(s => s.night) || null;
  const line: { from: string; to: string; kind: 'route' | 'off' | 'base' | 'home' | 'other'; label: string }[] = [], other: any[] = [], base: any[] = [];
  let homeMin = 0;
  const track: { a: number; b: number; lat: number; lon: number; home: boolean; at: string }[] = [];
  for (const s of stops) {
    const atHome = !!home && dist(s.lat, s.lon, home.lat, home.lon) <= 80, A = Date.parse(s.a), B = Date.parse(s.b);
    const tr = { a: A, b: B, lat: s.lat, lon: s.lon, home: atHome, at: '' }; track.push(tr);
    if (s.night) { line.push({ from: '00:00', to: s.to, kind: 'home', label: 'Дом' }); continue; }
    const near = places.map(p => ({ ...p, d: dist(s.lat, s.lon, p.lat, p.lon) })).filter(p => p.d <= NEAR).sort((a, b) => a.d - b.d);
    // his own report about this very stop names the client better than any zone
    const rep = o.reports.find(r => said(r) && Date.parse(r.started_at) < B && Date.parse(r.ended_at || r.started_at) > A);
    const inTime = (k: string) => { const a = acts.get(k); return !!a?.list.some(x => { const t = o.utc(o.day, x.t); return t >= A - 10 * 60e3 && t <= B + 10 * 60e3; }); };
    const wh = places.filter(p => p.base).map(p => dist(s.lat, s.lon, p.lat, p.lon)).sort((a, b) => a - b)[0] ?? 1e9;
    const pick = (rep && canon(rep.crm_client || rep.client)) || near.find(p => !p.base && inTime(p.k))?.name || (wh > 150 ? near.find(p => !p.base && busy.has(p.k))?.name : '')
      || (atHome ? '' : near.find(p => !p.base && p.d <= 60 && planKeys.has(p.k))?.name || near.find(p => !p.base && planKeys.has(p.k))?.name) || '';
    if (!pick && atHome) { homeMin += s.min; line.push({ from: s.from, to: s.to, kind: 'home', label: 'Дом' }); continue; }
    const named = s.name && !SELF.test(s.name) && !BASE.test(s.name) ? canon(s.name) : '';
    if (!pick && wh <= 150) { base.push({ from: s.from, to: s.to, min: s.min, near: near.find(p => !p.base)?.name || named }); line.push({ from: s.from, to: s.to, kind: 'base', label: 'Склад' }); continue; }
    const client = pick || near.find(p => !p.base)?.name || named;
    if (!client) {
      const cl = places.filter(p => !p.base).map(p => ({ name: p.name, d: dist(s.lat, s.lon, p.lat, p.lon) })).sort((a, b) => a.d - b.d)[0];
      other.push({ from: s.from, to: s.to, min: s.min, lat: s.lat, lon: s.lon, near: cl && cl.d <= 400 ? { name: cl.name, m: Math.round(cl.d / 10) * 10 } : null });
      line.push({ from: s.from, to: s.to, kind: 'other', label: 'Остановка' }); continue;
    }
    const e = entry(client); tr.at = e.client; e.gps.push({ from: s.from, to: s.to, min: s.min }); e.minutes += s.min;
    if (pick && !rep && wh <= 150 && !inTime(nkey(client)) && !e.notes.length) e.notes.push('Рядом склад: по GPS не отличить визит к клиенту от заезда на склад.');
    line.push({ from: s.from, to: s.to, kind: e.planned ? 'route' : 'off', label: e.client });
  }
  // ── his reports (a visit seen live but too short for the track keeps its own minutes) ──
  for (const r of o.reports) {
    const nm = r.crm_client || r.client; if (!nm || SELF.test(nm) || BASE.test(nm)) continue;
    const A = Date.parse(r.started_at), B = Date.parse(r.ended_at || r.started_at), k = nkey(canon(nm));
    let e = by.get(k);
    if (!e && !said(r)) {
      const on = track.find(t => t.a < B && t.b > A); // this stop already went to another client, home or the warehouse
      if (on || !o.stops) { if (on) continue; }
    }
    e = e || entry(nm); e.reps.push(r); if (!e.gps.length) { e.live += n(r.minutes); if (!e.liveFrom) e.liveFrom = o.hm(r.started_at); }
  }
  // ── LINKO records and money ──
  for (const a of acts.values()) { const e = entry(a.client); e.acts = a.list; e.why = a.why; e.service = a.service; e.undone = a.undone; }
  for (const d of docs) entry(d.client).docs.push(d);
  // the second account of a shop he did visit: its documents belong to that visit
  for (const [k, e] of [...by]) {
    if (e.gps.length || e.live) continue;
    const v = [...by.values()].find(x => x !== e && (x.gps.length || x.live) && family(x.client) === family(e.client)); if (!v) continue;
    for (const d of e.docs) { d.acc = e.client; v.docs.push(d); }
    v.acts = [...v.acts, ...e.acts].sort((a: any, b: any) => a.t.localeCompare(b.t)); v.service += e.service; v.undone.push(...e.undone); v.why = v.why || e.why; v.reps.push(...e.reps);
    if (e.debt != null) v.debts = [...(v.debts || []), { client: e.client, debt: e.debt }];
    by.delete(k);
  }

  const lastFix = track.length ? Math.max(...track.map(t => t.b)) : 0;
  const clients = [...by.values()].map(e => {
    if (!o.stops && e.acts.length && !e.live) e.live = Math.max(1, e.service); // no GPS that day: LINKO's own visit and its service time
    const k = nkey(e.client), visited = e.gps.length > 0 || e.live > 0, did = e.acts.length > 0 || e.docs.length > 0;
    e.visited = visited; e.minutes = e.minutes || e.live;
    const times = [...e.acts.map((a: any) => a.t), ...e.docs.map((d: Doc) => d.time)].filter(Boolean).sort();
    e.time = e.gps[0]?.from || e.liveFrom || times[0] || '';
    if (!visited && did && o.stops) { // where was he when he wrote it in LINKO
      const t = o.utc(o.day, times[0]), at = track.find(x => t >= x.a && t <= x.b), p = at && placeOf(k).map(x => dist(at.lat, at.lon, x.lat, x.lon)).sort((x, y) => x - y)[0];
      if (at?.home) e.notes.push(`GPS: в ${times[0]}, когда это записано в LINKO, агент был дома.`);
      else if (at && p != null && p <= 150) e.notes.push(`GPS: в ${times[0]} агент был рядом${at.at ? `; этот заезд записан как «${at.at}»` : ''}.`);
      else if (at && p != null) e.notes.push(`GPS: в ${times[0]} агент стоял в ${p >= 1000 ? (p / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(p / 10) * 10 + ' м'} от клиента${at.at ? `, у «${at.at}»` : ''}.`);
      else if (t > lastFix) e.notes.push(`Записано в LINKO в ${times[0]}, после последней точки GPS.`);
      else e.notes.push(`Записано в LINKO в ${times[0]}, по GPS у клиента не был.`);
    }
    if (e.undone.length) e.notes.push(`LINKO: «${e.undone.join('; ')}»${e.docs.some((d: Doc) => d.kind === 'ret') ? ' — но в списке возвратов он действует и посчитан' : ''}.`);
    // what he told
    const ok = e.reps.filter(said), st = e.reps.map((r: any) => r.status);
    e.said = ok.length ? 'yes' : st.includes('absent') ? 'absent' : st.length && visited ? 'no' : '';
    e.talk = ok.map((r: any) => ({ ...r.data, transcript: String(r.transcript || '').split('\n').filter((x: string) => !/^\[[^\]]*❓\]/.test(x)).join('\n').slice(0, 4000) }));
    e.flags = [...new Set(e.reps.flatMap((r: any) => Array.isArray(r.flags) ? r.flags : []))];
    const ordSaid = ok.find((r: any) => r.data?.order?.made === true);
    if (ordSaid && !e.docs.some((d: Doc) => d.kind === 'order')) e.notes.push('В отчёте сказал, что есть заказ, но в LINKO за этот день заказа нет.');
    if (ok.some((r: any) => n(r.data?.payment?.paid) > 0) && !e.docs.some((d: Doc) => d.kind === 'pay')) e.notes.push('В отчёте сказал про оплату, но в LINKO за этот день её нет.');
    const { reps: _r, live: _l, liveFrom: _f, ...rest } = e; return rest;
  }).filter(e => e.visited || e.acts.length || e.docs.length || e.talk.length || e.undone.length)
    .sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const visited = clients.filter(e => e.visited), seen = new Set(visited.map(e => family(e.client)));
  const usd = docs.filter(d => d.cur === 'USD');
  return {
    agent: o.agent, hasGps: !!o.stops, hasLinko: !!o.linko, km: o.km == null ? null : Math.round(o.km * 10) / 10, workStart,
    first: visited.filter(e => e.time).map(e => e.time).sort()[0] || '', routeFrom: o.route ? 'owner' : 'linko',
    plan, onRoute: clients.filter(e => e.planned && e.visited), offRoute: clients.filter(e => !e.planned && e.visited), noVisit: clients.filter(e => !e.visited),
    skipped: plan.filter(c => !seen.has(family(c))), other: other.filter(x => x.min >= 5), base, homeMin, line,
    totals: { plan: plan.length, on: new Set(clients.filter(e => e.planned && e.visited).map(e => family(e.client))).size, visited: visited.length, minutes: visited.reduce((s, e) => s + e.minutes, 0),
      said: visited.filter(e => e.said === 'yes').length, silent: visited.filter(e => e.said === 'no').length,
      orders: sumOf(usd, 'order'), orders_n: usd.filter(d => d.kind === 'order').length, paid: sumOf(usd, 'pay'), paid_n: usd.filter(d => d.kind === 'pay').length, ret: sumOf(usd, 'ret'), ret_n: usd.filter(d => d.kind === 'ret').length,
      paid_uzs: sumOf(docs, 'pay', 'UZS'), orders_uzs: sumOf(docs, 'order', 'UZS') },
    check: { ok: docs.filter(d => d.crm === 'ok').length, diff: docs.filter(d => d.crm === 'diff'), stale: docs.filter(d => d.crm === 'stale').length, none: docs.filter(d => d.crm === 'none').length, all: docs.length },
    cancelled: o.money?.cancelled || [],
  };
}
export type AgentDay = ReturnType<typeof agentDay>;
