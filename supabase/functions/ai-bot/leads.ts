// 30.12.2026 — a new client → a deal. The owner finds shops on his trips (25.12 Andijan: 13 clients, class, brands, volumes) and nothing
// happened after that. Every new client gets a stage, the next step and its day; the bot brings them back at 10:00 until the first order.
// The pure part (tested); the table client_leads and Telegram are in index.ts.
// deno-lint-ignore-file no-explicit-any
const n = (v: any) => Number(v) || 0;
export type Lead = { id: number; client: string; region: string; klass: string; volume: number | null; stage: string; next_step: string; next_date: string | null; note: string; log: any[]; updated_at?: string };
export const STAGES: Record<string, { uz: string; ru: string; i: string }> = {
  new: { uz: 'yangi', ru: 'новый', i: '🆕' }, talk: { uz: 'gaplashildi', ru: 'поговорили', i: '💬' }, offer: { uz: 'taklif berildi', ru: 'предложение отправлено', i: '📄' },
  trial: { uz: 'sinov zakazi', ru: 'пробный заказ', i: '🧪' }, contract: { uz: 'shartnoma kelishilyapti', ru: 'согласуем договор', i: '✍️' }, won: { uz: 'mijoz boʻldi', ru: 'стал клиентом', i: '🏆' }, lost: { uz: 'boʻlmadi', ru: 'не получилось', i: '✖️' } };
export const open = (l: Lead) => l.stage !== 'won' && l.stage !== 'lost';
export const NEXT: Record<string, string> = { new: 'Telefon qilib, taklif berish', talk: 'Narx va shartni yuborish', offer: 'Taklif boʻyicha javobini olish', trial: 'Sinov zakazini rasmiylashtirish', contract: 'Shartnomani imzolash' };

/** «Клас А клиент», «Klass C», «B klass», «A клиент» — Cyrillic letters are Latin ones here */
export function klassOf(text: string): '' | 'A' | 'B' | 'C' {
  const t = String(text || ''), m = t.match(/(?:klass?|класс?)\s*[«"]?\s*([ABCАВСБabcавсб])(?![\p{L}\d])/iu) || t.match(/(?<![\p{L}\d])([ABCАВСБabcавсб])\s*[»"]?\s*(?:klass?|класс?|kl[iy]ent|клиент|toifa)/iu); if (!m) return '';
  const c = m[1].toUpperCase(); return c === 'A' || c === 'А' ? 'A' : c === 'B' || c === 'В' || c === 'Б' ? 'B' : 'C';
}
/** the monthly volume in $: the biggest sum he named («Мойдан объём 10000$», «5-7 минг $» → 7000) */
export function volumeOf(text: string): number | null {
  let best = 0;
  for (const m of String(text || '').matchAll(/(\d[\d ]*(?:[.,]\d+)?)\s*(?:[-–]\s*(\d[\d ]*))?\s*(ming|минг|тыс\S*)?\s*(\$|dollar|доллар)/giu)) {
    const v = Number((m[2] || m[1]).replace(/ /g, '').replace(',', '.')) * (m[3] ? 1000 : 1); if (v >= 100 && v <= 1e6 && v > best) best = v;
  }
  return best || null;
}
export const addDay = (d: string, k: number) => new Date(Date.parse(d + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);
/** k working days later: not on Sunday, not on 1 January */
export function workday(d: string, k: number) { let x = d; for (let i = 0; i < k;) { x = addDay(x, 1); if (new Date(x + 'T00:00:00Z').getUTCDay() !== 0 && !x.endsWith('-01-01')) i++; } return x; }
const RANK: Record<string, number> = { A: 3, B: 2, C: 1 };
export const byWorth = (a: Lead, b: Lead) => (RANK[b.klass] || 0) - (RANK[a.klass] || 0) || n(b.volume) - n(a.volume);
export const due = (l: Lead[], today: string) => l.filter(x => open(x) && x.next_date && x.next_date <= today).sort(byWorth);
const dm = (d: any) => (d ? `${String(d).slice(8, 10)}.${String(d).slice(5, 7)}` : '');
const usd = (v: any) => '$' + Math.round(n(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const meta = (l: Lead) => [l.klass && `${l.klass} klass`, l.volume && `oyiga ${usd(l.volume)}`].filter(Boolean).join(', ');

export function morning(l: Lead[], phones: Map<string, string>, today: string) {
  const d = due(l, today).slice(0, 4); if (!d.length) return null;
  const more = due(l, today).length - d.length;
  const text = [`🤝 Bugun yangi mijozlar bilan gaplashamiz (${d.length}${more > 0 ? ` · yana ${more} ta kutyapti` : ''}):`,
    ...d.map((x, i) => `${i + 1}. ${x.client}${meta(x) ? ` · ${meta(x)}` : ''}\n   ➡️ ${x.next_step || NEXT[x.stage]}${x.next_date! < today ? ` (${dm(x.next_date)} dan beri)` : ''}\n   ${phones.get(x.client) ? `📞 ${phones.get(x.client)}` : '📵 telefoni yoʻq — kontaktini shu yerga yuboring'}`)].join('\n');
  return { text, kb: d.map((x, i) => [{ text: `✅ ${i + 1}. Gaplashdim`, callback_data: `ld:talk:${x.id}` }, { text: `⏭ ${i + 1}. Ertaga`, callback_data: `ld:later:${x.id}` }]) };
}
export function funnel(l: Lead[], phones: Map<string, string>, uz: boolean) {
  const act = l.filter(open), out: string[] = [uz ? `🤝 Yangi mijozlar: ${act.length} ta ishda${l.length - act.length ? `, 🏆 ${l.filter(x => x.stage === 'won').length} mijoz boʻldi, ✖️ ${l.filter(x => x.stage === 'lost').length} boʻlmadi` : ''}` : `🤝 Новые клиенты: в работе ${act.length}${l.length - act.length ? `, 🏆 стали клиентами ${l.filter(x => x.stage === 'won').length}, ✖️ отказ ${l.filter(x => x.stage === 'lost').length}` : ''}`];
  for (const s of Object.keys(STAGES)) { const g = act.filter(x => x.stage === s).sort((a, b) => String(a.next_date || '9').localeCompare(String(b.next_date || '9')) || byWorth(a, b)); if (!g.length) continue;
    out.push(`${STAGES[s].i} ${uz ? STAGES[s].uz : STAGES[s].ru} (${g.length}):\n${g.map(x => `• ${dm(x.next_date) || '—'} ${x.client}${meta(x) ? ` · ${meta(x)}` : ''} — ${x.next_step || NEXT[x.stage]}${phones.get(x.client) ? '' : ' 📵'}`).join('\n')}`); }
  const no = act.filter(x => !phones.get(x.client)).length; if (no) out.push(uz ? `📵 ${no} tasining telefoni yoʻq — kontaktini yuboring, oʻzim yozib qoʻyaman.` : `📵 Без телефона: ${no}. Пришлите контакт — запишу сам.`);
  return out.join('\n\n');
}
