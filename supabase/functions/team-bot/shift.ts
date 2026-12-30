// 19.12.2026 (owner): the agent's WORKING DAY in JUMAVOY, the pure part (texts, buttons, parsing; tested in flow.test.ts):
//   «▶️ Kunni boshlash» → the card of the first route client → GPS sees the visit, 5 min later the questions → 5–10 voices →
//   «➡️ Keyingi mijoz» (or he drove away) → the finished report → he corrects / confirms → the owner confirms → next client →
//   … → «🏁 Kunni tugatish» → the total of the day → he confirms → the owner.
// Uzbek (Latin) for the agent, Russian for the owner. The flow itself (tables, Telegram, AI) is in flow.ts.
// deno-lint-ignore-file no-explicit-any
import { addDays, money, usd } from './report.ts';
import * as S from './shop.ts';
import * as V from './visit.ts';

const n = (v: any) => (Number.isFinite(+v) ? +v : 0);
const clip = (s: any, k: number) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > k ? t.slice(0, k - 1) + '…' : t; };
const first = (s: any) => String(s || '').split(/\s+/)[0];
export const dm = (d: any) => (d ? `${String(d).slice(8, 10)}.${String(d).slice(5, 7)}` : '');
const mUz = (v: any, c = 'USD') => money(v, c).replace('сум', "so'm");
const usd2 = (v: any) => { const x = Math.round(n(v) * 100) / 100; return Number.isInteger(x) ? usd(x) : '$' + x.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };

export const DAY = {
  ASK_FROM: '19:00',   // from then on the bot asks «is the day over?» — only when he is not at a client
  IDLE_MIN: 30,        // …and 30 min have passed since the last visit
  AGAIN_MIN: 60,       // «still working» (or silence) → asked again an hour later
  MAX_SILENT: 1,       // 30.12: one question a day (41 in a week, 9 answers) — without an answer the day closes itself
  CLOSE_AT: '23:30',   // closes by itself, marked «not confirmed by the agent»
  VISIT_TO: '21:00',   // visits are asked about until then (30.12: was 23:00 — «hisobot bering» came at 22:47)
};

// ───────────── reading the voices ─────────────
export const PROMPT = {
  fields: ` "prices": [{"brand": "марка масла", "product": "вязкость / название без объёма («5W-30», «ATF»)", "pack": "объём упаковки: «1L», «4L», «5L», «208L»; не сказал — пусто", "per": "l — цена названа за литр | pack — за упаковку (банку, канистру, бочку)", "ours": true|false — наше масло,
   "buy": число|null — почём КЛИЕНТ ПОКУПАЕТ (закупка у поставщика: oladi, olib kelyapti, kirim), "currency": "UZS"|"USD", "sell": число|null — почём КЛИЕНТ ПРОДАЁТ в своём магазине (sotadi, sotyapti, polkada), "sell_currency": "UZS"|"USD",
   "supplier": "у кого покупает", "terms": "отсрочка, бонус, акция, скидка — коротко", "stock": "сколько стоит / осталось", "top": true — сказал, что это масло продаётся лучше других}] — ВСЕ масла в магазине этого клиента, о которых сказал агент: каждая марка, вязкость и объём — отдельной строкой, и конкуренты, и НАШИ,
 "terms": "условия и договорённости: отсрочка, процент, бонус, договор, срок, какую цену хочет клиент; по-русски, или пусто",
 "talk_uz": "то же, что talk, по-узбекски (латиница)", "offered_uz": "offered по-узбекски", "answer_uz": "answer по-узбекски", "terms_uz": "terms по-узбекски", "why_not_uz": "why_not по-узбекски",`,
  rules: `ЦЕНЫ — главное в этом отчёте. Цена бывает двух видов, не путай: «100 mingdan oladi, 160 mingdan sotadi» → buy 100000, sell 160000. «ming» = 1000, «100 ming» = 100000 сум, «bir yarim» после «ming» — по смыслу. Не ясно, закупка это или продажа, — запиши в то поле, о котором спросили последним (строка с ❓), иначе buy. Названа только одна цена — второе поле null, НЕ считай её сам и не бери из memory или прайса.
Цена за литр (per = "l") — только если агент сказал «litri», «bir litr», «литр»; «4 litrlik 400 ming» — это упаковка 4L, per = "pack". Несколько вязкостей или объёмов одной марки — несколько строк.
Агент прислал много голосовых: собери ВСЕ цены из всех сообщений. Позже назвал другую цену того же масла — верна последняя. Сообщение с пометкой TUZATISH — исправление: оно главнее всего, что сказано раньше; исправь ровно то, что он назвал, остальное оставь.
В "competitors" пиши только акции, скидки, договоры и просто стоящий товар конкурентов; цены — в "prices".`,
};
const strip = (t: string) => String(t || '').replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
// the AI's JSON → the report: the usual fields (visit.ts) + every price of the shop + the Uzbek words the agent reads
export function parseFlow(text: string): any | null {
  const d: any = V.parseVisit(text); if (!d) return null;
  let j: any = {};
  try { j = JSON.parse(strip(text)); } catch { const m = strip(text).match(/\{[\s\S]*\}/); if (m) try { j = JSON.parse(m[0]); } catch { j = {}; } }
  d.prices = S.parsePrices(j.prices, j.competitors);
  d.others = d.competitors.filter((c: any) => ['promo', 'discount', 'contract', 'note'].includes(c.kind));
  // a competitor only mentioned («ZIC ham bor ekan») is a row too — with both prices still to be told
  d.prices = S.mergePrices([...d.prices, ...d.competitors.filter((c: any) => c.kind === 'product' && c.price == null && c.competitor)
    .map((c: any) => S.cleanPrice({ brand: c.competitor, product: c.product, terms: c.note })).filter((p: any) => p && !d.prices.some((x: any) => x.brand.toLowerCase() === p.brand.toLowerCase()))]);
  d.terms = clip(j.terms, 400);
  for (const k of ['talk', 'offered', 'answer', 'terms'] as const) d[k + '_uz'] = clip(j[k + '_uz'], 700);
  d.why_not_uz = clip(j.why_not_uz, 300);
  // one language given, the other forgotten — what he told is not «missing»
  for (const k of ['talk', 'offered', 'answer', 'terms']) if (!d[k]) d[k] = d[k + '_uz'];
  if (d.order && !d.order.why_not && d.order.made === false) d.order.why_not = d.why_not_uz;
  return d;
}

// ───────────── the agent's own edits (the app) ─────────────
export const TEXTS = ['contact', 'talk', 'offered', 'answer', 'terms', 'stock', 'next', 'order.what', 'order.why_not'] as const;
export const VALUES = ['next_date', 'order.made', 'order.sum', 'order.currency', 'payment.paid', 'payment.promise_amount', 'payment.promise_date', 'payment.currency'] as const;
const at = (o: any, path: string) => path.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
const put = (o: any, path: string, v: any) => { const k = path.split('.'), l = k.pop()!; let x = o; for (const p of k) x = x[p] ||= {}; x[l] = v; };
const UZ: Record<string, string> = { talk: 'talk_uz', offered: 'offered_uz', answer: 'answer_uz', terms: 'terms_uz', 'order.why_not': 'why_not_uz' };
export const shown = (d: any, path: string) => (UZ[path] && d?.[UZ[path]]) || at(d, path);
const same = (a: any, b: any) => (a ?? '') === (b ?? '');
// fix[path] = { v: what he typed, was: what the AI had }: words stay his; a number gives way only to a newer, THIRD value from a voice
export function applyFix(d: any, fix: Record<string, { v: any; was: any }> = {}) {
  const kept: typeof fix = {};
  for (const [path, f] of Object.entries(fix || {})) {
    if (path === 'wants') {
      const has = (p: any) => [...f.v.map((w: any) => w.product), ...(f.was || [])].some((x: string) => String(x).toLowerCase() === String(p).toLowerCase());
      d.wants = [...f.v, ...(d.wants || []).filter((w: any) => !has(w.product))]; kept[path] = f; continue;
    }
    const ai = at(d, path);
    if ((VALUES as readonly string[]).includes(path) && ai != null && ai !== '' && !same(ai, f.was) && !same(ai, f.v)) continue;
    put(d, path, f.v); if (UZ[path]) d[UZ[path]] = f.v;
    kept[path] = f;
  }
  if (Object.keys(kept).length) d.fix = kept; else delete d.fix;
  return d;
}
// a fresh reading of all the voices + what is kept from before (buttons, edits) → the data to save
export function mergeFlow(prev: any, fresh: any) {
  const old = prev && typeof prev === 'object' ? prev : {};
  let d: any = V.mergeVisit(old, fresh);
  const gone = old.gone || [];
  d.prices = S.applyPriceEdits(fresh.prices || [], old.prices || [], gone);
  if (gone.length) d.gone = gone;
  d = applyFix(d, old.fix);
  return finishData(d);
}
export function finishData(d: any) {
  d.competitors = S.toCompetitors(d.prices || [], d.others || []);
  d.miss = S.missingPrices(d.prices || [], d.manual || {}).length;
  return V.score(d);
}
const dateOk = (v: any) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null);
const num = (v: any) => { if (v === null || v === undefined || v === '') return null; const x = Number(String(v).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(x) && x >= 0 ? Math.round(x * 100) / 100 : null; };
// what the app sent → the new data + the lines that go into the transcript (so that the CRM sees what was changed by hand)
export function editVisit(prev: any, sent: any): { data: any; lines: string[] } {
  const d: any = JSON.parse(JSON.stringify(prev || {})), lines: string[] = [], fix: Record<string, { v: any; was: any }> = { ...(d.fix || {}) };
  d.order ||= {}; d.payment ||= {};
  const s = sent && typeof sent === 'object' ? sent : {};
  for (const path of [...TEXTS, ...VALUES]) {
    if (!(path in s)) continue;
    const raw = s[path];
    const v = path === 'order.made' ? (raw === true ? true : raw === false ? false : null)
      : path.endsWith('currency') ? (raw === 'UZS' ? 'UZS' : 'USD') : path.endsWith('_date') ? dateOk(raw)
      : ['order.sum', 'payment.paid', 'payment.promise_amount'].includes(path) ? num(raw) : clip(raw, 700);
    if (same(v, shown(d, path))) continue;
    fix[path] = { v, was: path in fix ? fix[path].was : at(d, path) ?? null };
    lines.push(`${path}: ${v ?? '—'}`);
  }
  if (Array.isArray(s.wants)) {
    const list = s.wants.slice(0, 12).filter((w: any) => String(w?.product || '').trim()).map((w: any) => ({ product: clip(w.product, 160), qty: clip(w.qty, 60), price: num(w.price), currency: w.currency === 'UZS' ? 'UZS' : 'USD', note: clip(w.note, 300) }));
    if (JSON.stringify(list) !== JSON.stringify((d.wants || []).map((w: any) => ({ product: w.product, qty: w.qty || '', price: w.price ?? null, currency: w.currency || 'USD', note: w.note || '' })))) {
      fix.wants = { v: list, was: [...new Set([...(fix.wants?.was || []), ...(d.wants || []).map((w: any) => w.product)])] }; d.wants = [];
      lines.push(`talablar: ${list.map((w: any) => [w.product, w.qty, w.price != null ? S.cash(w.price, w.currency) : ''].filter(Boolean).join(' ')).join('; ') || '—'}`);
    }
  }
  if (Array.isArray(s.prices)) {
    const e = S.editPrices(d.prices || [], s.prices);
    d.prices = e.prices; lines.push(...e.lines);
    d.gone = [...new Set([...(d.gone || []), ...e.gone])].filter(k => !e.prices.some(p => p.key === k));
    if (!d.gone.length) delete d.gone;
  }
  const keep = { ...d }; // the typed value wins at once, whatever the AI had
  for (const [path, f] of Object.entries(fix)) if (path !== 'wants') { put(keep, path, f.v); if (UZ[path]) keep[UZ[path]] = f.v; }
  if (fix.wants) applyFix(keep, { wants: fix.wants });
  if (Object.keys(fix).length) keep.fix = fix;
  if (typeof keep.is_report !== 'boolean') keep.is_report = true;
  return { data: finishData(keep), lines };
}

// ───────────── 21.12 (owner): the owner corrects a report himself in the CRM instead of sending it back ─────────────
// sent: only what he changed (Russian words), prices — the whole table with the keys of the old rows. A brand / a product renamed in the
// table is renamed in every text of the report too: «Cortex» → «Kortex» is typed once.
const RX = (s: string) => new RegExp(`(?<![\\p{L}\\d])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'giu');
export function renamer(prev: S.Price[], sent: any[]): (t: string) => string {
  const pairs: [RegExp, string][] = [];
  const add = (a: string, b: string, min: number) => { if (a && b && a !== b && a.length >= min) pairs.push([RX(a), b]); };
  for (const x of Array.isArray(sent) ? sent : []) {
    const old = prev.find(p => p.key === String(x?.key || '')), p = old && S.cleanPrice(x);
    if (old && p) { add(old.product, p.product, 4); add(old.brand, p.brand, 2); }
  }
  return t => pairs.reduce((s, [re, to]) => s.replace(re, () => to), t);
}
const deep = (v: any, f: (t: string) => string): any => typeof v === 'string' ? f(v) : Array.isArray(v) ? v.map(x => deep(x, f)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, f)])) : v;
export function ownerEdit(prev: any, sent: any): { data: any; lines: string[]; rename: (t: string) => string } {
  const s = { ...(sent && typeof sent === 'object' ? sent : {}) }, old = prev || {};
  // the owner reads the Russian words, the agent the Uzbek ones: an untouched Russian text is not an edit
  for (const p of TEXTS) if (p in s && same(clip(s[p], 700), clip(at(old, p), 700))) delete s[p];
  const rename = renamer(old.prices || [], s.prices), e = editVisit(old, s), lines = [...e.lines];
  let d: any = e.data;
  for (const k of ['problems', 'requests'] as const) if (Array.isArray(s[k])) {
    const l = s[k].map((x: any) => clip(x, 300)).filter(Boolean).slice(0, 12);
    if (JSON.stringify(l) !== JSON.stringify(d[k] || [])) { d[k] = l; lines.push(`${k}: ${l.join('; ') || '—'}`); }
  }
  const { prices, gone, ...words } = d;
  d = { ...deep(words, rename), prices, ...(gone ? { gone } : {}) };
  return { data: finishData(d), lines, rename };
}

// ───────────── the questions, 5 minutes after he came in ─────────────
export function flowQuestions(v: { agent: string; client: string; started: string; ended: string | null; minutes: number }, f: any, known: any[] = [], extra: string[] = []) {
  const out = [v.ended ? `🏪 ${v.client} — chiqdingiz (${v.minutes} daqiqa, ${v.started}–${v.ended}).` : `🏪 ${v.client} — ${v.minutes} daqiqadan beri shu yerdasiz (${v.started} dan).`];
  const crm = [f?.debt != null && f.debt > 0.5 && `qarzi ${usd(f.debt)}`, f?.due > 0.5 && `${f.late ? "muddati o'tgan" : 'yaqin kunda'} to'lov ${usd(f.due)}`, f?.last_buy && `oxirgi zakaz ${dm(f.last_buy)}`].filter(Boolean);
  if (crm.length) out.push(`📊 CRM: ${crm.join(', ')}.`);
  if (f?.linko) out.push(`LINKO: ${f.linko}.`);
  out.push(`${first(v.agent)} aka, 5–10 ta ovozli xabar yuborsangiz ham bo'ladi — hammasini bitta hisobotga yig'aman:`);
  const was = known.filter(p => !p.ours).slice(0, 8), ours = known.filter(p => p.ours).slice(0, 6);
  out.push(`1️⃣ RAQOBATCHI NARXLARI (eng muhimi). Do'kondagi HAR BIR raqobatchi moyi bo'yicha:
• marka, qovushqoqlik, hajmi (litri yoki bankasi)
• qanchadan OLADI va qanchadan SOTADI
• kimdan oladi, qanday shartda (muddat, bonus), qaysi biri ko'p ketadi
Masalan: «Valvoline 5W-30, litri 100 mingdan oladi, 160 mingdan sotadi»${was.length ? `\nO'tgan safar (o'zgardimi?):\n${was.map(p => `   – ${S.priceRowText({ ...p, terms: '', stock: '', supplier: '' })}`).join('\n')}` : ''}`);
  out.push(`2️⃣ BIZNING MOYLAR: har birini qanchadan SOTYAPTI, nechta qoldi?${ours.length ? `\nO'tgan safar: ${ours.map(p => `${S.nameOf(p)} — ${S.cash(p.sell, p.sell_currency)}`).join('; ')}` : ''}`);
  out.push(`3️⃣ SUHBAT: kim bilan gaplashdingiz, nima taklif qildingiz, u nima dedi?
4️⃣ KELISHUV: qanday shartga kelishdingiz? U qaysi moyni, nechta va QANDAY NARXDA olmoqchi?
5️⃣ ZAKAZ VA TO'LOV: zakaz bo'ldimi, bo'lmasa — nega? Qarzni qachon, qancha to'laydi?
6️⃣ KEYINGI QADAM: qachon qaytasiz, nima olib borasiz?${extra.map((x, i) => `\n${7 + i}. ${x}`).join('')}`);
  out.push('Ketayotganda «➡️ Keyingi mijoz» ni bosing — tayyor hisobotni yuboraman, tekshirib tasdiqlaysiz.');
  return out.join('\n\n');
}
// ───────────── 30.12 (owner: «короткий отчёт, меньше сообщений») ─────────────
// A visit had up to seven messages (the card, the long questions, «chiqdingiz», «yana ayting: 6 ta savol», the report, «tasdiqlandi»,
// «keyingi mijozga qanday borasiz») and one of five visits got a report. Now: he leaves → ONE message (what to say in 20 seconds + the
// next client in short); he says it → the finished report with at most ONE question; he confirms → the next client in the same message.
export const SAY = "🎤 Bitta ovozli yetadi, 20–30 soniya: zakaz bo'ldimi (yo'q bo'lsa — nega), pul oldingizmi, mijoz qaysi moyni va qancha so'radi, raqobatchi narxi, qachon qaytasiz.\nYopiq bo'lsa — «yopiq ekan» deng.";
export function leftText(v: { client: string; minutes: number }, f: any, extra: string[] = []) {
  const crm = [f?.debt != null && f.debt > 0.5 && `qarzi ${usd(f.debt)}`, f?.due > 0.5 && f.late && `muddati o'tgan ${usd(f.due)}`, f?.linko && `LINKO: ${f.linko}`].filter(Boolean);
  return [`🚗 «${v.client}» dan chiqdingiz${v.minutes ? ` (${v.minutes} daqiqa)` : ''}.${crm.length ? `\n📊 ${crm.join(' · ')}` : ''}`, SAY, ...extra.slice(0, 1).map(x => `❗ ${x}`)].join('\n\n');
}
// the card in five–seven lines; everything else is in the panel
export function shortCard(c: Card, rate: number | null = null) {
  const r = c.row || {}, late = sumLate(c), last = c.last, ag = c.agreed[0] || (last?.next ? `${dm(last.day)}: ${last.next}` : '');
  const riv = c.prices.filter(p => !p.ours).slice(0, 3).map(p => S.priceRowText({ ...p, terms: '', stock: '', supplier: '' }, 'uz', rate));
  const goal = c.offer[0] || c.ask[0] || (riv.length ? '' : 'raqobatchi moyi narxini bilib oling (oladi / sotadi)');
  return [`🏪 ${c.place ? c.place + ' · ' : ''}${c.client}${c.arrive ? ` · ⏰ ${c.arrive}` : ''}`, r.phone && `📞 ${r.phone}`,
    `💰 ${r.debt == null ? "CRM da yo'q" : n(r.debt) > 0.5 ? `qarzi ${usd2(r.debt)}${late ? `, muddati o'tgan ${usd2(late)}` : ''}` : "qarzi yo'q"}${r.lastBuy ? ` · oxirgi zakaz ${dm(r.lastBuy)}` : ''}`,
    ag && `🤝 ${clip(ag, 160)}`, !ag && last && (last.note || last.summary) && `🕘 ${dm(last.day)}: ${clip(last.note || last.summary, 140)}`,
    riv.length && `🥊 ${riv.join('; ')}`, goal && `🎯 ${clip(goal, 160)}`].filter(Boolean).join('\n');
}
const sumLate = (c: Card) => c.cal.filter(x => x.st !== 'paid' && (x.st === 'late' || x.d < c.today)).reduce((s, x) => s + n(x.s), 0);
// the one thing worth asking: the order and why not → the overdue money → the competitor's price. null — enough
export function oneAsk(d: any, facts: any = null): string | null {
  const o = d?.order || {}, p = d?.payment || {}, m = d?.manual || {};
  if (o.made == null) return "Zakaz bo'ldimi? Bo'lmasa — nega?";
  if (o.made === false && !o.why_not && !d?.why_not_uz) return "Nega zakaz bo'lmadi?";
  if (facts?.late && n(facts?.due) > 0.5 && p.paid == null && p.promise_amount == null && !p.promise_date && m.p !== 'none') return `Muddati o'tgan ${usd(facts.due)} ni qachon to'laydi?`;
  if (!(d?.prices || []).some((x: any) => !x.ours) && m.c !== 'none' && m.x !== 'none') return 'Do\'konda kimning moyi bor, qanchadan oladi va sotadi?';
  return null;
}
// what is silent: the prices first, then the seven points (the price point is asked by the prices themselves)
export function missList(d: any) {
  const prices = S.missingPrices(d?.prices || [], d?.manual || {}).map(x => x.text);
  const pts = V.silentPoints(d).filter(p => p.k !== 6).map(p => (p.k === 4 && d?.order?.made === false ? p.no! : p.q));
  return { prices, points: pts, all: [...prices, ...pts] };
}
export const MANUAL: Record<string, { line: string; set: any }> = {
  ...V.MANUAL,
  u0: { line: "Bizning moyimiz do'konda yo'q (tugma)", set: { u: 'none' } },
  x0: { line: "Qolgan narxlarni aytmadi / bilmaydi (tugma)", set: { x: 'none' } },
};
// the answer to one voice: what was understood so far, what is still needed; he may go on or press «Keyingi mijoz»
export function stepText(d: any, pieces: number, rate: number | null = null, facts: any = null) {
  const one = pieces > 1 ? null : oneAsk(d, facts), pr = (d.prices || []) as S.Price[];
  const out = [`✅ Yozib oldim${pieces > 1 ? ` (${pieces}-xabar)` : ''}.`];
  if (pr.length) out.push('💰 Narxlar:\n' + pr.slice(-12).map(p => `• ${S.priceRowText({ ...p, terms: '', supplier: '', stock: '' }, 'uz', rate)}`).join('\n') + (pr.length > 12 ? `\n… jami ${pr.length} ta` : ''));
  out.push(one ? `❓ ${one}` : '👍 Yetarli. Chiqqaningizda tayyor hisobotni yuboraman.');
  return out.join('\n\n');
}
export function stepKb(id: number, d: any) {
  const rows: any[] = [], pr = (d?.prices || []) as S.Price[], m = d?.manual || {}, miss = S.missingPrices(pr, m);
  if (!pr.some(p => !p.ours) && m.c !== 'none' && m.x !== 'none') rows.push([{ text: "🚫 Raqobatchi moyi yo'q", callback_data: `vr:c0:${id}` }]);
  if (!pr.some(p => p.ours) && m.u !== 'none' && m.x !== 'none') rows.push([{ text: "🚫 Bizning moy yo'q", callback_data: `vr:u0:${id}` }]);
  if (pr.length && miss.length) rows.push([{ text: '🤷 Qolgan narxlarni aytmadi', callback_data: `vr:x0:${id}` }]);
  if (d?.order?.made == null) rows.push([{ text: "✅ Zakaz bo'ldi", callback_data: `vr:o1:${id}` }, { text: "❌ Zakaz bo'lmadi", callback_data: `vr:o0:${id}` }]);
  rows.push([{ text: "👀 Hisobotni ko'rish", callback_data: `vr:see:${id}` }, { text: '➡️ Keyingi mijoz', callback_data: 'sh:next' }]);
  return { inline_keyboard: rows };
}

// ───────────── the finished report, for the agent (Uzbek) ─────────────
const wantLine = (w: any, uz = true) => [w.product, w.qty, w.price != null ? S.cash(w.price, w.currency, uz ? 'uz' : 'ru') : ''].filter(Boolean).join(' — ') + (w.note ? ` (${clip(w.note, 120)})` : '');
export function reportLines(d: any, uz: boolean, rate: number | null) {
  const t = (p: string) => clip(uz ? shown(d, p) : at(d, p), 700), o = d?.order || {}, p = d?.payment || {}, cash = (v: any, c: any) => S.cash(v, c || 'USD', uz ? 'uz' : 'ru');
  const L = uz ? { with: 'Kim bilan', talk: 'Suhbat', off: 'Taklif', ans: 'Javobi', terms: 'Shartlar', want: 'Mijoz xohlaydi', ord: 'Zakaz', yes: "bo'ldi", no: "bo'lmadi", pay: "To'lov", paid: "to'ladi", prom: "va'da", left: 'Bizning qoldiq', next: 'Keyingi qadam' }
    : { with: 'С кем', talk: 'Разговор', off: 'Предложил', ans: 'Ответ', terms: 'Условия', want: 'Клиент хочет', ord: 'Заказ', yes: 'есть', no: 'нет', pay: 'Оплата', paid: 'заплатил', prom: 'обещал', left: 'Остаток нашего', next: 'Дальше' };
  const out: string[] = [];
  const head = [t('contact') && `👤 ${L.with}: ${t('contact')}`, t('talk') && `💬 ${L.talk}: ${t('talk')}`, t('offered') && `🎁 ${L.off}: ${t('offered')}`, t('answer') && `🗣 ${L.ans}: ${t('answer')}`, t('terms') && `🤝 ${L.terms}: ${t('terms')}`].filter(Boolean);
  if (head.length) out.push(head.join('\n'));
  const pb = S.pricesBlock(d?.prices || [], uz ? 'uz' : 'ru', rate); if (pb) out.push(pb);
  const ot = (d?.others || []).map((c: any) => `• ${[c.competitor, c.product, c.price != null ? cash(c.price, c.currency) : ''].filter(Boolean).join(' ')}${c.note ? ` — ${clip(c.note, 160)}` : ''}`);
  if (ot.length) out.push(`🏷 ${uz ? 'Raqobatchi aksiyasi / sharti' : 'Акции и условия конкурентов'}:\n${ot.join('\n')}`);
  if (d?.wants?.length) out.push(`⭐ ${L.want}:\n${d.wants.map((w: any) => `• ${wantLine(w, uz)}`).join('\n')}`);
  const pays = [p.paid != null && `${L.paid} ${cash(p.paid, p.currency)}`, (p.promise_amount != null || p.promise_date) && `${L.prom} ${[p.promise_amount != null ? cash(p.promise_amount, p.currency) : '', p.promise_date ? dm(p.promise_date) : ''].filter(Boolean).join(' — ')}`].filter(Boolean);
  const why = uz ? d?.why_not_uz || o.why_not : o.why_not;
  const tail = [o.made != null && `🛒 ${L.ord}: ${o.made ? [L.yes, o.what, o.sum != null ? cash(o.sum, o.currency) : ''].filter(Boolean).join(' — ') : `${L.no}${why ? ` — ${why}` : ''}`}`,
    pays.length && `💵 ${L.pay}: ${pays.join(', ')}`, d?.stock && `📦 ${L.left}: ${d.stock}`, d?.next && `➡️ ${L.next}: ${d.next}${d.next_date ? ` (${dm(d.next_date)})` : ''}`].filter(Boolean);
  if (tail.length) out.push(tail.join('\n'));
  return out;
}
export function reviewText(v: { client: string; time: string; minutes: number; voices: number; note?: string; facts?: any }, d: any, rate: number | null = null) {
  const one = v.voices > 1 || v.note ? null : oneAsk(d, v.facts);
  return [...(v.note ? [`↩️ Rahbar qaytardi: «${clip(v.note, 500)}»`] : []),
    `📋 Tayyor hisobot — ${v.client}\n🕘 ${v.time}${v.minutes ? ` (${v.minutes} daqiqa)` : ''}${v.voices ? ` · ${v.voices} ta ovozli xabar` : ''}`,
    ...reportLines(d, true, rate),
    ...(one ? [`❓ ${one}\n(ovozda qo'shib ayting — yoki shundayligicha tasdiqlang)`] : []),
    "To'g'ri bo'lsa — ✅, rahbarga ketadi. Xato bo'lsa — ✏️ bosib ayting."].join('\n\n');
}
export const reviewKb = (id: number, url: string) => ({ inline_keyboard: [[{ text: "✅ To'g'ri, tasdiqlayman", callback_data: `vr:ok:${id}` }],
  [{ text: '✏️ Xatoni aytaman', callback_data: `vr:fix:${id}` }, { text: "📱 Qo'lda tuzataman", web_app: { url } }]] });
export const FIX_ASK = (client: string) => `✏️ «${client}» — nima noto'g'ri? Ovozli yoki yozib ayting, masalan: «Valvoline 5W-30 sotish narxi 160 emas, 165 ming» yoki «ZIC emas, Mannol edi».`;

// ───────────── the same report, for the owner (Russian) ─────────────
export function ownerText(v: { agent: string; client: string; day: string; time: string; minutes: number; debt?: number | null; score?: number }, d: any, rate: number | null = null) {
  const m = missList(d);
  return [`📋 ${v.client}\n${v.agent} · ${dm(v.day)}, ${v.time}${v.minutes ? ` (${v.minutes} мин)` : ''}${n(v.debt) > 0.5 ? ` · долг ${usd2(v.debt)}` : ''}\n✅ Агент прочитал и подтвердил`,
    ...reportLines(d, false, rate),
    ...(d?.problems?.length ? [`❗️ ${d.problems.join('; ')}`] : []), ...(d?.requests?.length ? [`🙏 Просит: ${d.requests.join('; ')}`] : []),
    ...(m.all.length ? [`⚠️ Не узнал: ${m.prices.length ? `цены — ${m.prices.length}` : ''}${m.prices.length && m.points.length ? ', ' : ''}${m.points.length ? `вопросы — ${m.points.length}` : ''}`] : []),
    'Подтвердите — сведения и цены попадут в базу CRM.'].join('\n\n');
}
export const ownerKb = (id: number, crm: string) => ({ inline_keyboard: [[{ text: '✅ Подтвердить', callback_data: `tv:ok:${id}` }, { text: '↩️ Вернуть агенту', callback_data: `tv:back:${id}` }], [{ text: 'Открыть в CRM', url: crm }]] });

// ───────────── the card of a client before the visit ─────────────
export type Card = {
  client: string; place: string; arrive?: string; row: any; card: any; cal: any[]; once: any[]; long: any[]; stock?: string;
  ask: string[]; offer: string[]; agreed: string[]; last?: any; dossier?: string; prices: any[]; today: string;
};
const PART: Record<string, string> = { paid: "to'langan", late: "muddati o'tgan", wait: 'kutilmoqda' };
export function cardText(c: Card, rate: number | null = null) {
  const r = c.row || {}, out: string[] = [`🏪 ${c.place ? c.place + ' · ' : ''}${c.client}${c.arrive ? `\n⏰ Yetib borish: ${c.arrive}` : ''}${r.phone ? `\n📞 ${r.phone}` : ''}${r.landmark ? `\n📍 ${r.landmark}` : ''}`];
  const open = c.cal.filter(x => x.st !== 'paid'), late = open.filter(x => x.st === 'late' || x.d < c.today), soon = open.filter(x => !late.includes(x)).slice(0, 2), sum = (a: any[]) => a.reduce((s, x) => s + n(x.s), 0);
  const ord = (Array.isArray(c.card?.ord) ? c.card.ord : []).slice(-3).reverse(), pay = (Array.isArray(c.card?.pay) ? c.card.pay : []).slice(-2).reverse();
  out.push([`💰 Qarzi: ${r.debt == null ? "ma'lumot yo'q" : n(r.debt) > 0.5 ? usd2(r.debt) : "yo'q"}`, late.length && `   ⏰ muddati o'tgan: ${usd2(sum(late))}`, ...soon.map(x => `   📅 ${dm(x.d)} — ${usd2(x.s)}`),
    ord.length ? `🛒 Zakazlari: ${ord.map((o: any) => `${dm(o.d)} ${usd2(o.s)}`).join(', ')}` : r.lastBuy ? `🛒 Oxirgi zakaz: ${dm(r.lastBuy)}` : '🛒 Zakaz: hali olmagan',
    pay.length ? `💵 To'lovlari: ${pay.map((o: any) => `${dm(o.d)} ${usd2(o.s)}`).join(', ')}` : r.lastPay ? `💵 Oxirgi to'lov: ${dm(r.lastPay)}` : ''].filter(Boolean).join('\n'));
  const ct: string[] = [];
  for (const k of c.long.slice(0, 3)) {
    const ms = Array.isArray(k.months) ? k.months : [], plan = sum(ms.map((m: any) => ({ s: m.plan }))), paid = sum(ms.map((m: any) => ({ s: m.paid }))), cur = ms.find((m: any) => m.from <= c.today && c.today <= m.to) || ms.find((m: any) => m.st !== 'paid');
    ct.push(`• ${k.title} — ${ms.length} oylik (${dm(k.start)} dan): jami ${usd2(plan)}, to'langan ${usd2(paid)}${cur ? `\n   shu oy: reja ${usd2(cur.plan)}, ${cur.paid != null ? `to'landi ${usd2(cur.paid)}` : PART[cur.st] || ''}, muddat ${dm(cur.to)}` : ''}`);
  }
  for (const k of c.once.filter((k: any) => k.parts?.some?.((x: any) => x.st !== 'paid') ?? true).slice(0, 3)) ct.push(`• ${dm(k.d)} zakazi ${usd2(k.s)}${k.disc ? `, chegirma ${k.disc}%` : ''}${k.cond ? ` — ${clip(k.cond, 120)}` : ''}`);
  out.push(ct.length ? `📑 Shartnomalar:\n${ct.join('\n')}` : "📑 Shartnoma: yo'q");
  const ag = [...c.agreed.map(a => `• ${a}`), c.last?.next && !c.agreed.includes(c.last.next) ? `• ${dm(c.last.day)}: ${c.last.next}` : ''].filter(Boolean);
  if (ag.length) out.push(`🤝 Kelishilgan:\n${ag.join('\n')}`);
  if (c.last && (c.last.note || c.last.summary || c.last.order)) out.push(`🕘 Oxirgi tashrif ${dm(c.last.day)}: ${[c.last.note || c.last.summary, c.last.order].filter(Boolean).join(' · ')}`);
  if (c.dossier) out.push(`🧠 ${clip(c.dossier, 600)}`);
  if (c.stock) out.push(`📦 Undagi qoldiq: ${c.stock}`);
  if (c.prices.length) out.push(`💰 Do'kondagi narxlar:\n${c.prices.slice(0, 10).map(p => { const v = S.versus(p, rate); return `• ${S.priceRowText({ ...p, terms: '', stock: '' }, 'uz', rate)} (${dm(p.day)})${v && !p.ours ? `\n   ↔ ${S.versusText(v)}` : ''}`; }).join('\n')}`);
  const goal = [...c.ask.map(a => `❓ ${a}`), ...c.offer.map(a => `🛒 ${a}`),
    c.prices.some(p => !p.ours) ? "💰 raqobatchi narxlari o'zgarganini tekshiring (oladi / sotadi)" : "💰 har bir raqobatchi moyini qanchadan OLADI va SOTADI — bilib oling",
    c.prices.some(p => p.ours && p.sell != null) ? '' : '💰 bizning moylarni qanchadan sotayotganini bilib oling', "⭐ qaysi moyni, nechta va qanday narxda olmoqchi — so'rang"].filter(Boolean);
  out.push(`🎯 BUGUNGI MAQSAD:\n${goal.map(g => `• ${g}`).join('\n')}`);
  return out.join('\n\n');
}

// ───────────── moving between the clients ─────────────
export const BTN = { start: '▶️ Kunni boshlash', next: '➡️ Keyingi mijoz', end: '🏁 Kunni tugatish', panel: '📱 Panel' };
// the buttons under the message field: always at hand while he drives (a plain keyboard may not open the panel — Telegram signs
// nothing there — so the panel is the menu button and the inline buttons)
export const dayKeyboard = { keyboard: [[{ text: BTN.next }], [{ text: BTN.end }]], resize_keyboard: true, is_persistent: true };
export function dayWord(text: string): '' | 'start' | 'next' | 'end' {
  const t = String(text || '').replace(/[^\p{L}\s]/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
  return t === 'kunni boshlash' || t === 'kun boshlash' ? 'start' : t === 'keyingi mijoz' ? 'next' : t === 'kunni tugatish' ? 'end' : '';
}
// above the card that comes by itself, before the visit (21.12)
export const HEAD = { first: "1️⃣ BUGUNGI BIRINCHI MIJOZ — borishdan oldin o'qib oling:", next: "➡️ KEYINGI MIJOZ (marshrut bo'yicha) — yo'lda tanishib oling:" };
export function nextText(done: number, total: number, next: string | null) {
  return next ? `Keyingi mijozga qanday borasiz?\n🗺 Marshrut bo'yicha navbatdagi: ${next}\n(marshrutda ${done}/${total} ta mijozga kirildi)`
    : total ? `🎉 Marshrutdagi hamma mijozlar ko'rildi (${done}/${total}). Yana kimgadir kirasizmi?` : "Bugun marshrut yo'q. Qaysi mijozga borasiz?";
}
export const nextKb = (next: string | null, url: string) => ({ inline_keyboard: [
  ...(next ? [[{ text: `🗺 Marshrut bo'yicha: ${clip(next, 40)}`, callback_data: 'sh:route' }]] : []),
  [{ text: '↪️ Marshrutdan tashqari', callback_data: 'sh:off' }, { text: '📱 Ro\'yxatdan tanlash', web_app: { url } }],
  ...(next ? [[{ text: "⏭ Bu mijozni o'tkazib yuborish", callback_data: 'sh:skip' }]] : []),
  [{ text: BTN.end, callback_data: 'sh:end' }]] });
export const silentKb = (id: number) => ({ inline_keyboard: [[{ text: '🎤 Hozir aytaman', callback_data: `vr:go:${id}` }], [{ text: "🚪 Mijoz yo'q edi", callback_data: `vr:absent:${id}` }, { text: '⏭ Mijoz emas', callback_data: `vr:skip:${id}` }], [{ text: '🕒 Keyinroq aytaman', callback_data: 'sh:later' }]] });

// ───────────── the total of the day ─────────────
const ST_UZ: Record<string, string> = { absent: "mijoz yo'q edi", missed: "hisobot yo'q", linko: "hisobot yo'q (LINKO)", crm: 'tashrifsiz', open: 'tasdiqlanmagan', review: 'tasdiqlanmagan', skipped: 'mijoz emas' };
const ST_RU: Record<string, string> = { absent: 'клиента не было', missed: 'без отчёта', linko: 'без отчёта (есть в LINKO)', crm: 'без визита', open: 'агент не подтвердил', review: 'агент не подтвердил', skipped: 'не клиент' };
export function dayBlocks(rep: any, lang: 'uz' | 'ru', rate: number | null = null) {
  const uz = lang === 'uz', t = rep.totals || {}, st = uz ? ST_UZ : ST_RU;
  const c = rep.clients || [], visited = c.filter((e: any) => e.status !== 'crm' && e.status !== 'skipped');
  const prices = visited.flatMap((e: any) => e.prices || []), riv = prices.filter((p: any) => !p.ours).length, our = prices.length - riv;
  const head = uz ? [`🏁 Kun yakuni — ${first(rep.agent)} aka, ${dm(rep.day)}${rep.from ? `, ${rep.from}–${rep.to || ''}` : ''}`,
    `👣 Tashriflar: ${visited.length}${t.planned != null ? ` (marshrutda ${t.planned})` : ''} · hisobot ${t.reports}${t.no_report ? ` · hisobotsiz ${t.no_report}` : ''}`,
    `🛒 Zakazlar (LINKO): ${t.orders_n} ta, ${usd2(t.orders)} · 💵 to'lovlar: ${usd2(t.paid)}${t.promised ? ` · va'da: ${usd2(t.promised)}` : ''}`,
    `💰 Narxlar: raqobatchi ${riv} ta, bizniki ${our} ta · ⭐ talablar: ${t.wants_n || 0}`]
    : [`🏁 Итог дня — ${rep.agent}, ${dm(rep.day)}${rep.from ? `, ${rep.from}–${rep.to || ''}` : ''}`,
      `👣 Визиты: ${visited.length}${t.planned != null ? ` (в маршруте ${t.planned})` : ''} · с отчётом ${t.reports}${t.no_report ? ` · без отчёта ${t.no_report}` : ''}`,
      `🛒 Заказы (по LINKO): ${t.orders_n}, ${usd2(t.orders)} · 💵 оплаты: ${usd2(t.paid)}${t.promised ? ` · обещано: ${usd2(t.promised)}` : ''}`,
      `💰 Цены: конкурентов ${riv}, наших ${our} · ⭐ заявки: ${t.wants_n || 0}`];
  const blocks = visited.map((e: any, i: number) => {
    const r = e.report, rows = [`${i + 1}. ${e.time ? e.time + ' · ' : ''}${e.client}${e.minutes ? ` (${e.minutes} ${uz ? 'daq' : 'мин'})` : ''}${st[e.status] ? ` — ${st[e.status]}` : ''}`];
    const o = r?.order, w = uz ? { ord: 'zakaz', no: "zakaz yo'q", paid: "to'lov", prom: "va'da" } : { ord: 'заказ', no: 'заказа нет', paid: 'оплата', prom: 'обещал' };
    const m = [e.ord > 0 ? `🛒 ${w.ord} ${usd2(e.ord)}` : o?.made === true ? `🛒 ${w.ord}${o.what ? ': ' + clip(o.what, 80) : ''}${o.sum != null ? ' — ' + S.cash(o.sum, o.currency, lang) : ''}` : o?.made === false ? `${w.no}${o.why_not ? ': ' + clip(o.why_not, 80) : ''}` : '', e.paid > 0 ? `💵 ${w.paid} ${usd2(e.paid)}` : '',
      r?.payment?.promise_amount != null || r?.payment?.promise_date ? `${w.prom} ${[r.payment.promise_amount != null ? S.cash(r.payment.promise_amount, r.payment.currency, lang) : '', dm(r.payment.promise_date)].filter(Boolean).join(' — ')}` : ''].filter(Boolean);
    if (m.length) rows.push('   ' + m.join(' · '));
    const a = clip(uz ? e.agreed_uz || r?.answer : r?.answer, 160); if (a) rows.push(`   🤝 ${a}`);
    for (const p of e.prices || []) rows.push(`   ${p.ours ? '🛢' : '🥊'} ${S.priceRowText({ ...p, terms: '', supplier: '', stock: '' }, lang, rate)}`);
    for (const x of r?.wants || []) rows.push(`   ⭐ ${wantLine(x, uz)}`);
    if (r?.next) rows.push(`   ➡️ ${clip(r.next, 120)}${r.next_date ? ` (${dm(r.next_date)})` : ''}`);
    return rows.join('\n');
  });
  const tail = rep.skipped?.length ? [`🚫 ${uz ? 'Kirilmagan' : 'Не заехал'} (${rep.skipped.length}): ${rep.skipped.slice(0, 20).join(', ')}`] : [];
  return { head: head.join('\n'), blocks: [...blocks, ...tail] };
}
export const dayKb = (id: number, url: string) => ({ inline_keyboard: [[{ text: "✅ To'g'ri, tasdiqlayman", callback_data: `sh:ok:${id}` }], [{ text: '🚗 Hali ishlayapman', callback_data: 'sh:back' }, { text: "📱 Panelda ko'rish", web_app: { url } }]] });
export const askEndText = (k: number) => `🌙 Ish kuni tugadimi? Bugun ${k} ta tashrif bo'ldi.`;
export const askEndKb = { inline_keyboard: [[{ text: '🏁 Ha, kunni yakunlayman', callback_data: 'sh:end' }], [{ text: '🚗 Hali ishlayapman', callback_data: 'sh:back' }]] };

// is it time to ask «is the day over?» (pure): from 19:00, he is not at a client, 30 min since the last visit, not asked lately
export function shouldAskEnd(s: any, o: { time: string; now: number; lastEnd: number | null; inside: boolean }) {
  if (s.status !== 'active' || o.time < DAY.ASK_FROM || o.time >= DAY.CLOSE_AT || o.inside) return false;
  if (s.ask_after && Date.parse(s.ask_after) > o.now) return false;
  if (n(s.data?.asks) >= DAY.MAX_SILENT) return false;
  return o.lastEnd == null || o.now - o.lastEnd >= DAY.IDLE_MIN * 60e3;
}
export { addDays };
