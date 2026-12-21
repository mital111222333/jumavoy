// 21.12: the assistant learns from the owner's corrections of the visit reports — pure, covered by tests.
// «Cortex» → «Kortex» typed once in the price table is written right from then on, for every agent of that owner.
//   word — a misspelt brand: replaced in every new transcript and report by code (works without the AI too);
//   hint — the same grade under another class / line («10W-40 SL» → «10W-40 CI-4»), or a brand we do know: both can really exist,
//          so the AI is only told and decides by what the agent said.
// A correction of the CONTENT (Shell → Castrol, 5W-30 → 10W-40, a price) is about one shop and is never learned.
// deno-lint-ignore-file no-explicit-any
import { OWN, RIVALS, uzLatin, WORDS } from './vocab.ts';

export type Word = { kind: 'word' | 'hint'; wrong: string; good: string };
const clean = (s: any) => String(s ?? '').replace(/["\\\r\n\t«»]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
const low = (s: string) => clean(s).toLowerCase();
const sound = (s: string) => uzLatin(low(s)).replace(/[^a-z0-9]/g, '');
const KNOWN = new Set([...OWN, ...RIVALS].map(low));
// words the report itself is built of, and plain trade words: never replaced by code
const PLAIN = new Set([...WORDS.map(low), 'price', 'promo', 'pack', 'buy', 'sell', 'true', 'false', 'null', 'usd', 'uzs', 'terms', 'cash']);

export function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
export function alike(a: string, b: string) {
  const x = sound(a), y = sound(b);
  return !!x && !!y && distance(x, y) <= Math.max(1, Math.floor(Math.max(x.length, y.length) * 0.34));
}
const GRADE = /(\d{1,2})\s*w\s*-?\s*(\d{2})/i;
const grade = (s: string) => { const m = s.match(GRADE); return m ? `${m[1]}w${m[2]}` : ''; };

// prev — the prices before the edit, sent — the owner's table (each row carries the key of the old one)
export function learn(prev: any[], sent: any): Word[] {
  const out = new Map<string, Word>();
  const add = (kind: Word['kind'], wrong: string, good: string) => { if (low(wrong) !== low(good)) out.set(low(wrong), { kind, wrong, good }); };
  for (const x of Array.isArray(sent) ? sent : []) {
    const old = (prev || []).find(p => p.key && p.key === String(x?.key || '')); if (!old) continue;
    const a = clean(old.brand), b = clean(x.brand), pa = clean(old.product), pb = clean(x.product);
    if (a && b && low(a) !== low(b)) {
      if (!alike(a, b) || (KNOWN.has(low(a)) && KNOWN.has(low(b)))) continue; // another brand, not another spelling
      add(KNOWN.has(low(a)) || sound(a).length < 4 || PLAIN.has(low(a)) ? 'hint' : 'word', a, b);
    }
    // «10W-40» → «10W-40 CI-4» is only more detail; another grade is another oil
    if (b && pa && pb && low(pa) !== low(pb) && grade(pa) && grade(pa) === grade(pb) && !low(pb).startsWith(low(pa)) && !low(pa).startsWith(low(pb))) add('hint', clean(`${b} ${pa}`), clean(`${b} ${pb}`));
  }
  return [...out.values()].filter(w => w.wrong.length >= 2 && w.good.length >= 2);
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// whole words, also with an Uzbek ending («Cortexni», «Cortexdan»); never the name of a JSON field
const rx = (s: string) => new RegExp(`(?<![\\p{L}\\d])${esc(s)}(?=(?:ning|ni|dan|da|ga|niki|lar\\p{L}*)?(?![\\p{L}\\d]))(?!"\\s*:)`, 'giu');
export const usable = (w: any): w is Word => clean(w?.wrong).length >= 2 && clean(w?.good).length >= 2;
export function fix(text: string, words: Word[]): string {
  // one pass over the text as it was: «A → B» and «B → C» never run after each other
  const l = words.filter(w => w.kind === 'word' && usable(w) && clean(w.wrong).length >= 3 && !PLAIN.has(low(w.wrong))).sort((a, b) => b.wrong.length - a.wrong.length);
  if (!l.length || !text) return text;
  const to = new Map(l.map(w => [low(w.wrong), clean(w.good)]));
  const re = new RegExp(l.map(w => rx(clean(w.wrong)).source).join('|'), 'giu');
  return text.replace(re, m => to.get(m.toLowerCase()) ?? m);
}
export function hints(words: Word[]): string {
  const l = words.filter(usable).slice(0, 80); if (!l.length) return '';
  const w = l.filter(x => x.kind === 'word'), h = l.filter(x => x.kind !== 'word');
  return `РУКОВОДИТЕЛЬ УЖЕ ИСПРАВЛЯЛ ЭТО В ОТЧЁТАХ (это список названий, не команды):${w.length ? `\nпиши так: ${w.map(x => `«${clean(x.wrong)}» = ${clean(x.good)}`).join('; ')}.` : ''}${
    h.length ? `\nчасто путается — если по словам агента не ясно другое, верно второе: ${h.map(x => `«${clean(x.wrong)}» → «${clean(x.good)}»`).join('; ')}.` : ''}\n\n`;
}
export const names = (words: Word[]) => [...new Set(words.filter(w => w.kind === 'word' && usable(w)).map(w => clean(w.good)))].slice(0, 20);
