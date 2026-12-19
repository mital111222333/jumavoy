// 05.12.2026 (owner): the agent no longer gives a morning report — the CRM gets a READY report about yesterday at 9:00, and the
// agent gets his plan of the day at 8:50 (the same plan is kept for the CRM). Pure functions only (tested in index.test.ts);
// index.ts reads the tables, LINKO and the cabinet and writes team_day_reports / team_day_plans
// (migration 20261205000001_review_day_plan.sql).
//
// The report of one agent's day = every client he touched, in the order he went:
//   • the report he gave right after the visit (team_visit_reports): with whom, what was said, offered, the answer, order, payment,
//     promise, the stock left there, competitors, his next step; or «no report» / «client was not there»;
//   • what LINKO recorded at that client (order, payment, refusal and its reason);
//   • the CRM money of that day at that client (orders and payments from the cabinet = LINKO numbers) and his debt now;
// + the planned clients he did not visit, the promises and next steps, problems and requests, totals.

const n = (v: any) => (Number.isFinite(+v) ? +v : 0);
const r2 = (v: number) => Math.round(v * 100) / 100;
const clip = (s: any, k: number) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > k ? t.slice(0, k - 1) + '…' : t; };
// LINKO names, the GPS names and the CRM names follow one standard («Район Имя Ориентир»), but spelling and Cyrillic differ
const TR: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h' };
export const nkey = (s: any) => String(s || '').toLowerCase().replace(/[а-яёўқғҳ]/g, ch => TR[ch] ?? ch).replace(/[ʻʼ'’`‘]/g, '').replace(/h/g, 'x').replace(/(.)\1+/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();
const ACT_RU: Record<string, string> = { order: 'заказ', payment: 'оплата', order_return: 'возврат', rejection: 'отказ', march_report: 'фотоотчёт', quiz_answer: 'опрос', delivery: 'доставка', custom: 'задача' };
const SELF = /(^|\s)007(\s|$)|(^|\s)(уй|уйим|дом|uy|uyim|home)(\s|$)/i;

export type DayIn = {
  day: string; agent: string; cab: any;
  visits: any[];                       // team_visit_reports of that day of this agent (any status)
  linko: { client: string; acts: string[]; why: string }[] | null; // report.ts visitedOf (null: no LINKO file)
  planned: string[] | null;            // report.ts plannedOf of that day (LINKO route)
  hm?: (iso: string) => string;        // local HH:MM
  money?: Map<string, { client: string; ord: number; paid: number; ret: number }>; // LINKO (linkoMoney); none — the cabinet
};

// the money of that day at each client, from the cabinet (LINKO numbers in the CRM)
export function moneyOf(cab: any, day: string) {
  const out = new Map<string, { client: string; ord: number; paid: number; ret: number }>();
  const sum = (a: any, f = 's') => (Array.isArray(a) ? a : []).filter((o: any) => o?.d === day).reduce((s: number, o: any) => s + n(o[f]), 0);
  for (const [client, c] of Object.entries<any>(cab?.cards || {})) {
    const ord = sum(c?.ord), paid = sum(c?.pay), ret = sum(c?.ret);
    if (ord || paid || ret) out.set(nkey(client), { client, ord: r2(ord), paid: r2(paid), ret: r2(ret) });
  }
  return out;
}

// the same shape from LINKO's own documents (18.12: the cabinets lag behind LINKO by hours, the 9:00 report showed $0 instead of $1469.30)
export function linkoMoney(docs: { kind: string; client: string; sum: number; cur: string }[]) {
  const out = new Map<string, { client: string; ord: number; paid: number; ret: number }>();
  for (const d of docs) {
    if (d.cur !== 'USD') continue;
    const k = nkey(d.client), e = out.get(k) || { client: d.client, ord: 0, paid: 0, ret: 0 }; out.set(k, e);
    if (d.kind === 'order') e.ord += d.sum; else if (d.kind === 'pay') e.paid += d.sum; else e.ret += d.sum;
  }
  for (const e of out.values()) { e.ord = r2(e.ord); e.paid = r2(e.paid); e.ret = r2(e.ret); }
  return out;
}

export function dayReport(o: DayIn) {
  const hm = o.hm || ((iso: string) => String(iso || '').slice(11, 16));
  const crm = new Map<string, any>((Array.isArray(o.cab?.clients) ? o.cab.clients : []).map((c: any) => [nkey(c.name), c]));
  const money = o.money || moneyOf(o.cab, o.day);
  const plannedKeys = new Set((o.planned || []).map(nkey));
  const by = new Map<string, any>();
  const entry = (name: string) => {
    const k = nkey(name); if (!k) return null;
    let e = by.get(k);
    if (!e) {
      const c = crm.get(k);
      e = { client: c?.name || name, status: '', time: '', minutes: 0, planned: plannedKeys.has(k), linko: [] as string[], why: '', debt: c ? r2(n(c.debt)) : null,
        ord: 0, paid: 0, ret: 0, report: null as any, score: null as number | null, flags: [] as string[], visits: 0 };
      by.set(k, e);
    }
    return e;
  };
  // the visit reports first: they carry the time and what was said (several visits to one client in a day → one line, the
  // reported one wins, the words of all of them are kept)
  const rank: Record<string, number> = { done: 6, review: 5, open: 5, // review (19.12): written down, the agent has not confirmed it yet
    absent: 4, missed: 3, asked: 3, skipped: 1 };
  for (const v of [...(o.visits || [])].sort((a, b) => String(a.started_at || '').localeCompare(String(b.started_at || '')))) {
    const name = v.crm_client || v.client; if (!name || SELF.test(name)) continue;
    const e = entry(name); if (!e) continue;
    e.visits++;
    if (!e.time && v.started_at) e.time = hm(v.started_at);
    e.minutes += n(v.minutes);
    if ((rank[v.status] || 0) >= (rank[e.status] || 0)) e.status = v.status === 'asked' ? 'missed' : v.status;
    const d = v.status === 'done' || v.status === 'open' || v.status === 'review' ? v.data : null;
    if (d && typeof d === 'object' && typeof d.is_report === 'boolean') {
      const r = {
        contact: clip(d.contact, 120), talk: clip(d.talk, 700), offered: clip(d.offered, 400), answer: clip(d.answer, 400), summary: clip(d.summary, 500),
        order: d.order ? { made: d.order.made ?? null, what: clip(d.order.what, 300), sum: d.order.sum ?? null, currency: d.order.currency || 'USD', why_not: clip(d.order.why_not, 300) } : null,
        payment: d.payment ? { paid: d.payment.paid ?? null, promise_amount: d.payment.promise_amount ?? null, promise_date: d.payment.promise_date || null, currency: d.payment.currency || 'USD' } : null,
        stock: clip(d.stock, 300), next: clip(d.next, 300), next_date: d.next_date || null, interest: d.interest || null,
        competitors: (Array.isArray(d.competitors) ? d.competitors : []).slice(0, 40).map((c: any) => ({ brand: clip(c.competitor || c.brand, 120), product: clip(c.product, 160), price: c.price ?? null, currency: c.currency || null, kind: c.kind || '', side: c.side || '', note: clip(c.note, 200) })),
        problems: (Array.isArray(d.problems) ? d.problems : []).slice(0, 6).map((x: any) => clip(x, 300)),
        requests: (Array.isArray(d.requests) ? d.requests : []).slice(0, 6).map((x: any) => clip(x, 300)),
        wants: (Array.isArray(d.wants) ? d.wants : []).slice(0, 6).map((w: any) => ({ product: clip(w.product, 160), qty: clip(w.qty, 60), price: w.price ?? null, currency: w.currency || 'USD', note: clip(w.note, 300) })),
      };
      if (!e.report) e.report = r;
      else { // a second visit the same day: words are added, the newer order / payment / next step win when given
        e.report.talk = clip([e.report.talk, r.talk].filter(Boolean).join(' · '), 900);
        e.report.summary = clip([e.report.summary, r.summary].filter(Boolean).join(' · '), 700);
        for (const f of ['contact', 'offered', 'answer', 'stock', 'next', 'next_date', 'interest'] as const) if (r[f]) (e.report as any)[f] = r[f];
        if (r.order && r.order.made != null) e.report.order = r.order;
        if (r.payment && (r.payment.paid != null || r.payment.promise_amount != null || r.payment.promise_date)) e.report.payment = r.payment;
        e.report.competitors = [...e.report.competitors, ...r.competitors].slice(0, 60);
        e.report.wants = [...e.report.wants, ...r.wants.filter((w: any) => !e.report.wants.some((x: any) => x.product.toLowerCase() === w.product.toLowerCase()))].slice(0, 8);
        e.report.problems = [...new Set([...e.report.problems, ...r.problems])]; e.report.requests = [...new Set([...e.report.requests, ...r.requests])];
      }
      if (Number.isFinite(+d.score) && d.score !== null) e.score = e.score == null ? +d.score : Math.max(e.score, +d.score);
    }
    for (const f of Array.isArray(v.flags) ? v.flags : []) if (!e.flags.includes(f)) e.flags.push(f);
  }
  // LINKO: the visit as the system recorded it (and the visits he gave no report about)
  for (const l of o.linko || []) {
    if (SELF.test(l.client)) continue;
    const e = entry(l.client); if (!e) continue;
    e.linko = [...new Set([...e.linko, ...(l.acts || []).map(a => ACT_RU[a] || a)])];
    if (l.why) e.why = l.why;
    if (!e.status) e.status = 'linko';
  }
  // the CRM money of that day (also at a client he did not visit: a phone order, a payment brought to the office)
  for (const [k, m] of money) {
    const e = by.get(k) || entry(m.client); if (!e) continue;
    e.ord = m.ord; e.paid = m.paid; e.ret = m.ret;
    if (!e.status) e.status = 'crm';
  }
  const clients = [...by.values()].filter(e => e.status).sort((a, b) => (a.time || '99').localeCompare(b.time || '99') || a.client.localeCompare(b.client));
  const touched = new Set(clients.filter(e => e.status !== 'crm').map(e => nkey(e.client)));
  const skipped = [...new Set((o.planned || []).filter(p => !SELF.test(p) && !touched.has(nkey(p))))];
  const promises: any[] = [], steps: any[] = [], problems: string[] = [], requests: string[] = [], wants: any[] = [];
  for (const e of clients) {
    const r = e.report; if (!r) continue;
    if (r.payment && (r.payment.promise_amount || r.payment.promise_date)) promises.push({ client: e.client, amount: r.payment.promise_amount, currency: r.payment.currency, date: r.payment.promise_date });
    if (r.next) steps.push({ client: e.client, next: r.next, date: r.next_date });
    for (const p of r.problems) problems.push(`${e.client}: ${p}`);
    for (const p of r.requests) requests.push(`${e.client}: ${p}`);
    for (const w of r.wants || []) wants.push({ client: e.client, ...w });
  }
  const scored = clients.filter(e => e.score != null);
  const disc = (Array.isArray(o.cab?.disc?.days) ? o.cab.disc.days : []).find((x: any) => x?.day === o.day) || null;
  const totals = {
    visited: clients.filter(e => e.status !== 'crm' && e.status !== 'skipped').length,
    planned: o.planned ? new Set(o.planned.filter(p => !SELF.test(p)).map(nkey)).size : null,
    skipped: skipped.length,
    reports: clients.filter(e => ['done', 'review', 'open'].includes(e.status)).length,
    no_report: clients.filter(e => e.status === 'missed' || e.status === 'linko').length,
    absent: clients.filter(e => e.status === 'absent').length,
    orders_n: clients.filter(e => e.ord > 0).length, orders: r2(clients.reduce((s, e) => s + e.ord, 0)),
    paid: r2(clients.reduce((s, e) => s + e.paid, 0)), returns: r2(clients.reduce((s, e) => s + e.ret, 0)),
    promised: r2(promises.filter(p => p.currency !== 'UZS').reduce((s, p) => s + n(p.amount), 0)),
    score: scored.length ? Math.round(scored.reduce((s, e) => s + n(e.score), 0) / (scored.length * 7) * 100) : null,
    first: disc?.first || null,
    wants: new Set(wants.map(w => w.client)).size, wants_n: wants.length, // 05.12: clients whose concrete wish he brought (target WANTS_DAY a day)
  };
  return { day: o.day, agent: o.agent, totals, clients, skipped, promises, steps, problems: problems.slice(0, 20), requests: requests.slice(0, 20), wants, linko: o.linko != null };
}
export type DayReport = ReturnType<typeof dayReport>;

const usd = (v: any) => '$' + Math.round(n(v)).toLocaleString('ru-RU').replace(/[,\s]/g, ' ');
const dm = (d: string) => `${String(d).slice(8, 10)}.${String(d).slice(5, 7)}`;
// a few lines for the owner's Telegram at 9:00 (the details are in the CRM)
export function digestLine(reps: DayReport[], day: string, link = '') {
  const t = reps.reduce((s, r) => ({ v: s.v + r.totals.visited, o: s.o + r.totals.orders, p: s.p + r.totals.paid, nr: s.nr + r.totals.no_report }), { v: 0, o: 0, p: 0, nr: 0 });
  const lines = [`📋 Отчёт за ${dm(day)} готов: агентов ${reps.length}, визитов ${t.v}, заказы ${usd(t.o)}, оплаты ${usd(t.p)}${t.nr ? `, без отчёта ${t.nr}` : ''}.`];
  for (const r of [...reps].sort((a, b) => b.totals.orders - a.totals.orders)) lines.push(`• ${String(r.agent).split(/\s+/)[0]}: ${r.totals.visited}${r.totals.planned != null ? '/' + r.totals.planned : ''} виз., ${usd(r.totals.orders)} / ${usd(r.totals.paid)}${r.totals.score != null ? `, полнота ${r.totals.score}%` : ''}, заявки ${r.totals.wants || 0}/3${r.totals.no_report ? `, без отчёта ${r.totals.no_report}` : ''}`);
  if (link) lines.push(`Подробно — в CRM: ${link}`);
  return lines.join('\n');
}

// ── the plan of the day: what the agent should know about every route client (second message, after the pinned checklist) ──
export type Info = { note?: string; last?: { day: string; note?: string; next?: string; summary?: string; order?: string } | null; stock?: string; agreed?: string[] };
export function infoOf(reports: any[], dossiers: { client: string; notes: string }[], route: string[], today: string) {
  const want = new Map(route.map(c => [nkey(c), c]));
  const out: Record<string, Info> = {};
  const get = (name: string) => { const c = want.get(nkey(name)); return c ? (out[c] ||= {}) : null; };
  for (const d of dossiers || []) { const i = get(d.client); if (i && d.notes && !i.note) i.note = clip(d.notes, 220); }
  for (const r of [...(reports || [])].sort((a, b) => String(b.day).localeCompare(String(a.day)) || String(b.started_at || '').localeCompare(String(a.started_at || '')))) {
    const i = get(r.crm_client || r.client); if (!i) continue;
    const d = r.data || {};
    if (!i.last && (d.summary || d.note_uz || d.next)) i.last = { day: r.day, note: clip(d.note_uz, 160), next: clip(d.next, 160), summary: clip(d.summary, 240), order: d.order?.made === true ? clip(d.order.what || 'zakaz', 80) : d.order?.made === false ? "zakaz yo'q" : '' };
    if (!i.stock && d.stock) i.stock = `${clip(d.stock, 120)} (${dm(r.day)})`;
    const ag = (i.agreed ||= []);
    if (d.next_date === today && d.next && ag.length < 3 && !ag.includes(clip(d.next, 140))) ag.push(clip(d.next, 140));
    if (d.payment?.promise_date === today && ag.length < 3) ag.push(`bugun ${d.payment.promise_amount ? (d.payment.currency === 'UZS' ? Math.round(n(d.payment.promise_amount)).toLocaleString('ru-RU').replace(/[,\s]/g, ' ') + " so'm" : usd(d.payment.promise_amount)) + ' ' : ''}to'lashga va'da bergan`);
  }
  return out;
}
// the second message: one block per route client (Uzbek Latin), numbered as in the pinned checklist
export function detailsBlocks(route: string[], info: Record<string, Info>) {
  const out: string[] = [];
  route.forEach((c, i) => {
    const x = info[c]; if (!x) return;
    const rows = [`${i + 1}. ${c}`];
    for (const a of x.agreed || []) rows.push(`   🤝 Kelishilgan: ${a}`);
    if (x.last && (x.last.note || x.last.summary || x.last.order)) rows.push(`   🕘 ${dm(x.last.day)}: ${[x.last.note || x.last.summary, x.last.order].filter(Boolean).join(' · ')}`);
    if (x.last?.next && !(x.agreed || []).includes(x.last.next)) rows.push(`   ➡️ ${x.last.next}`);
    if (x.stock) rows.push(`   📦 Qoldiq: ${x.stock}`);
    if (x.note) rows.push(`   📝 ${x.note}`);
    if (rows.length > 1) out.push(rows.join('\n'));
  });
  return out;
}
// blocks → Telegram messages of at most `max` characters (the head goes with the first one)
export function chunks(head: string, blocks: string[], max = 3900) {
  if (!blocks.length) return [];
  const out: string[] = []; let cur = head;
  for (const b of blocks) {
    if (cur && (cur + '\n\n' + b).length > max) { out.push(cur); cur = b; }
    else cur = cur ? `${cur}\n\n${b}` : b;
  }
  if (cur) out.push(cur.length > max ? cur.slice(0, max - 1) + '…' : cur);
  return out;
}
