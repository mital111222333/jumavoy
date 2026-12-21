// The trade vocabulary of the agents (02.12.2026) — pure, covered by tests. Agents answer by voice in Uzbek / Russian / mixed,
// and the speech models did not know our words: own brands came out wrong («Delfin» for DELPIN), competitors as «Lubek»,
// «Hyundai G70». (Micking, Korion, Zitron are REAL competitors — the owner's list of 02.12.) One list feeds every step: the speech model's vocabulary, the correction pass (listens to the audio),
// a code pass for the sure mishearings (works even when the AI quota is spent), and the AI that fills the report.
// deno-lint-ignore-file no-explicit-any

// OUR brands (the warehouse: MITANOL, DELPIN, MATTEX, GOLDEN BOOSTER, LIMAN OIL, ECO FILTER)
export const OWN = ['MITAL', 'Mitanol', 'DELPIN', 'MATTEX', 'Golden Booster', 'Liman', 'ECO FILTER'];
// the MAIN competitors on the Fergana market — the owner's list «Бренд давлат» (02.12.2026); they go to the speech model first
export const RIVALS_MAIN = ['Mannol', 'Fanfaro', 'Total', 'Forsaj', 'Castrol', 'ZIC', 'Pemco', 'Valvoline', 'Graumann', 'ZOON', 'Synheon', 'Aveno',
  'Hyundai XTeer', 'Lukoil', 'Zitron', 'Liqui Moly', 'Fosser', 'SRS', 'Fuchs', 'LUXE', 'Rowe', 'Shell', 'Micking', 'Winiron', 'Korion', 'Lotos',
  'Wolf', 'Champion', 'Petrovoll', 'Germangold', 'Auster', 'Speedex', 'Wezer', 'MN', 'S-Oil Seven', 'Sintec', 'Rolf', 'Valesco',
  'Kortex']; // 21.12: the owner's word — written with K
// 05.12: + the owner's full list of oil brands on the Uzbek market (by country). Mitanol, Golden Booster, DELPIN, Liman/Leman were in that
// list too — they are OURS and stay out of here (a test checks it).
const RIVALS_BY_ORIGIN: [string, string[]][] = [
  ['Корея', ['Kixx', 'GT Oil', 'Dragon', 'SSU', 'Eneos', 'Totachi', 'Mobis']],
  ['Европа', ['Mobil', 'Ravenol', 'Addinol', 'Aral', 'Meguin', 'Bizol', 'Divinol', 'Chempioil', 'Motul', 'Elf', 'Kroon-Oil', 'Eurol', 'MPM', 'Eni', 'Agip',
    'Repsol', 'Cepsa', 'Neste', 'Teboil', 'MOL', 'Prista', 'Orlen', 'Gulf', 'Comma', 'Xado']],
  ['ОАЭ («дубайские»)', ['ENOC', 'ADNOC', 'Emarat', 'Dana', 'Oscar', 'Vortex', 'Atlantic', 'Falcon', 'Maxol', 'Royal Prince', 'Superlube', 'Power Horse',
    'Petro Dub']],
  ['Турция', ['Petrol Ofisi', 'Opet', 'Lubex', 'Alpet', 'Speedol', 'Moil']],
  ['Россия и СНГ', ['Rosneft', 'Gazpromneft', 'G-Energy', 'G-Profi', 'Takayama', 'Devon', 'C.N.R.G.', 'Volume', 'Sintoil', 'Taneco', 'Oilright', 'Azmol',
    'Yugoil']],
  ['Япония, Китай, Малайзия, США', ['Idemitsu', 'Moly Green', 'TCL', 'Autobacs', 'Petronas', 'Sinopec', 'Lopal', 'KunLun', 'Petro-Canada', 'Chevron',
    'Texaco', 'Pennzoil', 'Amsoil', 'Caterpillar', 'Komatsu', 'Cummins', 'John Deere', 'Toyota', 'Honda', 'Nissan', 'GM']],
  ['Узбекистан (местные)', ['SEG Motol', 'Uz-Prista', '1Lubricants', 'Hoffen', 'Chilon', 'Formula Motor Oil', 'Arena', 'Avto Best-Oil', 'Epoch',
    'Deluxe Gold', 'ASG', 'Winner', 'Atlant', 'Tomoil', 'Petroline']],
];
const ownLow = new Set(['mital', 'mitanol', 'delpin', 'mattex', 'golden booster', 'liman', 'leman', 'eco filter']);
// other brands an agent may name (for the AI prompts and the sound-alike fixes, not the short speech list)
export const RIVALS_OTHER = [...new Set(RIVALS_BY_ORIGIN.flatMap(([, b]) => b))].filter(b => !ownLow.has(b.toLowerCase()) && !RIVALS_MAIN.includes(b));
export const RIVALS = [...RIVALS_MAIN, ...RIVALS_OTHER];
// «дубайское масло», «корейское» — the AI knows which brands the agent means
export const ORIGINS = RIVALS_BY_ORIGIN.map(([c, b]) => `${c}: ${b.join(', ')}`).join('; ');
export const SPECS = ['0W-20', '5W-30', '5W-40', '10W-40', '10W-60', '15W-40', '20W-50', '75W-90', '75W-80', 'ATF', 'Dexron', 'Dexron VI', 'CVT', 'DCT',
  'SAE', 'API', 'SN', 'SP', 'SL', 'CF', 'GL-5', 'C3', 'CI-4', 'CK-4', 'CJ-4', 'CH-4'];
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
  [W('avesta|aveno|avena|авеста|авено|авена'), 'Aveno'],
  [W('koryon|koreon|korion|kurion|корион|корён|корион|кореон'), 'Korion'],
  [W('miking|mikking|micking|микинг|миккинг'), 'Micking'],
  [W('bitron|zitron|sitron|битрон|зитрон|ситрон'), 'Zitron'],
  [W('forsaj|forsazh|форсаж'), 'Forsaj'],
  [W('fanfaro|фанфаро'), 'Fanfaro'],
  [W('pemko|pemco|пемко'), 'Pemco'],
  [W('grauman|graumann|грауман|грауманн'), 'Graumann'],
  [W('sinxeon|sinheon|synheon|синхеон|синеон'), 'Synheon'],
  [W('foser|fosser|фоссер|фосер'), 'Fosser'],
  [W('viniron|winiron|винирон'), 'Winiron'],
  [W('petrovol|petrovoll|петровол|петроволл'), 'Petrovoll'],
  [W('(?:german|герман)[\\s-]?(?:gold|голд)'), 'Germangold'],
  [W('auster|аустер'), 'Auster'],
  [W('spidex|spideks|speedex|спидекс'), 'Speedex'],
  [W('vezer|wezer|везер'), 'Wezer'],
  [W('valesko|valesco|валеско'), 'Valesco'],
  [W('cortex|korteks|kortex|cortecs|кортекс'), 'Kortex'],
  [W("diz[\\s-]?el'?n[iy]{1,2}y?"), 'dizel'],
  [W("c[\\s-]?i[\\s-]?4|(?:си|ци)[\\s-]?(?:ай|и)[\\s-]?(?:4|четыре)|si[\\s-]?ay[\\s-]?(?:4|to'?rt)"), 'CI-4'],
  [W('zoon|зун|зоон'), 'ZOON'],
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
  // 05.12 the full market list
  [W('(?:seg|сег)[\\s-]+(?:motol|motor|мотол)'), 'SEG Motol'],
  [W('(?:uz|уз)[\\s-]?(?:prista|приста)'), 'Uz-Prista'],
  [W('xoffen|hoffen|хоффен|хофен'), 'Hoffen'],
  [W('takayama|такаяма'), 'Takayama'],
  [W('totachi|тотачи|тотачо'), 'Totachi'],
  [W('sinopek|sinopec|синопек'), 'Sinopec'],
  [W('lopal|лопал'), 'Lopal'],
  [W('kunlun|куньлунь|кунлун'), 'KunLun'],
  [W('(?:kroon|kron|кроон|крон)[\\s-]?(?:oil|oyl|ойл)'), 'Kroon-Oil'],
  [W('megin|meguin|мегин|мегуин'), 'Meguin'],
  [W('addinol|аддинол|адинол'), 'Addinol'],
  [W('bizol|бизол'), 'Bizol'],
  [W('divinol|дивинол'), 'Divinol'],
  [W('chempioyl|chempioil|чемпиойл|чемпиоил'), 'Chempioil'],
  [W('enok|енок|эндок'), 'ENOC'],
  [W('adnok|adnoc|аднок'), 'ADNOC'],
  [W('emarat|эмарат|имарат'), 'Emarat'],
  [W('superlyub|superlube|суперлюб'), 'Superlube'],
  [W('(?:petro|петро)[\\s-]?(?:dub|дуб)'), 'Petro Dub'],
  [W('speedol|spidol|спидол'), 'Speedol'],
  [W('alpet|алпет'), 'Alpet'],
  [W('опет'), 'Opet'],
  [W('(?:petrol|петрол)[\\s-]+(?:ofisi|офиси)'), 'Petrol Ofisi'],
  [W('(?:g|джи)[\\s-]?(?:energy|enerji|энерджи|энержи)'), 'G-Energy'],
  [W('sintoyl|sintoil|синтойл'), 'Sintoil'],
  [W('oilrayt|oilright|ойлрайт'), 'Oilright'],
  [W('azmol|азмол'), 'Azmol'],
  [W('(?:moli|моли)[\\s-]+(?:grin|green|грин)'), 'Moly Green'],
  [W('autobaks|autobacs|аутобакс|автобакс'), 'Autobacs'],
  [W('(?:petro|петро)[\\s-]?(?:kanada|canada|канада)'), 'Petro-Canada'],
  [W('pennzoyl|pennzoil|пеннзойл|пензойл'), 'Pennzoil'],
  [W('amsoyl|amsoil|амсойл'), 'Amsoil'],
  [W('teksako|texaco|тексако'), 'Texaco'],
  [W('shevron|chevron|шеврон'), 'Chevron'],
  [W('repsol|репсол'), 'Repsol'],
  [W('cepsa|сепса'), 'Cepsa'],
  [W('teboyl|teboil|тебойл|тебоил'), 'Teboil'],
  [W('orlen|орлен'), 'Orlen'],
  [W('prista|приста'), 'Prista'],
  [W('tomoyl|tomoil|томойл'), 'Tomoil'],
  [W('petrolayn|petroline|петролайн'), 'Petroline'],
  [W('(?:delyuks|deluxe|делюкс)[\\s-]+(?:gold|голд)'), 'Deluxe Gold'],
];
// 5W30 / 5 w 30 / 5в30 / 10-v-40 → 5W-30, 10W-40 (only the real grades: 0/5/10/15/20/75 W 16…90)
const VISC = /(?<![\p{L}\d])(0|5|10|15|20|75)\s*-?\s*(?:w|в|v)\s*-?\s*(16|20|30|40|50|60|80|90)(?![\p{L}\d])/giu;

// Turkish / Azeri letters the speech model sometimes writes in Uzbek words («marşrutini taşlab ber», 07.12) → Uzbek Latin
const TR: Record<string, string> = { 'ş': 'sh', 'Ş': 'Sh', 'ç': 'ch', 'Ç': 'Ch', 'ğ': "g'", 'Ğ': "G'", 'ı': 'i', 'İ': 'I', 'ö': "o'", 'Ö': "O'", 'ü': 'u', 'Ü': 'U', 'ə': 'a', 'Ə': 'A' };
// Cyrillic (Uzbek) → Latin, for one letter inside a Latin word («o'зining») and for names (Адхамжон → Adhamjon)
const CL: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
  п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: "'", ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya',
  ў: "o'", қ: 'q', ғ: "g'", ҳ: 'h' };
export function uzLatin(w: string) {
  return [...String(w || '')].map(ch => { const lo = ch.toLowerCase(), m = CL[lo]; if (m === undefined) return ch; return ch !== lo && m ? m[0].toUpperCase() + m.slice(1) : m; }).join('');
}
// one or two Cyrillic letters inside a mostly Latin word (a slip of the model, «o'зining») → Latin; real Russian words stay
export function fixScripts(t: string) {
  return String(t || '').replace(/[ŞşÇçĞğıİÖöÜüƏə]/g, ch => TR[ch] || ch)
    .replace(/[\p{L}'’]+/gu, w => { const cyr = (w.match(/\p{Script=Cyrillic}/gu) || []).length, lat = (w.match(/[A-Za-z]/g) || []).length;
      return cyr && cyr <= 2 && lat >= 3 && /[A-Za-z'][\p{Script=Cyrillic}]{1,2}[A-Za-z]/u.test(w) ? uzLatin(w) : w; }); // inside the word only: «CRMда» stays
}
export function fixTerms(t: string) {
  let s = fixScripts(String(t || ''));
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
  'Golden Booster Red', ...RIVALS_MAIN, 'Mobil', 'Motul', 'Rosneft', 'G-Energy', 'Kixx', '5W-30', '5W-40', '10W-40', '15W-40', '0W-20', 'ATF', 'Dexron', 'karobka', 'zakaz', 'qarz', "to'lov", 'nasiya',
  'shartnoma', 'zamena', 'motorist', 'sintetika', 'polusintetika', 'antifriz', 'prays', 'skidka', 'aksiya'];

// for the AI prompts: who is who, and how the words sound when misheard
export const HINTS = `НАШИ марки (компания MITAL — это мы, НЕ конкуренты): ${OWN.join(', ')}; линейки: Mitanol S-Force / X-Force / M-Force / Turbo / Syngear, DELPIN Classic SX / Extreme / Gasoline / Premium SP, MATTEX Impulse, Golden Booster Purple / Red / Hybrid, Liman (и Liman green).
ГЛАВНЫЕ КОНКУРЕНТЫ на рынке Ферганы (пиши марку ТАК, если звучит похоже): ${RIVALS_MAIN.join(', ')}. Другие марки рынка Узбекистана по странам — ${ORIGINS}. («Дубайское / корейское / турецкое / местное масло» — это марки из этих групп; если марка не названа, так и пиши: «дубайское масло», не выдумывай марку.)
Как это часто слышится: «Дельфин / Delfin» = DELPIN; «Матекс» = MATTEX; «Метанол / Митанол» = Mitanol; «Голден бустер» = Golden Booster; «Корион / Koryon» = Korion; «Микинг» = Micking; «Зитрон / Битрон» = Zitron; «Авено / Авеста» = Aveno; «Форсаж» = Forsaj; «Герман голд» = Germangold; «Зун» = ZOON (конкурент, Корея); «Любек» = Lubex; «Ликви моли» = Liqui Moly; «Кикс» = Kixx; «Экстир», «Хёндай G700» = Hyundai XTeer (G700 — линейка масла XTeer, не машина); «Зик» = ZIC; «Эс ойл» = S-Oil Seven.
«Кортекс / Cortex» = Kortex (конкурент, пишется через K).
ДИЗЕЛЬНОЕ 10W-40 («dizel pozitsiya», «дизельная позиция», для фур, Isuzu, КамАЗ) у Mitanol — это класс CI-4: пиши «10W-40 CI-4», НЕ «SL». SL — бензиновый класс; если агент сказал «дизель» и послышалось «SL», это CI-4.
Вязкость пиши так: 5W-30, 10W-40 («besh v o'ttiz», «пять в тридцать» = 5W-30). karobka moyi / коробка = трансмиссионное масло (ATF); tosol / antifriz = охлаждающая жидкость.`;
