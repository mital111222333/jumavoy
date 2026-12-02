// The owner's price lists (02.12.2026, from «MITANOL PRICE (9).pdf» of 23.10.2026 and «MITAL PRICE (8).pdf» of 30.10.2026).
// Prices are USD per piece (pack), per_l — USD per litre, box — pieces in a box. The owner tells Claude about new prices and new
// goods; Claude edits this file (and PRICE_DATES) and pushes. Used by the agents' assistant: the tool price_list, our analogs for
// a competitor's oil in the visit brief, the mentor's advice.
// deno-lint-ignore-file no-explicit-any
export const PRICE_DATES: Record<string, string> = { MITANOL: '2026-10-23', 'GOLDEN BOOSTER': '2026-10-30', LIMAN: '2026-10-30', DELPIN: '2026-10-30', 'ECO FILTER': '2026-10-30' };

export type Item = { brand: string; group: string; name: string; spec: string; pack: string; per_l: number | null; price: number; box: number };
const it = (brand: string, group: string, name: string, spec: string, packs: [string, number | null, number, number][]): Item[] =>
  packs.map(([pack, per_l, price, box]) => ({ brand, group, name, spec, pack, per_l, price, box }));

export const PRICE: Item[] = [
  // ── MITANOL (Germany), 23.10.2026 ──
  ...it('MITANOL', 'motor', 'Mitanol S-Force 10W-40 Classic', 'ACEA A3/B4 · API SL/CF', [['5L', 8.75, 43.73, 4], ['4L', 8.96, 35.84, 5], ['208L', 7.88, 1639.76, 1]]),
  ...it('MITANOL', 'motor', 'Mitanol S-Force 5W-30 Classic', 'ACEA A3/B4 · API SL/CF', [['5L', 11.25, 56.26, 4], ['4L', 11.49, 45.95, 5], ['208L', 10.19, 2118.81, 1]]),
  ...it('MITANOL', 'motor', 'Mitanol M-Force 10W-40 Advance', 'ACEA A3/B4 · API SN/CF', [['5L', 9.49, 47.46, 4]]),
  ...it('MITANOL', 'motor', 'Mitanol X-Force 5W-30 DX1', 'API SP · ILSAC GF-6A', [['5L', 12.32, 61.60, 4], ['4L', 12.44, 49.77, 5]]),
  ...it('MITANOL', 'motor', 'Mitanol X-Force 0W-20 Advance', 'API SP · ILSAC GF-6A', [['5L', 13.09, 65.47, 4], ['4L', 13.22, 52.87, 5]]),
  ...it('MITANOL', 'motor', 'Mitanol X-Force 5W-40 Advance', 'ACEA A3/B4 · API SN/CF', [['5L', 11.88, 59.39, 4], ['4L', 12.00, 48.01, 5]]),
  ...it('MITANOL', 'motor', 'Mitanol X-Force 10W-60 Classic', 'ACEA A3/B4 · API SN/CF', [['5L', 15.07, 75.33, 4]]),
  ...it('MITANOL', 'gear', 'Mitanol Syngear 75W-90', 'API GL-4/GL-5, MT-1', [['1L', 17.37, 17.37, 12]]),
  ...it('MITANOL', 'atf', 'Mitanol ATF DEXRON VI', 'Dexron VI (III, II совместимо)', [['5L', 14.64, 73.20, 4], ['20L', 14.31, 286.14, 1]]),
  ...it('MITANOL', 'atf', 'Mitanol ATF CVT', 'вариатор CVT', [['1L', 18.71, 18.71, 12]]),
  ...it('MITANOL', 'atf', 'Mitanol DCT Fluid', 'робот DCT/DSG', [['1L', 18.71, 18.71, 12]]),
  ...it('MITANOL', 'diesel', 'Mitanol Turbo 10W-40 Advance+', 'ACEA E4/E7 · API CI-4/SL', [['20L', 10.48, 209.51, 1]]),
  ...it('MITANOL', 'diesel', 'Mitanol Turbo 10W-40 Advance LA', 'ACEA E6/E7/E9 · API CK-4', [['20L', 10.43, 208.58, 1]]),
  ...it('MITANOL', 'diesel', 'Mitanol Turbo 15W-40 Advance LA', 'ACEA E6/E7/E9 · API CK-4/SN', [['20L', 9.74, 194.74, 1]]),
  ...it('MITANOL', 'diesel', 'Mitanol Turbo 15W-40 Classic', 'ACEA E7 · API CI-4/SL', [['20L', 9.24, 184.71, 1]]),
  ...it('MITANOL', 'antifreeze', 'Mitanol C12 RED', 'антифриз G12', [['1.5L', 8.05, 12.08, 12]]),
  ...it('MITANOL', 'antifreeze', 'Mitanol C11 BLUE', 'антифриз G11', [['1.5L', 7.54, 11.31, 12]]),
  ...it('MITANOL', 'antifreeze', 'Mitanol C11 YELLOW', 'антифриз G11', [['1.5L', 7.54, 11.31, 12]]),
  // ── GOLDEN BOOSTER (Korea), 30.10.2026 ──
  ...it('GOLDEN BOOSTER', 'motor', 'Golden Booster Red 5W-30', 'API SQ · ILSAC GF-7A', [['4L', 7.95, 31.81, 4]]),
  ...it('GOLDEN BOOSTER', 'motor', 'Golden Booster Purple 5W-30', 'API SN/CF · ACEA A3/B4', [['4L', 7.33, 29.32, 4]]),
  ...it('GOLDEN BOOSTER', 'motor', 'Golden Booster Red 10W-40', 'API SQ · ILSAC GF-7A', [['4L', 7.65, 30.61, 4]]),
  ...it('GOLDEN BOOSTER', 'motor', 'Golden Booster Purple 10W-40', 'API SN/CF · ACEA A3/B4', [['4L', 7.33, 29.32, 4]]),
  ...it('GOLDEN BOOSTER', 'motor', 'Golden Booster Purple 5W-40', 'API SN/CF · ACEA A3/B4', [['4L', 8.54, 34.17, 4]]),
  ...it('GOLDEN BOOSTER', 'motor', 'Golden Booster Purple 0W-20', 'API SP · ILSAC GF-6A', [['4L', 8.67, 34.68, 4]]),
  ...it('GOLDEN BOOSTER', 'atf', 'Golden Booster ATF Multi LV', 'Dex HP, Dexron VI', [['4L', 8.88, 35.53, 4]]),
  // ── LIMAN OIL, 30.10.2026 ──
  ...it('LIMAN', 'motor', 'Liman 5W-30 green', 'API SP/CF', [['4L', 7.18, 28.73, 4]]),
  ...it('LIMAN', 'motor', 'Liman 10W-40 green', 'API SN/CF', [['4L', 7.18, 28.73, 4]]),
  ...it('LIMAN', 'motor', 'Liman 5W-30', 'API SP/CF', [['4L', 6.60, 26.40, 4]]),
  ...it('LIMAN', 'motor', 'Liman 10W-40', 'API SN/CF', [['4L', 6.60, 26.40, 4]]),
  ...it('LIMAN', 'atf', 'Liman ATF Dexron VI Full Synthetic', 'Dexron VI', [['5L', 6.47, 32.34, 4]]),
  // ── DELPIN (Europe), 30.10.2026 ──
  ...it('DELPIN', 'motor', 'DELPIN Classic SX 5W-30', 'API SL/CF, полусинтетика', [['4L', 5.43, 21.72, 4]]),
  ...it('DELPIN', 'motor', 'DELPIN Premium SP 5W-30', 'API SN/CF, синтетика', [['4L', 7.52, 30.08, 4], ['5L', 7.49, 37.47, 4]]),
  ...it('DELPIN', 'motor', 'DELPIN Premium SP 10W-40', 'API SL/CF', [['5L', 5.63, 28.17, 4]]),
  ...it('DELPIN', 'atf', 'DELPIN Classic SX ATF Multi', 'ATF Multi', [['5L', 8.27, 41.37, 4]]),
  // ── ECO FILTER, 30.10.2026 (price per piece) ──
  ...it('ECO FILTER', 'oil filter', 'ECO FILTER OF-00202E', 'Spark', [['1 dona', null, 1.30, 60]]),
  ...it('ECO FILTER', 'oil filter', 'ECO FILTER OF-00201E', 'Matiz', [['1 dona', null, 1.30, 60]]),
  ...it('ECO FILTER', 'oil filter', 'ECO FILTER OF-00205E', 'Nexia', [['1 dona', null, 1.53, 60]]),
  ...it('ECO FILTER', 'oil filter', 'ECO FILTER OF-00208E', 'Captiva', [['1 dona', null, 2.40, 50]]),
  ...it('ECO FILTER', 'oil filter', 'ECO FILTER OF-00301E', 'Isuzu 5T, NQR, NP37', [['1 dona', null, 6.18, 18]]),
  ...it('ECO FILTER', 'oil filter', 'ECO FILTER OF-00211E', 'ВАЗ 2107, Granta, Niva, Priora', [['1 dona', null, 2.36, 40]]),
  ...it('ECO FILTER', 'oil filter', 'ECO FILTER OF-00221E', 'ВАЗ 2101, Москвич, УАЗ, Patriot', [['1 dona', null, 2.55, 40]]),
  ...it('ECO FILTER', 'air filter', 'ECO FILTER AF-00511R', 'Tracker 2', [['1 dona', null, 3.70, 60]]),
  ...it('ECO FILTER', 'air filter', 'ECO FILTER AF-00512R', 'Malibu Turbo', [['1 dona', null, 6.70, 40]]),
];

const norm = (s: any) => String(s ?? '').toLowerCase().replace(/[‐-―]/g, '-');
// «5w30», «5W-30», «5 v 30», «10в40» → «5w-30»
export function viscosity(s: any) {
  const m = norm(s).match(/(\d{1,2})\s*[wвv]\s*-?\s*(\d{2})/);
  return m ? `${+m[1]}w-${m[2]}` : '';
}
function kindOf(s: string) {
  if (/cvt|вариатор|variator/.test(s)) return 'cvt';
  if (/dct|dsg|робот/.test(s)) return 'dct';
  if (/atf|dexron|декстрон|avtomat|автомат/.test(s)) return 'atf';
  if (/antifriz|антифриз|tosol|тосол|g1[12]\b|c1[12]\b/.test(s)) return 'antifreeze';
  if (/75w|80w|85w|gear|трансмис|reduktor|редуктор/.test(s)) return 'gear';
  if (/dizel|дизел|diesel|turbo|isuzu|kamaz|камаз|yuk mashina|грузов/.test(s)) return 'diesel';
  if (/filt|фильтр/.test(s)) return 'filter';
  return '';
}
const BRANDS: [RegExp, string][] = [[/mitanol|митанол|metanol/, 'MITANOL'], [/golden|booster|бустер|\bgb\b/, 'GOLDEN BOOSTER'], [/liman|лиман/, 'LIMAN'],
  [/delpin|delfin|дельфин|делпин/, 'DELPIN'], [/eco\s*filt|эко\s*фильтр/, 'ECO FILTER']];
const STOP = /^(narx|narxi|narxlar|price|цена|цены|прайс|moy|moyi|масло|bizda|bor|qancha|nechpul|kerak|uchun|для|сколько|bizning|filtr|filter|фильтр)$/;
const groupOk = (p: Item, k: string) =>
  !k || (k === 'filter' ? p.group.includes('filter') : k === 'cvt' ? /cvt/i.test(p.name) : k === 'dct' ? /dct/i.test(p.name) : k === 'atf' ? p.group === 'atf' : p.group === k);

// the price list, searched by words: brand, viscosity, kind (ATF, antifreeze, diesel, filter), a car for filters
export function findPrice(query: any, limit = 25) {
  const s = norm(query), v = viscosity(s), k = kindOf(s), brand = BRANDS.find(([re]) => re.test(s))?.[1] || '';
  const words = s.replace(/(\d{1,2})\s*[wвv]\s*-?\s*(\d{2})/g, ' ').split(/[^a-zа-яё0-9]+/i).filter(w => w.length >= 3 && !STOP.test(w) && !kindOf(w) && !BRANDS.some(([re]) => re.test(w)));
  const rows = PRICE.filter(p => {
    if (brand && p.brand !== brand) return false;
    if (v && viscosity(p.name) !== v) return false;
    if (!groupOk(p, k)) return false;
    // a free word (a car «Nexia», «Granta», a line «Purple») narrows only if something in the list has it
    return true;
  });
  const hay = (p: Item) => norm(`${p.name} ${p.spec}`);
  const narrowed = words.length ? rows.filter(p => words.some(w => hay(p).includes(w))) : rows;
  return (narrowed.length ? narrowed : brand || v || k ? rows : []).slice(0, limit);
}
const fmt = (x: number) => (Math.round(x * 100) / 100).toFixed(2).replace(/\.00$/, '');
export const priceLine = (p: Item) => `${p.name} ${p.pack} — $${fmt(p.price)}${p.per_l ? ` ($${fmt(p.per_l)}/l)` : ''}, karobkada ${p.box}`;

// our analogs for a competitor's product («Lukoil 10W-40» → our 10W-40s, cheapest first; ATF → our ATFs): what the agent can offer
export function analogs(product: any, limit = 4) {
  const s = norm(product), v = viscosity(s), k = kindOf(s);
  let rows: Item[] = [];
  if (v) rows = PRICE.filter(p => viscosity(p.name) === v && (k === 'diesel' ? p.group === 'diesel' : p.group !== 'diesel'));
  else if (['atf', 'cvt', 'dct', 'antifreeze', 'gear', 'diesel'].includes(k)) rows = PRICE.filter(p => groupOk(p, k) && (k !== 'atf' || !/cvt|dct/i.test(p.name)));
  // one pack per product (the 4–5 L can, not the drum), cheapest first
  const big = (p: Item) => /208|20L/.test(p.pack), one = new Map<string, Item>();
  for (const p of rows) { const o = one.get(p.name); if (!o || (big(o) && !big(p))) one.set(p.name, p); }
  return [...one.values()].sort((a, b) => a.price - b.price).slice(0, limit);
}
