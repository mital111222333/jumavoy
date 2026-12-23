// 19.12.2026 (owner): the prices IN THE CLIENT'S SHOP — for every oil there (the competitors' and ours): for how much the client BUYS
// it and for how much he SELLS it, from whom, on what terms; what is still not told; how a competitor's price compares with ours.
// Pure functions only (tested in flow.test.ts); flow.ts reads and writes the table client_prices
// (migration 20261219000001_agent_day.sql). Numbers are never corrected here: what the agent said is what is kept.
// deno-lint-ignore-file no-explicit-any
import { analogs, findPrice, viscosity } from './price.ts';
import { fixTerms, OWN, RIVALS } from './vocab.ts';
import { norm } from './kb.ts';

const r2 = (v: number) => Math.round(v * 100) / 100;
const clip = (s: any, k: number) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > k ? t.slice(0, k - 1) + '…' : t; };
const num = (v: any) => { if (v === null || v === undefined || v === '') return null; const x = Number(String(v).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(x) && x > 0 ? r2(x) : null; };
const cur = (v: any, amount: any) => (v === 'UZS' || v === 'USD' ? v : Number(amount) > 2000 ? 'UZS' : 'USD');
const tight = (s: any) => norm(s).replace(/ /g, '');

export type Price = {
  key: string; ours: boolean; brand: string; product: string; pack: string; per: 'l' | 'pack';
  buy: number | null; currency: 'UZS' | 'USD'; sell: number | null; sell_currency: 'UZS' | 'USD';
  supplier: string; terms: string; stock: string; top: boolean;
  man?: Record<string, any>; // what the agent typed himself in the app: field → the value the AI had before it
};
export const FIELDS = ['buy', 'currency', 'sell', 'sell_currency', 'supplier', 'terms', 'stock', 'top'] as const;

// «4 litr», «4л», «4L» → «4L»; a drum → «208L»; nothing said → ''
export function packOf(...texts: any[]) {
  for (const s of texts) {
    const t = String(s || '').toLowerCase().replace(',', '.');
    const m = t.match(/(?:^|[^\d.wвv-])(\d+(?:\.\d+)?)\s*(?:l|л|litr\w*|литр\S*)(?![a-zа-я])/);
    if (m) return `${+m[1]}L`;
    if (/bochka|бочк|barrel/.test(t)) return '208L';
  }
  return '';
}
export const litres = (pack: string) => { const m = String(pack || '').match(/^(\d+(?:\.\d+)?)L$/); return m ? +m[1] : 0; };
const OWN_T = OWN.map(tight), RIVAL_T = RIVALS.map(tight);
const ownName = (s: any) => { const k = tight(s); return !!k && OWN_T.some(o => k.startsWith(o)); };
export const priceKey = (p: { brand: any; product: any; pack: any; per: any }) => {
  // «5W-30», «5w30» and «5 W 30» are one oil; the pack is a part of the key, the words «моторное масло» are not
  const v = viscosity(p.product), rest = norm(String(p.product || '').replace(/(\d{1,2})\s*[wWвВvV]\s*-?\s*(\d{2})/g, ' ')).split(' ').filter(w => w && !/^(moy|moyi|motor|maslo|motornoe|litr|li|l)$/.test(w)).join('');
  return [tight(p.brand), v + rest, String(p.pack || '').toLowerCase(), p.per === 'l' ? 'l' : 'pack'].join('|');
};

// one row of the AI / of the app → a clean one; null — nothing to keep
export function cleanPrice(x: any): Price | null {
  if (!x || typeof x !== 'object') return null;
  let brand = fixTerms(clip(x.brand ?? x.competitor, 120)), product = fixTerms(clip(x.product, 160));
  if (!brand && !product) return null;
  // the pack goes out of the product's name into its own field: «5W-30 4L» is the same oil as «5W-30» + «4L»
  const pack = packOf(x.pack, product);
  if (pack) product = clip(product.replace(/(^|[^\d.wWвВ-])\d+(?:[.,]\d+)?\s*(?:l|л|litr\S*|литр\S*)(?![a-zа-я])/gi, '$1'), 160);
  // ours — by the name; «ours: true» is believed only when the name is not a known competitor
  const ours = ownName(brand) || (!brand && ownName(product)) || (x.ours === true && !RIVAL_T.includes(tight(brand)));
  if (!brand) { if (ours) brand = OWN.find(o => tight(product).startsWith(tight(o))) || 'MITAL'; else { brand = product; product = ''; } }
  const per = x.per === 'l' ? 'l' : 'pack', buy = num(x.buy), sell = num(x.sell);
  const row: Price = { key: '', ours, brand, product, pack, per, buy, currency: cur(x.currency, buy ?? sell) as Price['currency'],
    sell, sell_currency: cur(x.sell_currency, sell ?? buy) as Price['currency'],
    supplier: clip(x.supplier, 120), terms: clip(x.terms, 300), stock: clip(x.stock, 120), top: x.top === true };
  row.key = priceKey(row);
  return row;
}
// the same oil named twice in one report (bought in one voice, sold in another) → one row, the newer words win
export function mergePrices(list: (Price | null)[]): Price[] {
  const out: Price[] = [];
  for (const p of list) {
    if (!p) continue;
    const old = out.find(o => o.key === p.key);
    if (!old) { out.push({ ...p }); continue; }
    if (p.buy != null) { old.buy = p.buy; old.currency = p.currency; }
    if (p.sell != null) { old.sell = p.sell; old.sell_currency = p.sell_currency; }
    for (const f of ['supplier', 'terms', 'stock'] as const) if (p[f]) old[f] = p[f];
    old.top = old.top || p.top;
  }
  return out.slice(0, 40);
}
// the AI's answer → the rows. A price it put only into «competitors» is taken from there, so nothing said is lost
export function parsePrices(list: any, competitors: any[] = []): Price[] {
  const have = (Array.isArray(list) ? list : []).slice(0, 60).map(cleanPrice).filter(Boolean) as Price[];
  const extra = (Array.isArray(competitors) ? competitors : []).filter(c => c?.price != null && (c.kind || 'price') === 'price').map(c => cleanPrice({
    brand: c.competitor, product: c.product, pack: c.unit, per: /^(l|л|litr|литр)$/i.test(String(c.unit || '').trim()) ? 'l' : 'pack',
    ...(c.side === 'sell' ? { sell: c.price, sell_currency: c.currency } : { buy: c.price, currency: c.currency }), terms: c.note }))
    .filter(p => p && !have.some(h => tight(h.brand) === tight(p.brand) && (!p.product || viscosity(h.product) === viscosity(p.product)) && (p.buy == null || h.buy === p.buy) && (p.sell == null || h.sell === p.sell)));
  return mergePrices([...have, ...extra]);
}
// the prices → the old «competitors» list: the day reports, the plans, «Конкуренты» and the client base go on as they were
export function toCompetitors(prices: Price[], others: any[] = []) {
  const out: any[] = [];
  for (const p of prices.filter(p => !p.ours)) {
    const product = [p.product, p.pack].filter(Boolean).join(' '), base = { competitor: p.brand, product, unit: p.per === 'l' ? 'л' : '', valid_to: null };
    const note = [p.supplier && `берёт у: ${p.supplier}`, p.terms, p.top && 'продаётся лучше всего', p.stock && `остаток: ${p.stock}`].filter(Boolean).join('; ');
    if (p.buy != null) out.push({ ...base, price: p.buy, currency: p.currency, kind: 'price', side: '', note });
    if (p.sell != null) out.push({ ...base, price: p.sell, currency: p.sell_currency, kind: 'price', side: 'sell', note: p.buy != null ? '' : note });
    if (p.buy == null && p.sell == null) out.push({ ...base, price: null, currency: 'USD', kind: 'product', side: '', note });
  }
  // promos, discounts, contracts — as they were told; a plain price / a plain «it is there» is already above
  for (const c of others || []) if (['promo', 'discount', 'contract', 'note'].includes(c?.kind)) out.push(c);
  return out.slice(0, 60);
}

// ── edits made by hand in the app survive the next reading of the voices ──
// man[field] = the value the AI had when the agent typed his own. A later voice that says a THIRD value is newer than the edit
export function applyPriceEdits(fresh: Price[], prev: Price[], gone: string[] = []): Price[] {
  const out = fresh.filter(p => !gone.includes(p.key)).map(p => ({ ...p }));
  for (const o of prev) {
    if (!o.man || gone.includes(o.key)) continue;
    const row = out.find(p => p.key === o.key);
    if (!row) { out.push({ ...o }); continue; }
    const man: Record<string, any> = {};
    for (const f of Object.keys(o.man)) {
      const ai = (row as any)[f], mine = (o as any)[f];
      if (ai === mine || ai === o.man[f] || ai == null || ai === '') { (row as any)[f] = mine; man[f] = o.man[f]; }
    }
    if (Object.keys(man).length) row.man = man;
  }
  return out;
}
// what the app sent → the new list: changed fields are marked, removed rows go to «gone», lines — for the transcript
export function editPrices(prev: Price[], sent: any[]): { prices: Price[]; gone: string[]; lines: string[] } {
  const rows: Price[] = [], used = new Set<string>(), lines: string[] = [];
  for (const x of (Array.isArray(sent) ? sent : []).slice(0, 60)) {
    const p = cleanPrice(x); if (!p || rows.some(r => r.key === p.key)) continue;
    const old = prev.find(o => o.key === String(x.key || '')) || prev.find(o => o.key === p.key);
    const man: Record<string, any> = { ...(old?.man || {}) };
    let changed = !old || old.key !== p.key;
    for (const f of FIELDS) {
      // the currency of a price that is not there means nothing
      if ((f === 'currency' && p.buy == null) || (f === 'sell_currency' && p.sell == null)) { (p as any)[f] = old ? (old as any)[f] : (p as any)[f]; continue; }
      const was = old ? (old as any)[f] : f === 'top' ? false : f === 'buy' || f === 'sell' ? null : '';
      if ((p as any)[f] !== was) { changed = true; if (!(f in man)) man[f] = was; }
    }
    if (old) used.add(old.key);
    if (!changed) { rows.push({ ...old! }); continue; }
    rows.push({ ...p, man: Object.keys(man).length ? man : { brand: '' } }); lines.push(priceRowText(p));
  }
  const gone = prev.filter(o => !rows.some(r => r.key === o.key)).map(o => o.key);
  for (const o of prev) if (gone.includes(o.key) && !used.has(o.key)) lines.push(`o'chirildi: ${nameOf(o)}`);
  return { prices: rows, gone, lines };
}

// ── what is still not told ──
export type PManual = { c?: 'none'; u?: 'none'; x?: 'none' }; // buttons: no rival oil here / ours is not here / he did not tell the rest
export const nameOf = (p: { brand: string; product: string; pack: string }) => [p.brand, p.product, p.pack].filter(Boolean).join(' ');
export function missingPrices(prices: Price[], m: PManual = {}): { text: string; kind: 'rival' | 'ours' }[] {
  const out: { text: string; kind: 'rival' | 'ours' }[] = [];
  if (m.x === 'none') return out;
  const rivals = prices.filter(p => !p.ours), ours = prices.filter(p => p.ours);
  if (!rivals.length && m.c !== 'none') out.push({ kind: 'rival', text: "Raqobatchi moylari: qaysi marka, qanchadan oladi va qanchadan sotadi?" });
  for (const p of rivals) {
    if (p.buy == null && p.sell == null) out.push({ kind: 'rival', text: `${nameOf(p)} — qanchadan oladi va qanchadan sotadi?` });
    else if (p.buy == null) out.push({ kind: 'rival', text: `${nameOf(p)} — qanchadan OLADI?` });
    else if (p.sell == null) out.push({ kind: 'rival', text: `${nameOf(p)} — qanchadan SOTADI?` });
  }
  if (!ours.length && m.u !== 'none') out.push({ kind: 'ours', text: "Bizning moylarni qanchadan SOTYAPTI (har birini ayting)?" });
  for (const p of ours) if (p.sell == null) out.push({ kind: 'ours', text: `Bizning ${nameOf(p)} — qanchadan SOTADI?` });
  return out;
}

// ── money in words ──
const big = (v: number) => Math.round(v).toLocaleString('ru-RU').replace(/[,\s]/g, ' ');
const usd2 = (v: number) => '$' + (Number.isInteger(v) ? String(v) : v.toFixed(2));
export const cash = (v: number | null, c: string, lang: 'uz' | 'ru' = 'uz') => v == null ? '—' : c === 'UZS' ? `${big(v)} ${lang === 'uz' ? "so'm" : 'сум'}` : usd2(v);
// the same money in so'm (rate — so'm for $1 by the Central Bank; none → only a price already in so'm)
export const inUzs = (v: number | null, c: string, rate: number | null) => v == null ? null : c === 'UZS' ? v : rate ? v * rate : null;
// per litre: only when it is told per litre or the pack is known
export const perLitre = (v: number | null, p: { per: string; pack: string }) => v == null ? null : p.per === 'l' ? v : litres(p.pack) ? v / litres(p.pack) : null;
// the shop's mark-up in percent: both prices in one currency, or in so'm by the rate
export function markup(p: Pick<Price, 'buy' | 'sell' | 'currency' | 'sell_currency'>, rate: number | null = null): number | null {
  if (!p.buy || !p.sell) return null;
  const same = p.currency === p.sell_currency, a = same ? p.buy : inUzs(p.buy, p.currency, rate), b = same ? p.sell : inUzs(p.sell, p.sell_currency, rate);
  const m = a && b ? Math.round((b / a - 1) * 100) : null;
  // 23.12: «$12 (a canister) → 55 000 so'm (a litre)» gave «ustama −63%»: nobody sells at such a loss — the prices are for different packs
  return m != null && m < -30 ? null : m;
}
export function priceRowText(p: Price, lang: 'uz' | 'ru' = 'uz', rate: number | null = null) {
  const L = lang === 'uz' ? { buy: 'oladi', sell: 'sotadi', mark: 'ustama', from: 'kimdan', left: 'qoldiq', l: '/l' } : { buy: 'закупка', sell: 'продаёт', mark: 'наценка', from: 'берёт у', left: 'остаток', l: '/л' };
  const m = markup(p, rate), u = p.per === 'l' ? L.l : '', one = (t: string, v: number | null, c: string) => `${t} ${cash(v, c, lang)}${v != null ? u : ''}`;
  // our own purchase price is known from LINKO: only what he told is shown
  const money = [...(p.ours && p.buy == null ? [] : [one(L.buy, p.buy, p.currency)]), one(L.sell, p.sell, p.sell_currency)].join(' → ');
  return [`${nameOf(p)}${p.top ? ' 🔥' : ''}: ${money}`, m != null && `${L.mark} ${m}%`, p.supplier && `${L.from}: ${p.supplier}`, p.terms, p.stock && `${L.left}: ${p.stock}`].filter(Boolean).join(' · ');
}

// ── the competitor against us: our price-list oil of the same viscosity / kind, per litre ──
export type Versus = { ours: string; our_l: number; rival_l: number; pct: number }; // pct > 0 — ours is cheaper for the shop
export function versus(p: Pick<Price, 'ours' | 'buy' | 'currency' | 'per' | 'pack' | 'product' | 'brand'>, rate: number | null): Versus | null {
  if (p.ours || p.buy == null || !rate) return null;
  const l = inUzs(perLitre(p.buy, p), p.currency, rate); if (!l) return null;
  const a = analogs(`${p.product} ${p.brand}`, 8).filter(x => x.per_l);
  if (!a.length) return null;
  // the analog nearest to the competitor's price: a cheap oil is not compared with our premium one when a nearer one exists
  const near = [...a].sort((x, y) => Math.abs(x.per_l! * rate - l) - Math.abs(y.per_l! * rate - l))[0], our = near.per_l! * rate;
  return { ours: `${near.name} ${near.pack}`, our_l: Math.round(our), rival_l: Math.round(l), pct: Math.round((1 - our / l) * 100) };
}
export function versusText(v: Versus, lang: 'uz' | 'ru' = 'uz') {
  const how = lang === 'uz' ? (v.pct > 0 ? `bizniki ${v.pct}% arzon` : v.pct < 0 ? `bizniki ${-v.pct}% qimmat` : 'narxi bir xil') : (v.pct > 0 ? `наше дешевле на ${v.pct}%` : v.pct < 0 ? `наше дороже на ${-v.pct}%` : 'цена та же');
  return lang === 'uz' ? `${v.ours} ≈ ${big(v.our_l)} so'm/l, unda ${big(v.rival_l)} — ${how}` : `${v.ours} ≈ ${big(v.our_l)} сум/л, там ${big(v.rival_l)} — ${how}`;
}
// ours in the shop: what he pays us by the price list (one product only)
export function ownListPrice(p: Pick<Price, 'brand' | 'product' | 'pack' | 'per'>) {
  const rows = findPrice(`${p.brand} ${p.product}`, 60), names = [...new Set(rows.map(r => r.name))];
  if (names.length !== 1) return null;
  const row = p.pack ? rows.find(r => r.pack.toUpperCase() === p.pack.toUpperCase()) : p.per === 'l' ? rows.find(r => r.per_l) : null;
  return row ? { item: `${row.name} ${row.pack}`, price: p.per === 'l' ? row.per_l! : row.price } : null;
}

// ── the block of a report (agent: Uzbek, owner: Russian) ──
export function pricesBlock(prices: Price[], lang: 'uz' | 'ru' = 'uz', rate: number | null = null, limit = 40) {
  const out: string[] = [], riv = prices.filter(p => !p.ours), our = prices.filter(p => p.ours);
  if (riv.length) out.push(`🥊 ${lang === 'uz' ? 'RAQOBATCHILAR' : 'КОНКУРЕНТЫ'}:\n` + riv.slice(0, limit).map(p => {
    const v = versus(p, rate); return `• ${priceRowText(p, lang, rate)}${v ? `\n   ↔ ${versusText(v, lang)}` : ''}`; }).join('\n'));
  if (our.length) out.push(`🛢 ${lang === 'uz' ? 'BIZNING MOYLAR' : 'НАШИ МАСЛА'}:\n` + our.slice(0, limit).map(p => `• ${priceRowText(p, lang, rate)}`).join('\n'));
  return out.join('\n\n');
}

// ── the table ──
export function priceRows(prices: Price[], ctx: { owner_id: string; user_id: string; supervisor_id: string | null; agent: string; report_id: number; day: string; client: string; region: string }, rate: number | null = null) {
  return prices.map(p => ({ ...ctx, client: ctx.client.slice(0, 200), ours: p.ours, brand: p.brand, product: p.product, pack: p.pack, per: p.per, buy: p.buy, sell: p.sell,
    currency: p.currency, sell_currency: p.sell_currency, supplier: p.supplier, terms: p.terms, stock: p.stock, top: p.top, vs: p.ours ? ownListPrice(p) : versus(p, rate), pkey: p.key, status: 'new' }));
}
// table rows (any order) → the current price of every oil of every client: the newest day wins, the one before it is «was»
export function currentPrices(rows: any[]) {
  const by = new Map<string, any>();
  for (const r of [...(rows || [])].sort((a, b) => String(b.day).localeCompare(String(a.day)) || Number(b.id) - Number(a.id))) {
    const k = `${norm(r.client)}|${r.pkey}`, e = by.get(k);
    const x = { ...r, key: r.pkey, buy: r.buy == null ? null : Number(r.buy), sell: r.sell == null ? null : Number(r.sell) };
    if (!e) { by.set(k, { ...x, was: null }); continue; }
    // a price not told this time is still known from before (with its day)
    if (e.buy == null && x.buy != null) { e.buy = x.buy; e.currency = x.currency; e.buy_day = x.day; }
    if (e.sell == null && x.sell != null) { e.sell = x.sell; e.sell_currency = x.sell_currency; e.sell_day = x.day; }
    if (!e.was && ((x.buy != null && x.buy !== e.buy) || (x.sell != null && x.sell !== e.sell))) e.was = { day: x.day, buy: x.buy, sell: x.sell, currency: x.currency, sell_currency: x.sell_currency };
  }
  return [...by.values()];
}
