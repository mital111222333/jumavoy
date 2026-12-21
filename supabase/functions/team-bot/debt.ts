// deno-lint-ignore-file no-explicit-any
// 21.12: what a client still has to pay, and when — without counting the same money twice.
// The CRM's payment calendar (cab.cal) has the same debt in it more than once: the parts of the orders (kind «spec») or the
// months of a contract («ct») AND the client's own schedule / promise («prom»); and a half-paid part stands there whole.
// 65 of 81 clients were shown as «overdue» by more than they owed. Here:
//   • a part of an order counts by its unpaid rest (cards[client].ord[].parts[].u), a contract month — by plan − paid;
//   • the parts and the promises are two views of ONE debt: by any date the bigger of the two counts, never their sum;
//   • never more than the client's debt now; no debt — nothing to pay.
// Pure — used by cabinetOf (index.ts), so every screen and answer of the agents' bot gets these rows.

type Row = { d: string; s: number; st: string; kind?: string; client: string; why?: string };
const n = (v: any) => Number(v) || 0, r2 = (v: number) => Math.round(v * 100) / 100;

export function openRows(cab: any, today: string): Row[] {
  const by = new Map<string, any[]>();
  for (const x of Array.isArray(cab?.cal) ? cab.cal : []) if (x?.client && x?.d) (by.get(x.client) || by.set(x.client, []).get(x.client)!).push(x);
  const debts = new Map<string, number>((Array.isArray(cab?.clients) ? cab.clients : []).filter((c: any) => c?.debt != null).map((c: any) => [c.name, n(c.debt)]));
  const long: any[] = Array.isArray(cab?.contracts?.long) ? cab.contracts.long : [];
  const out: Row[] = [];
  for (const [client, all] of by) {
    const debt = debts.get(client) ?? Infinity; if (debt <= 0.5) continue;
    const open = all.filter(x => x.st !== 'paid'), prom = open.filter(x => x.kind === 'prom');
    const parts = all.some(x => x.kind === 'spec') ? (cab?.cards?.[client]?.ord || []).flatMap((o: any) => Array.isArray(o?.parts) ? o.parts : []).filter((p: any) => p?.d && p.u != null) : [];
    const months = long.filter(k => k?.client === client).flatMap(k => Array.isArray(k.months) ? k.months : []);
    const base: any[] = [...parts.map((p: any) => ({ d: p.d, s: n(p.u), kind: 'spec', why: all.find(x => x.kind === 'spec' && x.d === p.d)?.why })),
      ...open.filter(x => x.kind !== 'prom' && !(x.kind === 'spec' && parts.length)).map(x => {
        const m = x.kind === 'ct' ? months.find((m: any) => m.to === x.d && Math.abs(n(m.plan) - n(x.s)) < 0.01) : null;
        return m ? { ...x, s: Math.max(0, n(x.s) - n(m.paid)) } : x;
      })];
    const upTo = (rows: any[], d: string) => rows.reduce((s, x) => x.d <= d ? s + n(x.s) : s, 0);
    let told = 0;
    for (const d of [...new Set([...base, ...prom].map(x => String(x.d)))].sort()) {
      const b = upTo(base, d), p = upTo(prom, d), s = r2(Math.min(debt, Math.max(b, p)) - told);
      if (s <= 0.5) continue; // cents wait for the next date
      const src = (b >= p ? base : prom).find(x => x.d === d) || [...base, ...prom].find(x => x.d === d);
      out.push({ d, s, st: d < today ? 'late' : 'wait', client, kind: src.kind, ...(src.why ? { why: src.why } : {}) });
      told = r2(told + s);
    }
  }
  return out.sort((a, b) => a.d.localeCompare(b.d));
}
// the cabinet with the calendar in which open rows add up to the truth; the paid rows stay as they were
export function honestCal(cab: any, today: string) {
  if (!cab || !Array.isArray(cab.cal)) return cab;
  return { ...cab, cal: [...cab.cal.filter((x: any) => x?.st === 'paid'), ...openRows(cab, today)] };
}
