// The trade vocabulary of the agents (02.12.2026) — pure, covered by tests. Agents answer by voice in Uzbek / Russian / mixed,
// and the speech models did not know our words: own brands came out wrong («Delfin» for DELPIN), competitors as «Lubek»,
// «Hyundai G70», «Micking». One list feeds every step: the speech model's vocabulary, the correction pass (listens to the audio),
// a code pass for the sure mishearings (works even when the AI quota is spent), and the AI that fills the report.
// deno-lint-ignore-file no-explicit-any

// OUR brands (the warehouse: MITANOL, DELPIN, MATTEX, GOLDEN BOOSTER, LIMAN OIL, ECO FILTER)
export const OWN = ['MITAL', 'Mitanol', 'DELPIN', 'MATTEX', 'Golden Booster', 'Liman', 'ECO FILTER', 'ZOON'];
// competitors seen in Uzbekistan (shops, oil change points): world brands, Russian, Korean, Turkish, Iranian, local
export const RIVALS = ['Mobil', 'Shell', 'Castrol', 'Total', 'Total Quartz', 'Elf', 'Lukoil', 'Rosneft', 'Gazpromneft', 'G-Energy', 'Taneco', 'Sintec',
  'Rolf', 'Mannol', 'Liqui Moly', 'Motul', 'Ravenol', 'Rowe', 'Fuchs', 'Addinol', 'Bizol', 'Eneos', 'Idemitsu', 'Petronas', 'Repsol', 'Valvoline',
  'Gulf', 'Wolf', 'Comma', 'Areca', 'ZIC', 'Kixx', 'S-Oil Seven', 'Hyundai XTeer', 'Mobis', 'Lubex', 'Petrol Ofisi', 'Opet', 'Alpet', 'Aminol',
  'Avista', 'Prista', 'Xado', 'Teboil', 'Neste', 'Behran', 'Iranol', 'Sepahan', 'Speedy', 'Divinol', 'Toyota', 'Honda', 'Nissan', 'GM', 'dexos'];
export const SPECS = ['0W-20', '5W-30', '5W-40', '10W-40', '10W-60', '15W-40', '20W-50', '75W-90', '75W-80', 'ATF', 'Dexron', 'Dexron VI', 'CVT', 'DCT',
  'SAE', 'API', 'SN', 'SP', 'SL', 'CF', 'GL-5', 'C3'];
// Uzbek / Russian trade words of the agents
export const WORDS = ['moy', "yog'", 'motor moyi', 'sintetika', 'yarim sintetika', 'polusintetika', 'mineral', 'transmissiya moyi', 'karobka moyi',
  'antifriz', 'tosol', 'tormoz suyuqligi', 'filtr', 'moy filtri', 'havo filtri', 'kanistra', 'bochka', 'karobka', 'dona', 'litr', 'motorist', 'usta',
  'zamena', 'moy almashtirish', 'avtoservis', 'zapchast', 'avtomagazin', 'aksiya', 'chegirma', 'skidka', 'bonus', 'prays', 'narx', 'zakaz',
  'buyurtma', 'qarz', "to'lov", "va'da", 'nasiya', 'naqd', 'perechisleniye', 'shartnoma', 'ombor', 'sklad', 'yuk', 'mijoz', 'klient', 'raqobatchi',
  'ming', 'mln', "so'm", 'dollar', 'otgruzka', 'vozvrat', 'qaytarish', 'assortiment', 'vitrina', 'stellaj', 'polka'];

// sure mishearings → the right word (whole words, Latin and Cyrillic). Only forms that cannot mean anything else in this trade.
const W = (alts: string) => new RegExp(`(?<![\\p{L}\\d])(?:${alts})(?![\\p{L}\\d])`, 'giu');
const ALIASES: [RegExp, string][] = [
  [W("delfin|delphin|delpin|дельфин|делфин|делпин|дэлпин"), 'DELPIN'],
  [W('mateks|matteks|mattex|matex|матекс|маттекс'), 'MATTEX'],
  [W('mitanol|metanol|mitonol|митанол|метанол|митонол'), 'Mitanol'],
  [W('(?:golden|голден|гольден)[\\s-]+(?:booster|buster|bustr|бустер|бустр|бастер)'), 'Golden Booster'],
  [W('(?:eko|eco|эко)[\\s-]+(?:filtr|filter|фильтр)'), 'ECO FILTER'],
  [W('lubek|lubeks|lyubeks|lyubek|любек|любекс|лубекс|лубек'), 'Lubex'],
  [W('avesta|avista|авеста|ависта'), 'Avista'],
  [W('(?:likvi|likvid|liki|ликви|ликвид)[\\s-]+(?:moli|moly|molli|моли|молли)'), 'Liqui Moly'],
  [W('motyul|мотюль|мотуль'), 'Motul'],
  [W('kastrol|кастрол|кастрoл'), 'Castrol'],
  [W('lukoyl|лукойл|лукоил'), 'Lukoil'],
  [W('роснефть|роснефт'), 'Rosneft'],
  [W('газпромнефть|газпром нефть'), 'Gazpromneft'],
  [W('равенол'), 'Ravenol'],
  [W('manol|маннол|манол'), 'Mannol'],
  [W('sintek|синтек'), 'Sintec'],
  [W('петронас'), 'Petronas'],
  [W('энеос|енеос'), 'Eneos'],
  [W('идемицу|идемитсу'), 'Idemitsu'],
  [W('kiks|кикс'), 'Kixx'],
  [W('valvolin|валволин'), 'Valvoline'],
  [W('ekstir|экстир|икстир'), 'XTeer'],
  [W('s[\\s-]?oyl|эс[\\s-]?ойл'), 'S-Oil'],
  [W('dekstron|deksron|декстрон|дексрон'), 'Dexron'],
];
// 5W30 / 5 w 30 / 5в30 / 10-v-40 → 5W-30, 10W-40 (only the real grades: 0/5/10/15/20/75 W 16…90)
const VISC = /(?<![\p{L}\d])(0|5|10|15|20|75)\s*-?\s*(?:w|в|v)\s*-?\s*(16|20|30|40|50|60|80|90)(?![\p{L}\d])/giu;

export function fixTerms(t: string) {
  let s = String(t || '');
  for (const [re, to] of ALIASES) s = s.replace(re, to);
  return s.replace(VISC, (_m, a, b) => `${a}W-${b}`);
}

// our product lines from the agent's own cabinet (the warehouse list) — new products come in by themselves:
// «Mitanol S-Force 10W40 Classic - 5 Ltr.» → «Mitanol S-Force», «DELPIN Classic SX 5w30 …» → «DELPIN Classic SX»
export function productLines(cab: any) {
  const items = Array.isArray(cab?.stock?.items) ? cab.stock.items : [];
  const out = new Set<string>();
  for (const it of items) {
    const brand = String(it?.brand || '').trim(); if (!brand) continue;
    const head = brand.split(/\s+/)[0];
    out.add(brand);
    const rest = String(it?.name || '').trim();
    if (rest.toLowerCase().indexOf(head.toLowerCase()) !== 0) continue;
    const m = rest.slice(head.length).replace(/^\s*oil\b/i, '').match(/^\s+([A-Za-z][A-Za-z-]+(?:\s+(?:SX|SP|LV))?)/);
    if (m && !/^(ATF|Antifreeze|AIR|OIL|GEAR|Fluid)$/i.test(m[1])) out.add(`${rest.slice(0, head.length)} ${m[1]}`); // «Mitanol», as in the name
  }
  return [...out].slice(0, 40);
}

// for the speech model (its list is short — ~150 entries with the clients): own brands and lines, competitors, grades, key words
export const STT_TERMS = [...OWN, 'Mitanol S-Force', 'Mitanol X-Force', 'Mitanol Turbo', 'DELPIN Classic', 'MATTEX Impulse', 'Golden Booster Purple',
  'Golden Booster Red', ...RIVALS, '5W-30', '5W-40', '10W-40', '15W-40', '0W-20', 'ATF', 'Dexron', 'karobka', 'zakaz', 'qarz', "to'lov", 'nasiya',
  'shartnoma', 'zamena', 'motorist', 'sintetika', 'polusintetika', 'antifriz', 'prays', 'skidka', 'aksiya'];

// for the AI prompts: who is who, and how the words sound when misheard
export const HINTS = `НАШИ марки (компания MITAL — это мы, НЕ конкуренты): ${OWN.join(', ')}; линейки: Mitanol S-Force / X-Force / M-Force / Turbo / Syngear, DELPIN Classic SX / Extreme / Gasoline / Premium SP, MATTEX Impulse, Golden Booster Purple / Red / Hybrid, Liman (и Liman green).
КОНКУРЕНТЫ (пиши марку ТАК, если звучит похоже): ${RIVALS.join(', ')}.
Как это часто слышится: «Дельфин / Delfin» = DELPIN; «Матекс» = MATTEX; «Метанол / Митанол» = Mitanol; «Голден бустер» = Golden Booster; «Любек / Lubek» = Lubex; «Авеста» = Avista; «Ликви моли» = Liqui Moly; «Кикс» = Kixx; «Экстир», «Хёндай G700» = Hyundai XTeer (G700 — линейка масла XTeer, не машина); «Зик» = ZIC; «Эс ойл» = S-Oil Seven.
Вязкость пиши так: 5W-30, 10W-40 («besh v o'ttiz», «пять в тридцать» = 5W-30). karobka moyi / коробка = трансмиссионное масло (ATF); tosol / antifriz = охлаждающая жидкость.`;
