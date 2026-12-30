// 30.12.2026 — «сверка остатков»: the owner is with his clients and says «Fozilxon Farg'ona 11 200 dollar» — the client's own word about
// his debt. The code compares it with LINKO, explains the difference when an order or a payment of the same sum is there, and in the
// end gives the total. The pure part (tested); the store and Telegram are in index.ts.
// deno-lint-ignore-file no-explicit-any
const n = (v: any) => Number(v) || 0;
const r2 = (v: number) => Math.round(v * 100) / 100;
export type Row = { client: string; crm: boolean; agent: string; said: number; cur: string; usd: number; linko: number | null; diff: number | null; ok: boolean; hint: string; note: string; at: string };
export type Recon = { id: number; from: string; place: string; target: number; touched: number; rows: Row[]; closed?: string; pending?: { amount: number; cur: string; note: string; at: number } | null };

/** equal within a dollar; a sum said in so'm is converted, so there 2 % is allowed */
export const sameSum = (said: number, linko: number, converted: boolean) => Math.abs(said - linko) <= Math.max(1, converted ? Math.abs(linko) * 0.02 : 0);
const dm = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}`;
/** why it may differ: one order / payment (or two of a kind) of exactly this sum. moves: newest first */
export function whyDiff(diff: number, moves: { kind: 'order' | 'pay' | 'return'; date: string; sum: number }[]): string {
  const need = Math.abs(diff), near = (v: number) => Math.abs(v - need) <= Math.max(1, need * 0.005); if (need < 5) return '';
  // he names less than LINKO → an order he does not know about, or a payment LINKO does not know (cannot be seen);
  // he names more → a payment / a return already in LINKO that he has forgotten
  const want = diff < 0 ? ['order'] : ['pay', 'return'], word: Record<string, string> = { order: 'zakaz', pay: "to'lov", return: 'qaytarish' };
  const l = moves.filter(m => want.includes(m.kind) && m.sum > 0).slice(0, 40), one = l.find(m => near(m.sum));
  if (one) return `${dm(one.date)} dagi ${word[one.kind]} summasiga teng`;
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (near(l[i].sum + l[j].sum)) return `${dm(l[j].date)} va ${dm(l[i].date)} dagi ${word[l[i].kind]}lar yig'indisiga teng`;
  return '';
}
export function put(s: Recon, row: Row): { s: Recon; again: boolean } {
  const i = s.rows.findIndex(r => r.client === row.client), rows = [...s.rows];
  if (i >= 0) rows[i] = row; else rows.push(row);
  return { s: { ...s, rows, touched: Date.now(), pending: null }, again: i >= 0 };
}
export function totals(s: Recon) {
  const known = s.rows.filter(r => r.linko != null), bad = known.filter(r => !r.ok).sort((a, b) => Math.abs(n(b.diff)) - Math.abs(n(a.diff)));
  return { count: s.rows.length, target: s.target, ok: known.filter(r => r.ok).length, bad, unknown: s.rows.filter(r => r.linko == null),
    said: r2(known.reduce((k, r) => k + r.usd, 0)), linko: r2(known.reduce((k, r) => k + n(r.linko), 0)), diff: r2(known.reduce((k, r) => k + n(r.diff), 0)) };
}
export const sheets = (s: Recon, left: { client: string; agent: string; debt: number }[]) => [
  { name: 'Сверка', rows: [['№', 'Клиент', 'Агент', 'Клиент назвал', 'Валюта', 'Клиент, $', 'LINKO, $', 'Разница, $', 'Результат', 'Возможная причина', 'Заметка', 'Когда'],
    ...s.rows.map((r, i) => [i + 1, r.client, r.agent, r.said, r.cur, r.usd, r.linko ?? '', r.diff ?? '', r.linko == null ? 'нет в LINKO' : r.ok ? 'сходится' : 'расхождение', r.hint, r.note, r.at])] },
  { name: 'Не проверены', rows: [['Клиент', 'Агент', 'Долг по LINKO, $'], ...left.map(c => [c.client, c.agent, c.debt])] }].filter(x => x.rows.length > 1);

const MONEYISH = /(oldim|oldi\b|berdi|berdim|beradi|va.?da|обеща|отдаст|yanvar|январ|fevral|феврал|dekabr|декабр|to'?la[dgy]|тўла|взял|дал|заплат|отдал|rasxod|расход|xarajat|kirim|приход|hamyon|yozib qo'?y|zakaz|buyurtma|заказ|eslat|напомн|narx|нарх|цена|chegirma|skidka|komandirov|taksi|obed|ujin|otel|benzin)/i;
const NODEBT = /(qarz\S*\s+(yo'?q|қолмаган|qolmagan)|долга нет|нет долга|ничего не должен|nol\b|ноль)/i;
/** while a сверка is on: «name + sum» is a client's word about his debt, not money for the wallet */
export function looksSaid(q: string, amounts: number[]) {
  const t = String(q || '').replace(/[ʻʼ‘’`]/g, "'").trim();
  if (!t || t.length > 220 || /\?\s*$/.test(t) || t.startsWith('/')) return false;
  if (NODEBT.test(t)) return true;
  // «Azizbek 850» — a bare number at the end counts too
  return (amounts.length > 0 || /\p{L}\s+\d{2,6}([.,]\d+)?\s*(\$|dollar|доллар|долл?)?\s*[.!]?$/iu.test(t)) && /\p{L}{4,}/u.test(t) && !MONEYISH.test(t);
}
