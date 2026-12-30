// 30.12.2026 — the promises to pay (view pay_promise_state: agents' visit reports + told in words, with what LINKO got since).
// Pure, tested: which promise of a client counts now, is it kept, how many times he has promised. Used by team-bot (09:00, the agent)
// and ai-bot (19:00, the owner).
// deno-lint-ignore-file no-explicit-any
const n = (v: any) => Number(v) || 0;
export type PRow = { key: string; user_id: string | null; agent: string; day: string; client: string; amount: number | null; currency: string; date: string; debt: number | null; phone?: string | null; paid: number | null; last_paid: string | null };
export type Promise1 = { client: string; agent: string; user_id: string | null; date: string; day: string; amount: number | null; currency: string; debt: number | null; phone: string; paid: number; state: 'today' | 'late' | 'soon' | 'kept'; tries: number };
const shift = (d: string, k: number) => new Date(Date.parse(d + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);
export const PAST = 10; // a promise broken longer ago is an ordinary debt

/** one line per client: his newest promise. rate — so'm for $1 (a sum named in so'm) */
export function book(rows: PRow[], today: string, rate = 12000): Promise1[] {
  const by = new Map<string, PRow[]>();
  for (const r of rows || []) { if (!r?.client || !/^\d{4}-\d{2}-\d{2}$/.test(String(r.date || ''))) continue; const k = `${r.user_id || ''}|${r.client.toLowerCase()}`; by.set(k, [...(by.get(k) || []), r]); }
  const out: Promise1[] = [];
  for (const l of by.values()) {
    l.sort((a, b) => String(b.day).localeCompare(String(a.day)) || (Number(b.key.slice(1)) - Number(a.key.slice(1))));
    const r = l[0], usd = r.amount == null || r.amount <= 0 ? null : r.currency === 'UZS' ? r.amount / rate : r.amount, paid = n(r.paid), known = r.debt != null;
    // no sum named: any money about that day is the promise kept; the debt closed — kept whatever the sum was
    const kept = known && (n(r.debt) <= 10 || (usd != null ? paid >= usd * 0.9 : paid >= 1 && String(r.last_paid || '') >= shift(r.date, -2)));
    const state = kept ? 'kept' : r.date === today ? 'today' : r.date < today ? 'late' : 'soon';
    if (state === 'late' && (!known || r.date < shift(today, -PAST))) continue; // not in LINKO — nobody knows whether he paid
    out.push({ client: r.client, agent: r.agent, user_id: r.user_id, date: r.date, day: r.day, amount: r.amount || null, currency: r.currency, debt: r.debt, phone: String(r.phone || ''), paid, state, tries: new Set(l.map(x => x.date).filter(d => d <= today)).size });
  }
  return out.sort((a, b) => b.tries - a.tries || n(b.debt) - n(a.debt));
}
const dm = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}`;
const usd = (v: any) => '$' + Math.round(n(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const sumOf = (p: Promise1) => p.amount == null ? '' : p.currency === 'UZS' ? `${Math.round(p.amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so'm` : usd(p.amount);
const debt = (p: Promise1) => (p.debt == null ? '' : `qarzi ${usd(p.debt)}`);
const again = (p: Promise1) => (p.tries >= 3 ? `🔴 ${p.tries}-marta va'da` : p.tries === 2 ? "2-marta va'da" : '');

/** 09:00, to the agent — one message; '' — nothing today */
export function agentText(list: Promise1[], agent: string, today: string) {
  const now = list.filter(p => p.state === 'today').slice(0, 10), late = list.filter(p => p.state === 'late').slice(0, 6); if (!now.length && !late.length) return '';
  const line = (p: Promise1, old: boolean) => `• ${p.client} — ${[old ? `${dm(p.date)} ga ${sumOf(p) || "to'lov"} va'da qilgan, ${p.paid >= 1 ? `${usd(p.paid)} berdi` : "to'lamadi"}` : sumOf(p), debt(p), again(p)].filter(Boolean).join(' · ')}${p.phone ? `\n   📞 ${p.phone}` : ''}`;
  return [now.length ? `💵 Bugun to'lov kuni, ${String(agent || '').split(/\s+/)[0]} aka:\n${now.map(p => line(p, false)).join('\n')}` : '',
    late.length ? `⚠️ Va'da muddati o'tgan:\n${late.map(p => line(p, true)).join('\n')}` : '',
    "Yangi sana aytsa, menga ayting: «Jasurbek 5-yanvarda 500 dollar beradi» — o'sha kuni eslataman."].filter(Boolean).join('\n\n');
}
/** 19:00, to the owner: who kept his word today, who did not, what is due tomorrow; '' — nothing */
export function ownerBlock(list: Promise1[], today: string) {
  const f = (p: Promise1) => String(p.agent || '').split(/\s+/)[0], day = list.filter(p => p.date === today), kept = day.filter(p => p.state === 'kept' && p.paid >= 1), no = day.filter(p => p.state === 'today');
  const late = list.filter(p => p.state === 'late').slice(0, 5), next = list.filter(p => p.state === 'soon' && p.date === shift(today, 1));
  const line = (p: Promise1) => `${p.client} (${f(p)}) — ${[p.paid >= 1 ? `${sumOf(p) ? `${sumOf(p)} dan ` : ''}${usd(p.paid)} berdi` : `${sumOf(p) ? sumOf(p) + ' ' : ''}to'lamadi`, debt(p), again(p)].filter(Boolean).join(' · ')}`;
  if (!kept.length && !no.length && !late.length && !next.length) return '';
  return [`💵 To'lov va'dalari`, ...kept.slice(0, 6).map(p => `✅ ${p.client} (${f(p)}) — ${usd(p.paid)} berdi${n(p.debt) > 10 ? `, qoldi ${usd(p.debt)}` : ''}`), ...no.slice(0, 8).map(p => `❌ ${line(p)}`),
    ...late.map(p => `⌛ ${dm(p.date)}: ${line(p)}`), next.length ? `📅 Ertaga: ${next.slice(0, 6).map(p => `${p.client}${sumOf(p) ? ` ${sumOf(p)}` : n(p.debt) ? ` (${debt(p)})` : ''}`).join(', ')}` : ''].filter(Boolean).join('\n');
}
