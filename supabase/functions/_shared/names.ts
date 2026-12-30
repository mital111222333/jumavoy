// Names and places said aloud (30.12.2026) — shared by ai-bot and team-bot. Everything here works on norm()-ed text
// (Latin, lower case, h → x, no apostrophes, no double letters).
//  • canonPlaces — «Андижан», «Андижон» and «Andijon» are one word (28.12: «в базе нет записей со словами „Андижан“», 13 were there)
//  • sameWords   — «Fozilxon Fargona» = «Farg'ona Fozilxon» (the CRM renamed its clients, the notes kept the old names)
//  • heardLike   — what the ears made of a name: Hosilxon, Qozilxon, Bozorxon, Xozirxon → Fozilxon (November–December chats)
//  • routeOf     — «Toshkentga qaytadigan bilet», «из Андижана в Ташкент» → from / to (26.12: the wrong ticket twice)

const PLACE_ALIAS: [RegExp, string][] = [
  [/\bandijan/g, 'andijon'], [/\bfergan/g, 'fargon'], [/\bfargan/g, 'fargon'], [/\bmargilan|\bmargelan/g, 'margilon'], [/\bkokand|\bqokand|\bkoqon|\bqokon|\bkokon/g, 'qoqon'],
  [/\bta[shx]*kent|\bto[shx]+kint|\bto[shx]+ken(?!t)/g, 'tosxkent'], [/\bkuva/g, 'quva'], [/\bsamarkand/g, 'samarqand'], [/\bbuxara/g, 'buxoro'], [/\bmarxomat|\bmarkamat|\bmarcamat/g, 'marxamat']];
const PLACE_ANY = /\b(andija|fergan|fargan|marg[ie]la|kokan|qokan|koqon|qoko|ta[shx]*ken|to[shx]+k[ie]n(?!t)|to[shx]+kint|kuva|samarkan|buxara|marxom|mar[kc]am)/;
export function canonPlaces(s: string) { if (!PLACE_ANY.test(s)) return s; for (const [re, to] of PLACE_ALIAS) s = s.replace(re, to); return s; }

const CITY = 'andijon|namangan|fargona|toshkent|margilon|qoqon|samarqand|buxoro|quva|quvasoy|rishton|oltiariq|toshloq|qoshtepa|yozyovon|chust|pop|chortoq|kosonsoy|uychi|asaka|marxamat|shaxrixon';
const CASE = '(?:ga|ka|qa|da|dan|ni|ning|dagi|gi|lik)?';
// norm() writes h as x: «tosxkent», «risxton», «cxust» — read back here
const hs = (w: string) => w.replace(/([sc])x/g, '$1h');
const CITY_RE = new RegExp(`^(${CITY})${CASE}$`);
/** the town in a word, with or without an ending («fargonaga» → fargona) */
export const cityWord = (w: string) => (hs(w).match(CITY_RE) || [])[1] || '';

const split = (s: string) => s.split(' ').filter(Boolean);
export const sameWords = (a: string, b: string) => { const x = split(a).sort().join(' '); return !!x && x === split(b).sort().join(' '); };

// ── by ear ──
const VOW = 'aeiou', LIKE = ['bpfv', 'szc', 'td', 'rl', 'kqgx', 'mn', 'jyi'];
function swap(a: string, b: string) {
  if (a === b) return 0;
  const va = VOW.includes(a), vb = VOW.includes(b);
  if (va && vb) return 0.4;
  if (va !== vb) return 1;
  if (LIKE.some(g => g.includes(a) && g.includes(b))) return 0.4;
  return 'fxqkb'.includes(a) && 'fxqkb'.includes(b) ? 0.6 : 1; // «Fozil» ↔ «Hosil» ↔ «Qozil»
}
/** 1 — the same sound … 0; words with another number of syllables are different names (Mahmudjon ≠ Muhammadjon) */
export function soundsLike(a: string, b: string) {
  if (a === b) return 1;
  const syl = (s: string) => s.replace(/[^aeiou]/g, '').length;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1 || syl(a) !== syl(b)) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + swap(a[i - 1], b[j - 1]));
    prev = cur;
  }
  return 1 - prev[b.length] / Math.max(a.length, b.length);
}
export const EAR_MIN = 0.83;
const EARLESS = /^(aka|uka|opa|kl[iy]ent\S*|mijoz\S*|degan|bo?yicha|togrisida|xaqida)$/;
const bare = (w: string) => w.replace(/(ning|dan|dagi|ga|ni|da|ka)$/, '');
/**
 * The names (normalized) that sound like what was said. The town he named must be the town of the client; every other word must
 * sound like a word of the name. `place` — he named the town and it is there (then one single hit may be trusted).
 */
export function heardLike(query: string, names: string[]): { i: number; s: number; place: boolean }[] {
  const all = split(query).filter(w => !EARLESS.test(w)), towns = all.map(cityWord).filter(Boolean), said = all.filter(w => !cityWord(w));
  if (!said.length || !said.some(w => w.length >= 5)) return [];
  const out: { i: number; s: number; place: boolean }[] = [];
  names.forEach((name, i) => {
    const t = split(name), place = towns.length > 0 && towns.some(c => t.some(x => cityWord(x) === c));
    if (towns.length && !place && t.some(x => cityWord(x))) return;
    let sum = 0;
    for (const w of said) {
      let k = 0; for (const x of t) if (!cityWord(x)) k = Math.max(k, soundsLike(w, x), bare(w) !== w ? soundsLike(bare(w), x) : 0);
      if (k < EAR_MIN) return; sum += k;
    }
    // «Farg'ona Fozilxon» before «Farg'ona Fozilxon GB»
    out.push({ i, s: sum / said.length - 0.03 * Math.max(0, t.filter(x => !cityWord(x)).length - said.length), place });
  });
  return out.sort((a, b) => b.s - a.s);
}
/** one clear answer: the town is right and nobody else is as near */
export const heardOne = (h: { i: number; s: number; place: boolean }[]) => h.length && h[0].place && (h.length === 1 || h[0].s - h[1].s >= 0.025) ? h[0].i : -1;

// ── from where to where ──
const ROUTE_RE = new RegExp(`^(${CITY})(ga|ka|dan|a|e|u|)$`); // «Andijonga», «из Андижана», «в Ташкенте»
export type Route = { from: string; to: string };
export function routeOf(text: string, norm: (s: any) => string): Route {
  const raw = String(text || ''), w = split(canonPlaces(norm(raw))), r: Route = { from: '', to: '' }, seen: string[] = [];
  w.forEach((x0, i) => {
    const m = hs(x0).match(ROUTE_RE); if (!m) return;
    const c = m[1], end = m[2], p = w[i - 1] || '';
    if (!seen.includes(c)) seen.push(c);
    if (end === 'dan' || /^(iz|s|ot)$/.test(p)) r.from ||= c; else if (end === 'ga' || end === 'ka' || /^(v|na|do)$/.test(p)) r.to ||= c;
  });
  // «Ташкент — Андижан», «ТОШКЕНТ-ШИМОЛИЙ-АНДИЖОН 1.pdf»: the first is from, the last is to
  if (!r.from && !r.to && seen.length >= 2) { r.from = seen[0]; r.to = seen.at(-1)!; }
  else if (seen.length === 2) { if (r.from && !r.to) r.to = seen.find(x => x !== r.from)!; else if (r.to && !r.from) r.from = seen.find(x => x !== r.to)!; }
  return r;
}
/** +1 the same way, −1 the way back, 0 nothing to compare */
export const routeFit = (want: Route, have: Route) => {
  if (!(want.from || want.to) || !(have.from || have.to)) return 0;
  if (want.to && have.from === want.to || want.from && have.to === want.from) return -1;
  return (!want.to || have.to === want.to) && (!want.from || have.from === want.from) ? 1 : 0;
};
