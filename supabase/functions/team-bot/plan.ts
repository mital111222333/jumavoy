// The agent's morning checklist (04.12.2026, owner): at 8:30, before the report questions, every agent gets ONE pinned message
// «what to do today»: today's route client by client — the debt, what to ask (payment due, an old promise, how long he has not
// paid), what to offer (our analog of the competitor's oil seen there, a re-order when he has not bought for long) — and the 3–5
// clients to start with. Counted by code from the cabinet + the agent's past reports + the competitor base; no AI request.
// Pure functions only (tested in index.test.ts); index.ts fetches the data.
import { analogs } from './price.ts';

const n = (v: any) => (Number.isFinite(+v) ? +v : 0);
const usd = (v: any) => '$' + Math.round(n(v)).toLocaleString('ru-RU').replace(/[,\s]/g, ' ');
const dm = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}`;
const WD_UZ = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];
const days = (from: string | null | undefined, to: string) => from ? Math.round((Date.parse(to) - Date.parse(String(from).slice(0, 10))) / 864e5) : null;
export const key = (s: any) => String(s || '').toLowerCase().replace(/[ʻʼ'’`‘]/g, '').replace(/[^a-z0-9а-яёўқғҳ]+/gi, ' ').trim();

export const MAX_DETAILED = 15; // more clients than that → the rest by name only (one Telegram message is 4096 characters)
export const NO_BUY_DAYS = 20, NO_PAY_DAYS = 14;

export type Rival = { client: string; brand: string; product: string; price: number | null; currency: string | null; day: string };
export type Extra = {
  planned?: string[] | null;                            // today's LINKO route, in LINKO's order (else the weekly CRM route)
  steps?: { client: string; what: string; day: string }[]; // what the agent himself promised there (earlier reports)
  rivals?: Rival[];                                     // competitors' oil seen at the route clients (competitor base / reports)
};
export type Line = { client: string; debt: number; ask: string[]; offer: string[]; score: number; first: string };

// one route client → what to ask, what to offer, how urgent (score) and the short reason for «start with him»
export function clientLine(name: string, cab: any, x: Extra, today: string): Line {
  const c = (Array.isArray(cab?.clients) ? cab.clients : []).find((r: any) => r?.name === name) || null;
  const cal: any[] = (Array.isArray(cab?.cal) ? cab.cal : []).filter((r: any) => r?.client === name && r?.st !== 'paid');
  const debt = n(c?.debt), ask: string[] = [], offer: string[] = [];
  let score = 0, first = '';
  const dueToday = cal.filter(r => r.d === today).reduce((s, r) => s + n(r.s), 0);
  const late = cal.filter(r => r.d !== today && (r.st === 'late' || (r.d && r.d < today))).reduce((s, r) => s + n(r.s), 0);
  if (dueToday > 0.5) { ask.push(`bugun ${usd(dueToday)} to'lov kutilmoqda`); score += 50; first = `bugun ${usd(dueToday)} to'lov`; }
  if (late > 0.5) { ask.push(`muddati o'tgan ${usd(late)} — qachon to'laydi?`); score += 40; first ||= `muddati o'tgan ${usd(late)}`; }
  const pr = c?.promise;
  if (pr?.date && dueToday <= 0.5 && pr.date <= today) { ask.push(`${dm(pr.date)} ga ${pr.sum ? usd(pr.sum) + ' ' : ''}to'lashni va'da qilgan`); score += 35; first ||= `va'da: ${pr.sum ? usd(pr.sum) : "to'lov"}`; }
  const np = days(c?.lastPay, today);
  if (debt > 0.5 && dueToday <= 0.5 && late <= 0.5 && (np == null || np >= NO_PAY_DAYS)) { ask.push(np == null ? `qarz ${usd(debt)} — to'lov so'rang` : `${np} kundan beri to'lamagan — to'lov so'rang`); score += Math.min(30, 10 + debt / 100); }
  for (const s of (x.steps || []).filter(s => key(s.client) === key(name)).slice(0, 2)) { ask.push(`va'da bergansiz: ${s.what} (${dm(s.day)})`); score += 15; first ||= `va'da bergansiz: ${s.what}`; }
  // what to offer: our analog for the competitor's oil seen at him; a re-order when he has not bought for long
  const seen = (x.rivals || []).filter(r => key(r.client) === key(name)).slice(0, 2);
  for (const r of seen) {
    const a = analogs(`${r.product} ${r.brand}`, 1)[0], what = [r.brand, r.product].filter(Boolean).join(' ');
    if (a) offer.push(`${what} o'rniga ${a.name} ${a.pack} — $${a.price}`);
    else ask.push(`${what} narxi o'zgarganmi?`);
  }
  const nb = days(c?.lastBuy, today);
  if (nb != null && nb >= NO_BUY_DAYS) { offer.push(`${nb} kundan beri olmagan — zakaz so'rang`); score += Math.min(25, nb / 2); first ||= `${nb} kun olmagan`; }
  if (!ask.length && !offer.length) offer.push("qoldiqni ko'ring, zakaz so'rang");
  return { client: name, debt, ask: ask.slice(0, 3), offer: offer.slice(0, 2), score, first };
}

export function routeOf(cab: any, x: Extra, today: string): string[] {
  if (x.planned?.length) return x.planned.slice(0, 40);
  const r = cab?.route?.[String(new Date(today + 'T12:00:00Z').getUTCDay())];
  return Array.isArray(r?.clients) ? r.clients.slice(0, 40) : [];
}

// 05.12: the same numbers for the CRM copy of the plan (team_day_plans.data) — the route, each client's line, who first
export function planLines(cab: any, x: Extra, today: string) {
  const route = routeOf(cab, x, today);
  const lines = route.map(c => clientLine(c, cab, x, today));
  const top = lines.filter(l => l.score >= 25).sort((a, b) => b.score - a.score).slice(0, 5);
  return { route, lines, top, src: x.planned?.length ? 'linko' : 'week' };
}

// the whole message (Uzbek, Latin)
export function checklistText(cab: any, x: Extra, today: string) {
  const firstName = String(cab?.agent || '').split(/\s+/)[0] || '';
  const wd = new Date(today + 'T12:00:00Z').getUTCDay(), k = cab?.kpi || {};
  const out = [`📋 Bugungi ish rejasi${firstName ? `, ${firstName} aka` : ''} — ${dm(today)}, ${WD_UZ[wd]}`];
  const pct = n(k.plan) ? Math.round(n(k.sold) / n(k.plan) * 100) : null;
  if (n(k.plan) || n(k.sold) || n(k.paid)) out.push(`📊 Reja: sotuv ${usd(k.sold)}${n(k.plan) ? ` / ${usd(k.plan)} (${pct}%)` : ''} · yig'im ${usd(k.paid)}${cab?.period?.days_left != null ? ` · ${cab.period.days_left} kun qoldi` : ''}` +
    (cab?.day && (n(cab.day.sell) || n(cab.day.collect)) ? `\n🎯 Bugun kerak: sotuv ${usd(cab.day.sell)}, yig'im ${usd(cab.day.collect)}` : ''));
  const { route, lines, top } = planLines(cab, x, today);
  if (!route.length) {
    out.push("🗺 Bugungi marshrut topilmadi (LINKO / CRM). Rahbaringizdan so'rang yoki qarzdorlardan boshlang.");
    return out.join('\n\n');
  }
  if (top.length) out.push('⭐ Birinchi navbatda:\n' + top.map(l => `• ${l.client} — ${l.first || `qarz ${usd(l.debt)}`}`).join('\n'));
  const debtSum = lines.reduce((s, l) => s + (l.debt > 0.5 ? l.debt : 0), 0);
  const body = lines.slice(0, MAX_DETAILED).map((l, i) => {
    const rows = [`${i + 1}. ${l.client}${l.debt > 0.5 ? ` — qarz ${usd(l.debt)}` : ''}`];
    for (const a of l.ask) rows.push(`   ❓ ${a}`);
    for (const o of l.offer) rows.push(`   🛒 ${o}`);
    return rows.join('\n');
  });
  const rest = lines.slice(MAX_DETAILED).map(l => l.client);
  out.push(`🗺 Marshrut: ${route.length} ta mijoz${debtSum > 0.5 ? `, qarz jami ${usd(debtSum)}` : ''}\n\n` + body.join('\n') + (rest.length ? `\n… yana: ${rest.join(', ')}` : ''));
  out.push("⭐ Kunlik vazifa: kamida 3 ta mijozdan aynan nima olmoqchi ekanini bilib keling — qaysi moy, nechta, qaysi narxda. Rahbariyat ko'rib chiqib javob beradi.");
  out.push("Har bir mijozdan keyin qisqa ovozli hisobot yuboring 🎤. Savol bo'lsa — yozing.");
  let t = out.join('\n\n');
  if (t.length > 4000) t = t.slice(0, 3990).replace(/\n[^\n]*$/, '') + '\n…';
  return t;
}
