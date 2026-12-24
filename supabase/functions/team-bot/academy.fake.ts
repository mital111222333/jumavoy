// The academy tables in memory, with the few PostgREST filters academy.ts uses — for academy.test.ts and for a local run of the site.
// deno-lint-ignore-file no-explicit-any
export function fakeDb() {
  const T: Record<string, any[]> = {}; let id = 0;
  const defaults: Record<string, () => any> = {
    academy_users: () => ({ id: crypto.randomUUID(), full_name: '', named: false, phone: '', username: '', role: 'agent', created_at: new Date().toISOString(), last_seen: null }),
    academy_logins: () => ({ tg_id: null, user_id: null, created_at: new Date().toISOString() }),
    academy_exams: () => ({ id: ++id }), academy_content_history: () => ({ id: ++id, saved_at: new Date().toISOString() }),
  };
  const cmp = (row: any, k: string, op: string): boolean => {
    const v = row[k];
    if (op === 'is.null') return v == null; if (op === 'not.is.null') return v != null;
    const [, o, x] = op.match(/^(eq|gt|lt)\.(.*)$/s) || []; if (!o) throw new Error('fake: filter ' + op);
    if (v == null) return false;
    return o === 'eq' ? String(v) === x : o === 'gt' ? v > x : v < x;
  };
  // deno-lint-ignore require-await
  const sb = async (path: string, o: any = {}) => {
    const u = new URL('http://x/' + path), t = u.pathname.slice(1), rows = (T[t] ||= []), P = u.searchParams, skip = ['select', 'order', 'limit', 'offset', 'on_conflict'];
    const match = (r: any) => [...P].every(([k, v]) => skip.includes(k) || (k === 'or' ? v.slice(1, -1).split(',').some(c => { const [f, ...rest] = c.split('.'); return cmp(r, f, rest.join('.')); }) : cmp(r, k, v)));
    const copy = (r: any) => structuredClone(r), back = (r: any[]) => /representation/.test(o.prefer || '') ? r.map(copy) : null;
    if (o.method === 'POST') {
      const key = P.get('on_conflict')?.split(','), hit = key && rows.find(r => key.every(k => String(r[k]) === String(o.body[k])));
      if (hit) { if (/merge/.test(o.prefer)) Object.assign(hit, copy(o.body)); else return back([]); return back([hit]); }
      const r = { ...(defaults[t]?.() || {}), ...copy(o.body) }; rows.push(r); return back([r]);
    }
    const found = rows.filter(match);
    if (o.method === 'PATCH') { found.forEach(r => Object.assign(r, copy(o.body))); return back(found); }
    if (o.method === 'DELETE') { T[t] = rows.filter(r => !found.includes(r)); return back(found); }
    const [col, dir] = (P.get('order') || '').split(',')[0].split('.');
    if (col) found.sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (dir === 'desc' ? -1 : 1));
    const off = Number(P.get('offset') || 0); return found.slice(off, off + Number(P.get('limit') || 1000)).map(copy);
  };
  return { T, sb };
}
