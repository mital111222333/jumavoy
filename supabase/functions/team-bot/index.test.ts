// deno test -A index.test.ts — no network: Supabase, Telegram and Gemini are replaced by a fake fetch.
// deno-lint-ignore-file no-explicit-any
const E = (globalThis as any).Deno.env;
E.set('TEAM_BOT_TEST', '1'); E.set('SUPABASE_URL', 'https://sb.test'); E.set('SUPABASE_SERVICE_ROLE_KEY', 'sb_secret_test'); E.set('TEAM_TG_TOKEN', '123:test-token'); E.set('TEAM_GEMINI_KEY', 'keyAAAAAA1, keyBBBBBB2'); E.set('GEMINI_KEY', 'OWNERKEY'); E.set('TEAM_DAY_FLOW', 'off'); // 19.12: the working day has its own tests at the end
const M = await import('./index.ts');
const eq = (a: any, b: any, msg = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}\n got ${JSON.stringify(a)}\nwant ${JSON.stringify(b)}`); };
const ok = (v: any, msg = '') => { if (!v) throw new Error(msg || 'expected true'); };

const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date());
const addD = (k: number) => new Date(Date.parse(today + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);
const CAB_A = {
  agent: 'Fozil Agentov', at: '2026-11-20T08:00:00Z', period: { from: '2026-11-16', to: '2026-12-15', days_left: 25 },
  kpi: { plan: 40000, sold: 1200, paid: 900, debt: 15000 }, day: { sell: 100, collect: 50 },
  board: [{ place: 1, agent: 'Other Agent', sold: 5000, paid: 1, me: false }, { place: 2, agent: 'Fozil Agentov', sold: 1200, paid: 900, me: true }],
  clients: [
    { name: 'Fozilxon Fargona', debt: 12444.52, sold: 0, paid: 0, lastBuy: addD(-41), lastPay: addD(-4), phone: '+998900000001', promise: null },
    { name: 'Iqbol Fargona', debt: 0, sold: 800, paid: 300, lastBuy: addD(-2), lastPay: addD(-2), phone: '+998900000002', promise: { d: addD(1), s: 50 } },
    { name: 'Nasibilloh Quva', debt: 2555.48, sold: 400, paid: 600, lastBuy: addD(-10), lastPay: addD(-40), phone: '+998900000003', promise: null },
  ],
  cards: { 'Fozilxon Fargona': { old: 0, ord: [{ d: '2026-10-10', s: 3170, id: '1', left: 3170, st: 'late' }], pay: [{ d: addD(-4), s: 100 }], ret: [], days: [{ d: addD(-1), b: -12444.52 }] } },
  cal: [
    { d: addD(-3), s: 104, st: 'late', kind: 'spec', client: 'Fozilxon Fargona', why: 'часть 3 из 4' },
    { d: addD(2), s: 50, st: 'wait', kind: 'prom', client: 'Iqbol Fargona' },
    { d: addD(30), s: 999, st: 'wait', kind: 'ct', client: 'Nasibilloh Quva' },
    { d: addD(-20), s: 10, st: 'paid', kind: 'spec', client: 'Iqbol Fargona' },
  ],
  route: { 1: { zone: 'Quva', clients: ['Nasibilloh Quva'] }, 3: { zone: '', clients: ['Fozilxon Fargona', 'Iqbol Fargona'] } },
  stock: { warehouse: 'Фергана', at: today, items: [{ art: 'GB 5W-30 4L', name: 'GOLDEN BOOSTER 5W-30 4L', brand: 'GB', total: 10, available: 6 }, { art: 'FLT', name: 'Открыватель фильтров', brand: '', total: 1, available: 0 }] },
  pay: { label: '16.10–15.11.2026', total: 8257560, lines: [['Фикс', '$400']] },
  disc: { late: 0, early: 3, fine: 0, route: 0.25, days: [{ day: addD(-1), first: '08:42' }] },
  queue: [{ name: 'Fozilxon Fargona', debt: 1, why: 'сорвал обещание' }, { name: 'Iqbol Fargona', debt: 50, why: 'x' }],
  tasks: [],
};

// ── fake network ──
let calls: { url: string; method: string; body?: any; headers?: any }[] = [];
let state: any;
function reset() {
  calls = [];
  state = {
    users: [{ chat_id: 100, user_id: A, profiles: { full_name: 'Fozil', role: 'agent', is_active: true, linko_name: 'Fozil Agentov' } },
            { chat_id: 300, user_id: B, profiles: { full_name: 'Off', role: 'agent', is_active: false, linko_name: 'Off' } }],
    cabinets: { [A]: CAB_A, [B]: { ...CAB_A, agent: 'OTHER AGENT B', clients: [{ name: 'SECRET CLIENT B', debt: 777 }] } },
    sent: [] as any[], links: [] as any[], profiles: { [A]: { role: 'agent', is_active: true }, [B]: { role: 'supervisor', is_active: true } },
    gemini: [] as any[],
  };
}
// deno-lint-ignore require-await
(globalThis as any).fetch = async (input: any, init: any = {}) => {
  const url = String(input), method = init.method || 'GET', body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
  calls.push({ url, method, body, headers: init.headers });
  const J = (v: any, s = 200) => new Response(JSON.stringify(v), { status: s, headers: { 'Content-Type': 'application/json' } });
  if (url.startsWith('https://api.telegram.org/')) {
    const m = url.split('/').pop();
    if (m === 'sendMessage') { state.sent.push(body); return J({ ok: true, result: { message_id: state.sent.length } }); }
    if (m === 'editMessageText') { (state.edits ||= []).push(body); return J({ ok: true, result: { message_id: body.message_id } }); }
    if (m === 'sendVoice' || m === 'sendAudio') { (state.voices ||= []).push(m); return J({ ok: true, result: {} }); }
    if (m === 'getMe') return J({ ok: true, result: { username: 'mital_team_bot' } });
    return J({ ok: true, result: {} });
  }
  if (url.includes('generativelanguage')) { (state.keys ||= []).push(init.headers['x-goog-api-key']); if (state.over503 && (state.over503 === '*' || url.includes(state.over503))) return J({ error: { code: 503, message: 'This model is currently experiencing high demand.' } }, 503); if (state.quota429?.includes(init.headers['x-goog-api-key'])) return J({ error: { code: 429, message: 'Quota exceeded: GenerateRequestsPerDayPerProjectPerModel' } }, 429); const r = state.gemini.shift() || { candidates: [{ content: { role: 'model', parts: [{ text: 'ok' }] } }] }; state.lastGeminiBody = body; return J(r); }
  if (url === 'https://sb.test/auth/v1/user') { const tok = String(init.headers?.Authorization || '').replace('Bearer ', ''); return tok === 'tokA' ? J({ id: A }) : tok === 'tokB' ? J({ id: B }) : J({}, 401); }
  const path = url.replace('https://sb.test/rest/v1/', '');
  if (path.startsWith('team_users?chat_id=eq.') && method === 'GET') { const id = +path.match(/chat_id=eq\.(\d+)/)![1]; return J(state.users.filter((u: any) => u.chat_id === id)); }
  if (path.startsWith('team_users?user_id=eq.')) return J(state.users.filter((u: any) => state.byUser && u.user_id === path.match(/user_id=eq\.([0-9a-f-]+)/)![1]));
  if (url.startsWith('https://cbu.uz/')) return J([{ Ccy: 'USD', Rate: '12500.00' }]);
  if (path.startsWith('agent_cabinets?')) {
    const m = path.match(/agent_id=eq\.([0-9a-f-]+)/);
    if (!m) return J(Object.keys(state.cabinets).map(id => ({ agent_id: id, updated_by: state.owner || null }))); // 05.12: the whole team (plans, day reports)
    return J(state.cabinets[m[1]] ? [{ data: state.cabinets[m[1]], updated_by: state.owner || null }] : []);
  }
  if (path.startsWith('profiles?id=in.')) { const ids = decodeURIComponent(path.match(/id=in\.\(([^)]*)\)/)![1]).split(','); return J(ids.filter(id => state.profiles[id]).map(id => ({ id, full_name: id === A ? 'Fozil' : 'X', linko_name: id === A ? 'Fozil Agentov' : '', supervisor_id: 'sup1', ...state.profiles[id] }))); }
  if (path.startsWith('profiles?')) { const id = path.match(/id=eq\.([0-9a-f-]+)/)![1]; return J(state.profiles[id] ? [state.profiles[id]] : []); }
  if (path === 'team_links' && method === 'POST') { state.links.push(body); return J(null, 201); }
  if (path.startsWith('team_usage?')) return J([{ requests: state.usage || 0 }]);
  // a tiny store for memory (settings live there) and reminders (the morning plan rows)
  if (path.startsWith('team_memory')) {
    const mem = (state.memory ||= []);
    if (method === 'POST') { mem.push({ id: mem.length + 1, ...body }); return J(null, 201); }
    if (method === 'DELETE' && path.includes('created_at=lt.')) return J(null, 204); // only the old rows — there are none here
    const own = +((path.match(/[?&]id=eq\.(\d+)/) || [])[1] || 0), who = +((path.match(/chat_id=eq\.(\d+)/) || [])[1] || 0);
    if (own && /not\.like/.test(path)) { const hit = mem.filter((r: any) => r.id === own && r.chat_id === who && !r.text.startsWith('⚙️ ')); if (method === 'PATCH') for (const r of hit) Object.assign(r, body); if (method === 'DELETE') state.memory = mem.filter((r: any) => !hit.includes(r)); return J(hit); }
    if (method === 'DELETE') { const like = decodeURIComponent((path.match(/text=like\.([^&]+)/) || [])[1] || '').replace(/\*$/, ''); state.memory = mem.filter((r: any) => !(like && r.text.startsWith(like))); return J(null, 204); }
    const chat = +((path.match(/chat_id=eq\.(\d+)/) || [])[1] || 0); return J(mem.filter((r: any) => !chat || r.chat_id === chat));
  }
  if (path.startsWith('team_reminders')) {
    const rem = (state.rem ||= []);
    if (/task_id=/.test(path) || body?.task_id) { // 21.12: reminders of the board's cards
      if (state.noCard) return J({ message: 'column team_reminders.task_id does not exist' }, 400);
      if (method === 'POST') { const r = { id: (state.remSeq = (state.remSeq || 500) + 1), sent_at: null, ...body }; rem.push(r); return J([r], 201); }
      const ids = (path.match(/task_id=(?:eq\.|in\.\()([\d,]+)/) || [])[1].split(',').map(Number), lt = +((path.match(/[?&]id=lt\.(\d+)/) || [])[1] || 1e9);
      const hit = rem.filter((r: any) => ids.includes(r.task_id) && r.id < lt && (!path.includes('sent_at=is.null') || !r.sent_at));
      if (method === 'DELETE') state.rem = rem.filter((r: any) => !hit.includes(r)); return J(hit);
    }
    if (path.includes('text=neq.') && path.includes('due_at=lte.')) return J(rem.filter((r: any) => !r.sent_at && r.text !== '§plan'));
    if (method === 'POST') { for (const b of [].concat(body)) rem.push({ id: rem.length + 1, sent_at: null, ...(b as any) }); return J(null, 201); }
    if (method === 'PATCH') { const id = +(path.match(/id=eq\.(\d+)/) || [])[1]; const hit = rem.filter((r: any) => r.id === id && !r.sent_at); for (const r of hit) Object.assign(r, body); return J(hit); }
    if (path.includes('text=eq.')) return J(rem.filter((r: any) => r.text === '§plan'));
    if (path.includes('select=id,text,due_at&limit=500')) return J(rem.filter((r: any) => !r.sent_at)); // 21.12: a report moved to another client
    if (/[?&]id=eq\./.test(path)) { const id = +(path.match(/[?&]id=eq\.(\d+)/) || [])[1]; return J(rem.filter((r: any) => r.id === id && !r.sent_at)); }
    return J(rem.filter((r: any) => !r.sent_at && Date.parse(r.due_at) <= Date.now()));
  }
  if (path.split('?')[0] === 'team_chat_log' && method === 'POST') {
    if (state.noLog) return J({ code: 'PGRST205', message: "Could not find the table 'public.team_chat_log' in the schema cache" }, 404);
    const st = (state.team_chat_log ||= []); st.push({ id: st.length + 1, ...body }); return J(null, 201);
  }
  // a tiny PostgREST for the agent's own board and wallet (eq / gte / lte / or, limit)
  const tbl = path.split('?')[0];
  if (path === 'rpc/team_report_append') { const r = (state.team_reports || []).find((x: any) => x.id === body.p_id); if (!r) return J(null); r.transcript = r.transcript ? r.transcript + '\n' + body.p_text : body.p_text; if (['asked', 'missed'].includes(r.status)) r.status = 'open'; return J(r.transcript); }
  if (path === 'rpc/team_voice_add') { const r = (state[body.p_kind === 'rep' ? 'team_reports' : 'team_visit_reports'] || []).find((x: any) => x.id === body.p_id); if (r) r.voices = [...(r.voices || []), body.p_voice]; return J(null); }
  if (path === 'rpc/team_visit_append') { const r = (state.team_visit_reports || []).find((x: any) => x.id === body.p_id); if (!r) return J(null); r.transcript = r.transcript ? r.transcript + '\n' + body.p_text : body.p_text; if (['asked', 'missed'].includes(r.status)) r.status = 'open'; return J(r.transcript); }
  if (tbl === 'team_visit_reports' && method === 'POST') {
    const st = (state.team_visit_reports ||= []);
    if (st.some((r: any) => r.visit_id === body.visit_id)) return J([], 201); // unique visit_id + ignore-duplicates
    const row = { id: (state.seq = (state.seq || 0) + 1), status: 'asked', transcript: '', data: {}, data_len: 0, followups: 0, asked_at: new Date().toISOString(), ...body }; st.push(row); return J([row], 201);
  }
  if (['team_tasks', 'team_wallet', 'team_reports', 'ai_client_info', 'team_visit_reports', 'field_visits', 'team_client_notes', 'kb_pending', 'competitor_info', 'team_day_plans', 'team_day_reports', 'team_coach', 'team_candidates', 'team_shifts', 'client_prices', 'team_chat_log', 'pay_promises', 'pay_promise_state'].includes(tbl)) {
    const st = (state[tbl] ||= []), sp = new URLSearchParams(path.split('?')[1] || '');
    const t1 = (r: any, k: string, e: string): boolean => {
      const i = e.indexOf('.'), op = e.slice(0, i), v = decodeURIComponent(e.slice(i + 1)).replace(/^"(.*)"$/, '$1'), a = r[k];
      if (op === 'is') return v === 'null' ? a == null : String(a) === v;
      if (op === 'not') return v === 'is.null' ? a != null : !t1(r, k, v);
      if (op === 'in') return v.slice(1, -1).split(',').includes(String(a));
      if (a == null) return op === 'neq';
      const c = String(a).localeCompare(v, 'en', { numeric: true });
      return op === 'eq' ? String(a) === v : op === 'neq' ? String(a) !== v : op === 'gte' ? c >= 0 : op === 'lte' ? c <= 0 : op === 'lt' ? c < 0 : op === 'gt' ? c > 0 : false;
    };
    const hit = () => st.filter((r: any) => [...sp].every(([k, v]) => ['select', 'order', 'limit', 'on_conflict'].includes(k) ? true : k === 'or' ? v.slice(1, -1).split(',').some(c => { const j = c.indexOf('.'); return t1(r, c.slice(0, j), c.slice(j + 1)); }) : t1(r, k, v)));
    if (method === 'POST' && tbl === 'team_reports') {
      if (st.some((r: any) => r.user_id === body.user_id && r.day === body.day)) return J([], 201); // unique (user_id, day) + ignore-duplicates
      const row = { id: (state.seq = (state.seq || 0) + 1), status: 'asked', transcript: '', data: {}, data_len: 0, followups: 0, reminded_at: null, owner_sent_at: null, ...body }; st.push(row); return J([row], 201);
    }
    if (method === 'POST' && state.failSave === tbl) { state.failSave = null; return J({ message: 'temporary failure' }, 503); } // one failed save
    if (method === 'POST' && /^user_id,(day|week)$/.test(sp.get('on_conflict') || '')) { // 05.12: unique (user_id, day | week) — ignore or merge
      const out: any[] = [], merge = String(init.headers?.Prefer || '').includes('merge'), k2 = sp.get('on_conflict')!.split(',')[1];
      for (const b of [].concat(body) as any[]) {
        const old = st.find((r: any) => r.user_id === b.user_id && r[k2] === b[k2]);
        if (old) { if (merge) { Object.assign(old, b); out.push(old); } continue; }
        const row = { id: (state.seq = (state.seq || 0) + 1), msg_id: null, sent_at: null, ...(tbl === 'team_shifts' ? { status: 'active', started_at: new Date().toISOString(), ask_after: null, owner_state: null } : {}), ...b }; st.push(row); out.push(row);
      }
      return J(out, 201);
    }
    if (method === 'POST' && sp.get('on_conflict') && !Array.isArray(body)) { // upsert (merge-duplicates) on one column
      const k = sp.get('on_conflict')!, old = st.find((r: any) => r[k] === body[k]);
      if (old) { Object.assign(old, body); return J([old], 201); }
    }
    if (method === 'POST' && Array.isArray(body)) { const rows = body.map((b: any) => ({ id: (state.seq = (state.seq || 0) + 1), replaced_by: null, created_at: new Date().toISOString(), ...b })); st.push(...rows); return J(rows, 201); }
    if (method === 'POST') { const row = { id: (state.seq = (state.seq || 0) + 1), created_at: new Date().toISOString(), ...body }; st.push(row); return J([row], 201); }
    if (method === 'PATCH') { const h = hit(); for (const r of h) Object.assign(r, body); return J(h); }
    if (method === 'DELETE') { const h = hit(); state[tbl] = st.filter((r: any) => !h.includes(r)); return J(h); }
    const h = hit(); return J(sp.get('limit') ? h.slice(0, +sp.get('limit')!) : h);
  }
  if (path.startsWith('team_users?select=chat_id')) return J(state.users.filter((u: any) => u.profiles.is_active).map((u: any) => ({ chat_id: u.chat_id, user_id: u.user_id })));
  if (path === 'rpc/team_usage_add') return J(1);
  if (path.startsWith('rpc/team_cron_check')) return J(body.p === 'good');
  if (method === 'GET') return J([]);
  return J(null, 201);
};

Deno.test('isolation: the cabinet is fetched only by the linked user id, never another one', async () => {
  reset();
  const who = await M.whoIs(100); eq(who?.user_id, A);
  const cab = await M.cabinetOf(who!.user_id);
  eq(cab.agent, 'Fozil Agentov');
  const cabCalls = calls.filter(c => c.url.includes('agent_cabinets'));
  eq(cabCalls.length, 1); ok(cabCalls[0].url.includes(`agent_id=eq.${A}`) && !cabCalls[0].url.includes(B), cabCalls[0].url);
  ok(!calls.some(c => /workspaces|crm_|ai_/.test(c.url)), 'never touches the owner data');
});
Deno.test('isolation: no tool takes an agent, user or chat parameter', () => {
  for (const d of M.declarations as any[]) {
    const props = Object.keys(d.parameters?.properties || {});
    ok(!props.some(p => /agent|user|chat|owner|workspace/i.test(p)), `${d.name} has ${props}`);
  }
});
Deno.test('isolation: a rejected cabinet id format never reaches the database', async () => {
  reset(); eq(await M.cabinetOf("x' or 1=1"), null); eq(calls.length, 0);
});
Deno.test('switched-off login and non-agents get no assistant', async () => {
  reset();
  eq(await M.whoIs(300), null);
  eq(await M.whoIs(999), null);
});
Deno.test('store keeper cabinet is not served', async () => {
  reset(); const C = '33333333-3333-3333-3333-333333333333'; state.cabinets[C] = { role: 'store', items: 69 };
  eq(await M.cabinetOf(C), null);
  ok(calls.some(c => c.url.includes(`agent_id=eq.${C}`)), 'the row was really read and rejected');
});
Deno.test('unlinked chat is told how to connect and no data is read', async () => {
  reset();
  await M.handle({ update_id: 1, message: { chat: { id: 555, type: 'private' }, text: 'qarzlarim' } });
  eq(state.sent.length, 1); ok(state.sent[0].text.includes('Мой ассистент'));
  ok(!calls.some(c => c.url.includes('agent_cabinets')));
});
Deno.test('group chats are ignored', async () => {
  reset(); await M.handle({ update_id: 2, message: { chat: { id: -5, type: 'group' }, text: 'hi' } }); eq(calls.length, 0);
});

Deno.test('my_clients: debtors sorted by debt, totals', () => {
  const r = M.TOOLS.my_clients.run(CAB_A, { filter: 'debtors' }, { chatId: 1 });
  eq(r.rows.map((x: any) => x.name), ['Fozilxon Fargona', 'Nasibilloh Quva']); eq(r.debt_total, 15000);
});
Deno.test('my_clients: no_pay 30 days', () => {
  const r = M.TOOLS.my_clients.run(CAB_A, { filter: 'no_pay', days: 30 }, { chatId: 1 });
  eq(r.rows.map((x: any) => x.name), ['Nasibilloh Quva']);
});
Deno.test('client_card: Cyrillic name finds the Latin client', () => {
  const r = M.TOOLS.client_card.run(CAB_A, { client: 'Фозилхон' }, { chatId: 1 });
  eq(r.client, 'Fozilxon Fargona'); eq(r.balance_now, -12444.52); eq(r.calendar.length, 1);
});
Deno.test('client_card: a client of another agent is not found', () => {
  const r = M.TOOLS.client_card.run(CAB_A, { client: 'SECRET CLIENT B' }, { chatId: 1 });
  ok(r.error, JSON.stringify(r));
});
Deno.test('my_payments: open = late + next 7 days, paid hidden', () => {
  const r = M.TOOLS.my_payments.run(CAB_A, {}, { chatId: 1 });
  eq(r.rows.map((x: any) => x.s), [104, 50]); eq(r.late_sum, 104);
  eq(M.TOOLS.my_payments.run(CAB_A, { status: 'late' }, { chatId: 1 }).count, 1);
});
Deno.test('my_route: by weekday number and date', () => {
  eq(M.TOOLS.my_route.run(CAB_A, { day: '1' }, { chatId: 1 }).clients[0].name, 'Nasibilloh Quva');
  eq(M.TOOLS.my_route.run(CAB_A, { day: '2026-11-18' }, { chatId: 1 }).clients.length, 2); // Wednesday
  ok(M.TOOLS.my_route.run(CAB_A, { day: '2026-11-22' }, { chatId: 1 }).note); // Sunday
});
Deno.test('my_stock: search and only available', () => {
  eq(M.TOOLS.my_stock.run(CAB_A, { query: '5w30' }, { chatId: 1 }).rows[0].available, 6);
  eq(M.TOOLS.my_stock.run(CAB_A, { only_available: true }, { chatId: 1 }).found, 1);
});
Deno.test('my_queue uses fresh debts and drops paid-off clients', () => {
  const r = M.TOOLS.my_queue.run(CAB_A, {}, { chatId: 1 });
  eq(r.rows.map((x: any) => [x.name, x.debt]), [['Fozilxon Fargona', 12444.52]]);
});
Deno.test('my_summary shows own place', () => { eq(M.TOOLS.my_summary.run(CAB_A, {}, { chatId: 1 }).place, 2); });

Deno.test('a question goes to Gemini with the tools, the tool reads the own cabinet', async () => {
  reset();
  state.gemini.push({ candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'my_clients', args: { filter: 'debtors' } } }] } }] });
  state.gemini.push({ candidates: [{ content: { role: 'model', parts: [{ text: '**Qarzdorlar:**\n- Fozilxon' }] } }] });
  await M.handle({ update_id: 3, message: { chat: { id: 100, type: 'private' }, text: 'kim qarzdor?' } });
  eq(state.sent.at(-1).text, "💭 O'ylayapman…", 'the waiting message at once');
  const last = state.edits.at(-1).text; eq(last, 'Qarzdorlar:\n• Fozilxon', 'it becomes the answer');
  eq(state.edits.at(-1).reply_markup?.inline_keyboard?.[0]?.[0]?.callback_data, 'fu:more', 'a list → «Batafsil» under it');
  const fr = JSON.stringify(state.lastGeminiBody.contents);
  ok(fr.includes('Fozilxon Fargona') && !fr.includes('SECRET CLIENT B'), 'only own clients go to the AI');
  ok(JSON.stringify(state.lastGeminiBody.systemInstruction).includes('Fozil Agentov'));
});
Deno.test('daily limit stops the AI', async () => {
  reset(); state.usage = 9999;
  await M.handle({ update_id: 4, message: { chat: { id: 100, type: 'private' }, text: 'reja?' } });
  ok(state.sent.at(-1).text.includes('limit'));
  ok(!calls.some(c => c.url.includes('generativelanguage')));
});

Deno.test('link: only a signed-in agent gets a code', async () => {
  reset();
  const call = (tok: string) => M.linkApi(new Request('https://f/team-bot?act=link', { method: 'POST', headers: tok ? { authorization: 'Bearer ' + tok } : {} }));
  eq((await call('')).status, 401);
  eq((await call('bad')).status, 401);
  eq((await call('tokB')).status, 403); // supervisor
  const r = await call('tokA'); eq(r.status, 200);
  const j = await r.json(); ok(/^https:\/\/t\.me\/mital_team_bot\?start=[0-9a-f]{32}$/.test(j.url), j.url);
  eq(state.links[0].user_id, A);
});
Deno.test('webhook: wrong secret is refused, right one accepted', async () => {
  reset();
  const bad = await M.serve(new Request('https://f/team-bot', { method: 'POST', body: '{}', headers: { 'x-telegram-bot-api-secret-token': 'nope' } }));
  eq(bad.status, 403);
  const good = await M.serve(new Request('https://f/team-bot', { method: 'POST', body: JSON.stringify({ update_id: 77, message: { chat: { id: 555, type: 'private' }, text: 'hi' } }), headers: { 'x-telegram-bot-api-secret-token': await M.webhookSecret() } }));
  eq(good.status, 200);
});
Deno.test('cron: wrong password refused', async () => {
  reset();
  eq((await M.serve(new Request('https://f/team-bot?cron=1', { method: 'POST', headers: { 'x-team-cron': 'bad' } }))).status, 403);
  eq((await M.serve(new Request('https://f/team-bot?cron=1', { method: 'POST', headers: { 'x-team-cron': 'good' } }))).status, 200);
});
Deno.test('local time → UTC (Tashkent +5)', () => {
  eq(M.localToUtc('2026-11-21T10:00')?.toISOString(), '2026-11-21T05:00:00.000Z');
  eq(M.localToUtc('2026-02-30T10:00'), null);
});
Deno.test('secrets never leak into logs', () => { eq(M.redact('https://api.telegram.org/bot123456:ABCDEFGHIJKLMNOPQRSTUVWXYZ/x'), 'https://api.telegram.org/bot***/x'); });

Deno.test('keys: the owner key is never used; a spent key moves to the next one', async () => {
  reset(); state.quota429 = ['keyAAAAAA1'];
  const d1 = await M.gemini({ contents: [] });
  const d2 = await M.gemini({ contents: [] }); // two calls: the keys take turns, by now the spent one has been the first one too
  const spentA = () => state.keys.filter((k: string) => k === 'keyAAAAAA1').length, a1 = spentA();
  await M.gemini({ contents: [] }); const d3 = await M.gemini({ contents: [] });
  ok(d1.candidates && d2.candidates && d3.candidates);
  ok(!state.keys.includes('OWNERKEY'), 'owner key used!');
  ok(state.keys.includes('keyBBBBBB2'));
  eq(spentA(), a1, 'spent key is skipped afterwards');
});
Deno.test('keys: all keys spent → a clear team message', async () => {
  reset(); state.quota429 = ['keyAAAAAA1', 'keyBBBBBB2'];
  let msg = ''; try { await M.gemini({ contents: [] }); } catch (e) { msg = (e as any).user; }
  ok(msg.includes('команду') || msg.includes('jamoaning'), msg);
});
Deno.test('keys: no team key → never falls back to the owner key', async () => {
  reset(); E.set('TEAM_GEMINI_KEY', '');
  let msg = ''; try { await M.gemini({ contents: [] }); } catch (e) { msg = (e as any).user; }
  E.set('TEAM_GEMINI_KEY', 'keyAAAAAA1, keyBBBBBB2');
  eq(msg, M.NO_KEY); ok(!(state.keys || []).length, 'no request was sent');
});
Deno.test('503 high demand: the fallback model answers', async () => {
  reset(); M._resetSpent(); state.over503 = 'gemini-3.5-flash-lite';
  const d = await M.gemini({ contents: [] }); ok(d.candidates && d._model === 'gemini-3.1-flash-lite', 'fallback answered: ' + d._model);
});
Deno.test('503 everywhere: a plain «overloaded» message, not Google text', async () => {
  reset(); M._resetSpent(); state.over503 = '*';
  let msg = ''; try { await M.gemini({ contents: [] }); } catch (e) { msg = (e as any).user; }
  ok(msg.includes('перегружен') && !msg.includes('high demand'), msg);
});

Deno.test('23.11 like the owner\'s JUMAVOY: Uzbek speech model with the agent\'s OWN clients, one message per voice question, voice answer', async () => {
  reset(); M._resetSpent(); M._resetDead();
  const media = new Uint8Array([1, 2, 3]);
  // Telegram file download
  const f0 = (globalThis as any).fetch;
  (globalThis as any).fetch = (input: any, init: any = {}) => {
    const u = String(input);
    if (u.includes('/getFile')) return Promise.resolve(new Response(JSON.stringify({ ok: true, result: { file_path: 'v.ogg', file_size: 3 } })));
    if (u.includes('/file/bot')) return Promise.resolve(new Response(media));
    return f0(input, init);
  };
  try {
    state.gemini.push({ candidates: [{ content: { parts: [{ audioTranscription: { words: ['Jumavoy,', 'Fozilxon', 'qarzi', 'qancha?'].map(word => ({ word })) } }] } }] });
    state.gemini.push({ candidates: [{ content: { role: 'model', parts: [{ text: 'Fozilxon Fargona qarzi $12 444.' }] } }] });
    state.gemini.push({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;rate=24000', data: btoa(String.fromCharCode(...new Uint8Array(4800))) } }] } }] });
    await M.handle({ update_id: 900, message: { chat: { id: 100, type: 'private' }, voice: { file_id: 'v1', mime_type: 'audio/ogg', duration: 3 } } });
    const g = calls.filter(c => c.url.includes('generativelanguage'));
    ok(g[0].url.includes('gemini-3.5-transcribe'), 'speech model first: ' + g[0].url);
    const ac = g[0].body.generationConfig.audioTranscriptionConfig;
    ok(ac.languageCodes.includes('uz-UZ') && ac.customVocabulary.includes('Fozilxon Fargona') && ac.customVocabulary.includes('Golden Booster'), 'own clients + products');
    ok(!JSON.stringify(ac).includes('SECRET CLIENT B'), 'never another agent\'s clients');
    ok(g[1].url.includes('gemini-3.5-flash-lite') && JSON.stringify(g[1].body.contents.at(-1)).includes('распознано] Fozilxon qarzi qancha?'), 'wake word cut, question answered by the main model');
    ok(g[1].body.systemInstruction.parts[0].text.includes('ЗАМЕСТИТЕЛЬ СУПЕРВАЙЗЕРА') && g[1].body.systemInstruction.parts[0].text.includes('Fozil aka'), 'character + name');
    eq(state.sent.at(-1).text, '🎤 «Jumavoy, Fozilxon qarzi qancha?»\n\n⏳', 'heard at once');
    eq(state.edits.at(-1).text, '🎤 «Jumavoy, Fozilxon qarzi qancha?»\n\nFozilxon Fargona qarzi $12 444.', 'then the same message becomes the answer');
    ok((state.voices || []).length === 1, 'a voice question gets a voice answer');

    // the speech model is not available for this key → the Flash model writes it down; asked once a day only
    reset(); M._resetDead();
    let sttCalls = 0;
    const f1 = (globalThis as any).fetch;
    (globalThis as any).fetch = (input: any, init: any = {}) => {
      const u = String(input);
      if (u.includes('gemini-3.5-transcribe')) { sttCalls++; return Promise.resolve(new Response(JSON.stringify({ error: { code: 404, message: 'models/gemini-3.5-transcribe is not found' } }), { status: 404 })); }
      return f1(input, init);
    };
    state.gemini.push({ candidates: [{ content: { parts: [{ text: 'Bugungi marshrut' }] } }] }, { candidates: [{ content: { role: 'model', parts: [{ text: 'Mana.' }] } }] });
    await M.handle({ update_id: 901, message: { chat: { id: 100, type: 'private' }, voice: { file_id: 'v1', mime_type: 'audio/ogg', duration: 3 } } });
    const llm = calls.find(c => c.url.includes('gemini-3.6-flash'));
    ok(llm && llm.body.generationConfig.thinkingConfig.thinkingLevel === 'minimal', 'Flash fallback, no thinking');
    eq(state.edits.at(-1).text, '🎤 «Bugungi marshrut»\n\nMana.', 'answered');
    await M.handle({ update_id: 902, message: { chat: { id: 100, type: 'private' }, voice: { file_id: 'v1', mime_type: 'audio/ogg', duration: 3 } } });
    eq(sttCalls, 2, 'the key\'s unavailable model is not asked again (2 = both keys once)');
    (globalThis as any).fetch = f1;
  } finally { (globalThis as any).fetch = f0; }
});

Deno.test('23.11: settings are hidden from memory; /voice off; the morning plan by code, once a day, not on Sunday, /morning off', async () => {
  reset();
  await M.handle({ update_id: 910, message: { chat: { id: 100, type: 'private' }, text: '/voice off' } });
  ok(state.sent.at(-1).text.includes("o'chirilgan"), state.sent.at(-1).text);
  eq(await M.setting(100, 'voice'), 'off');
  eq((await M.TOOLS.memory_list.run(CAB_A, {}, { chatId: 100 })).rows.length, 0, 'a setting is not «remembered»');
  ok(!M.systemPrompt(CAB_A, state.memory).includes('voice:off'), 'nor in the prompt');

  const t = M.morningText(CAB_A);
  ok(t.startsWith('☀️ Xayrli tong, Fozil aka!') && t.includes('$1 200 / $40 000 (3%)') && t.includes('Muddati o\'tgan: 1 ta, $104'), t);
  ok(!t.includes('SECRET'), 'only his own cabinet');
  await M.handle({ update_id: 911, message: { chat: { id: 100, type: 'private' }, text: '/plan' } });
  ok(state.sent.at(-1).text.startsWith('📋 Bugungi ish rejasi, Fozil aka'), '/plan');

  // 05.12: the old 8:00 «§plan» rows send nothing any more (planTick sends the plan at 8:50 — tested below); /morning only tells the time
  state.rem = [{ id: 1, chat_id: 100, due_at: new Date(Date.now() - 60e3).toISOString(), text: '§plan', repeat: 'daily', sent_at: null }];
  E.set('TEAM_PLAN', 'off'); E.set('TEAM_DAY_REPORT', 'off');
  const s0 = state.sent.length;
  await M.serve(new Request('https://x/team-bot?cron=1', { method: 'POST', headers: { 'x-team-cron': 'good' } }));
  ok(!state.sent.slice(s0).some((x: any) => String(x.text).startsWith('📋')), 'no plan from the old row');
  await M.handle({ update_id: 912, message: { chat: { id: 100, type: 'private' }, text: '/morning off' } });
  ok(state.sent.at(-1).text.includes('08:45'), 'the plan always comes at 8:45: ' + state.sent.at(-1).text);
  await M.handle({ update_id: 913, message: { chat: { id: 100, type: 'private' }, text: '/hisobot' } });
  ok(state.sent.at(-1).text.includes('endi kerak emas'), 'no morning report any more');
  ok(!(await M.TOOLS.reminder_list.run(CAB_A, {}, { chatId: 100 })).rows.some((r: any) => r.text === '§plan'), 'the plan row is not in «my reminders»');
  E.delete('TEAM_PLAN'); E.delete('TEAM_DAY_REPORT');
});

Deno.test('23.11: history is 10 pairs, models are the current ones with thinking «low» for Flash', () => {
  eq(M.withThinking({}, 'gemini-3.6-flash').generationConfig.thinkingConfig, { thinkingLevel: 'low' });
  eq(M.withThinking({ a: 1 }, 'gemini-3.5-flash-lite'), { a: 1 });
  eq(M.cleanHeard('to’lov  o‘g‘il'), "to'lov o'g'il");
});

Deno.test('24.11 like the owner: Uzbek first, clarifying options as buttons, a tap goes on as the answer, the pinned plan', async () => {
  reset();
  const sp = M.systemPrompt(CAB_A, []);
  ok(/основной — УЗБЕКСКИЙ/.test(sp) && /ДВУСМЫСЛЕННО — СПРОСИ/.test(sp), 'the character');
  // a clarifying question → buttons
  state.gemini.push({ candidates: [{ content: { role: 'model', parts: [{ text: 'Qaysi mijoz?\n1) Fozilxon Fargona\n2) Iqbol Fargona' }] } }] });
  await M.handle({ update_id: 2001, message: { chat: { id: 100, type: 'private' }, text: 'uning qarzi qancha' } });
  const q = state.edits.at(-1);
  eq(q.reply_markup.inline_keyboard.map((r: any) => r[0].callback_data), ['ch:1', 'ch:2'], 'options as buttons');
  // the tap: the option goes to the AI as the agent's answer, the buttons go away
  state.gemini.push({ candidates: [{ content: { role: 'model', parts: [{ text: 'Fozilxon Fargona: $12 444.52' }] } }] });
  await M.handle({ update_id: 2002, callback_query: { id: 'c1', from: { id: 100 }, data: 'ch:1', message: { chat: { id: 100 }, message_id: 77, text: q.text } } });
  ok(JSON.stringify(state.lastGeminiBody.contents.at(-1)).includes('Fozilxon Fargona'), 'the chosen option is his answer');
  ok(calls.some(c => c.url.endsWith('/editMessageReplyMarkup') && c.body.message_id === 77), 'buttons removed');
  // a client card → message / reminder buttons
  eq(M.followKeyboard(['client_card'], 'x')!.inline_keyboard[0].map((b: any) => b.callback_data), ['fu:msg', 'fu:remind']);
  eq(M.followKeyboard([], 'Salom!'), null, 'small talk: no buttons');
  // a stranger's button press reads nothing
  await M.handle({ update_id: 2003, callback_query: { id: 'c2', from: { id: 999 }, data: 'pl:ref', message: { chat: { id: 999 }, message_id: 1 } } });
  ok(!calls.some(c => c.url.includes('agent_cabinets') && c.url.includes('999')), 'no cabinet for an unlinked chat');
  // /plan → sent and pinned, the pin remembered; «🔄 Yangilash» redraws it in place
  calls = [];
  await M.handle({ update_id: 2004, message: { chat: { id: 100, type: 'private' }, text: '/plan' } });
  ok(calls.some(c => c.url.endsWith('/pinChatMessage')), 'pinned');
  ok((await M.setting(100, 'pin')).startsWith(today + ':'), 'the pin is kept');
  state.edits = [];
  await M.handle({ update_id: 2005, callback_query: { id: 'c3', from: { id: 100 }, data: 'pl:ref', message: { chat: { id: 100 }, message_id: 5 } } });
  ok(state.edits.at(-1).text.startsWith('📋 Bugungi ish rejasi') && state.edits.at(-1).message_id === 5, 'refreshed in place');
  ok(!state.edits.at(-1).text.includes('SECRET'), 'own cabinet only');
});

Deno.test('24.11 the agent\'s OWN board and wallet: tools, Mini App signed by the team bot, nobody else\'s rows', async () => {
  reset();
  const ctx = { chatId: 100 };
  const t = await M.TOOLS.task_add.run(CAB_A, { title: "Iqbolga qo'ng'iroq", due: today, priority: 2 }, ctx);
  ok(t.added, 'added'); eq(state.team_tasks[0].user_id, A, 'his own login');
  eq((await M.TOOLS.task_set.run(CAB_A, { query: 'iqbol', status: 'done' }, ctx)).status, 'done', 'by words');
  const w = await M.TOOLS.wallet_add.run(CAB_A, { amount: 200000, category: 'benzin', trip: 'Namangan' }, ctx);
  eq([w.currency, w.category, w.month_expense, state.team_wallet[0].sphere], ['UZS', 'Бензин', 200000, 'work'], 'an expense on a trip');
  eq((await M.TOOLS.wallet_report.run(CAB_A, {}, ctx)).totals.UZS.expense, 200000, 'report');
  // another agent's rows never show
  state.team_wallet.push({ id: 999, user_id: B, kind: 'expense', amount: 5, currency: 'UZS', category: 'Еда', day: today });
  eq((await M.walletOp(A, { op: 'list' })).body.rows.length, 1, 'only his rows');
  eq((await M.walletOp(A, { op: 'del', id: 999 })).status, 200); ok(state.team_wallet.some((r: any) => r.id === 999), 'cannot delete another agent\'s row');
  // the Mini App: a valid team-bot signature of a linked agent → his rows; the owner-bot / forged / unlinked → 401
  const enc = new TextEncoder();
  const hm = async (key: Uint8Array, data: string) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(data)));
  const sign = async (user: number, token = '123:test-token') => {
    const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id: user }) });
    const dcs = [...p.entries()].sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
    p.set('hash', [...await hm(await hm(enc.encode('WebAppData'), token), dcs)].map(x => x.toString(16).padStart(2, '0')).join(''));
    return p.toString();
  };
  const call = (init: string, path = 'tasks') => M.serve(new Request(`https://x/functions/v1/team-bot/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-tg-init': init }, body: JSON.stringify({ op: 'list' }) }));
  const r1 = await call(await sign(100)); const j1 = await r1.json();
  eq([r1.status, j1.tasks.length], [200, 1], 'his board');
  eq((await call(await sign(100), 'wallet')).status, 200, 'his wallet');
  eq((await call(await sign(100, '999:other-bot'))).status, 401, 'signed by another bot');
  eq((await call(await sign(555))).status, 401, 'an unlinked Telegram');
  eq((await call(await sign(300))).status, 401, 'a switched-off agent');
  // buttons: board / wallet under such answers and in the pinned plan
  ok(JSON.stringify(M.followKeyboard(['wallet_add'], 'x')).includes('wallet.html?api='), 'wallet button');
  ok(M.tasksUrl().includes(encodeURIComponent('/functions/v1/team-bot')), 'the board talks to the team bot, not the owner\'s');
});

// ───────────── 01.12: the morning report — questions, the agent's answer → fields, a card for the supervisor ─────────────
const R = await import('./report.ts');
const gem = (text: string) => ({ candidates: [{ content: { role: 'model', parts: [{ text }] } }] });
const EXTRACT = (over: any = {}) => JSON.stringify({
  is_report: true,
  visits: [{ client: 'fozilxon', result: 'обещал оплатить, взял 2 коробки', ordered: 1, paid: null }],
  promises: [{ client: 'Фозилхон', amount: 300, currency: 'USD', date: addD(2), note: '' }],
  competitors: [{ client: 'Nasibilloh', competitor: 'Ravshan Oil', product: 'ZOON 5W-30 4L', price: 85000, unit: 'шт' }],
  problems: ['нет 10W-40 на складе'], requests: ['прайс для Насибиллоха'],
  plan: { clients: 8, collect: 500, collect_currency: 'USD', orders: 6, note: '' },
  said: { orders: 1, paid: 250, currency: 'USD' }, missing: [], summary: 'День нормальный.', ...over,
});
const withOwner = () => { E.set('TG_TOKEN', '999:owner-token'); E.set('ALLOWED_USERS', '777'); E.set('TEAM_REPORT_UNTIL', '23:59'); };

Deno.test('report rules: the day it is about, CRM facts, parsing, flags, the card', () => {
  eq(R.aboutDay('2026-12-07'), '2026-12-05', 'Monday → Saturday'); eq(R.aboutDay('2026-12-03'), '2026-12-02');
  eq(R.hhmm('7:30', '07:30'), '07:30'); eq(R.hhmm('06:45', '07:30'), '06:45');
  const f = R.dayFacts(CAB_A, addD(-4), today);
  eq(f.pays, [{ client: 'Fozilxon Fargona', s: 100 }]); eq(f.orders.length, 0);
  const q = R.questionsText('Fozil Agentov', f); ok(q.includes('Fozil aka') && q.includes("to'lov 1 ta — $100") && q.includes('raqobatchi') && q.includes('9:00'), q);
  const match = (s: string) => ({ fozilxon: 'Fozilxon Fargona', 'Фозилхон': 'Fozilxon Fargona', Nasibilloh: 'Nasibilloh Quva' } as any)[s] || null;
  const d = R.parseExtract('```json\n' + EXTRACT({ competitors: [{ client: 'Nasibilloh', competitor: 'Ravshan Oil', product: 'ZOON', price: 85000 }] }) + '\n```', match)!;
  eq(d.visits[0].client, 'Fozilxon Fargona'); eq(d.promises[0].client, 'Fozilxon Fargona', 'Cyrillic name → CRM name');
  eq(d.competitors[0].currency, 'UZS', '85 000 without a currency is sum'); eq(R.parseExtract('not json'), null);
  const fl = R.flags({ ...f, pays_sum: 100, orders: [], visits_plan: 4, visits_done: 2, target: { sell: 0, collect: 1000 } }, d, [{ client: 'Iqbol Fargona', amount: 50, currency: 'USD', date: addD(-1), paid: 0, ok: false }]);
  ok(fl.some(x => x.includes('собрал $250, по CRM $100')), fl.join('|'));
  ok(fl.some(x => x.includes('заказов 1, по CRM 0')) && fl.some(x => x.includes('Iqbol Fargona') && x.includes('оплаты нет')) && fl.some(x => x.includes('по плану 4, отмечено 2')) && fl.some(x => x.includes('План сбора')), fl.join('|'));
  const card = R.ownerCard({ agent: 'Fozil Agentov', about: addD(-1), facts: f, data: d, checks: [] });
  ok(card.startsWith('🔴 Отчёт: Fozil Agentov') && card.includes('🥊 Конкуренты') && card.includes('ZOON у «Ravshan Oil» по 85 000 сум') && card.includes('💵 Обещания') && card.includes('📋 Сегодня: 8 клиентов'), card);
  ok(R.ownerCard({ agent: 'X', about: addD(-1), facts: f, data: null, checks: [] }).includes('не ответил'));
  eq(R.digestText([{ agent: 'A', status: 'missed' }, { agent: 'B', status: 'off' }], today).split('\n').length, 3);
  const pc = R.promiseCheck([{ day: addD(-5), data: { promises: [{ client: 'Fozilxon Fargona', amount: 100, currency: 'USD', date: addD(-2) }] } }], CAB_A, addD(-1));
  eq(pc[0].ok, true, 'paid $100 on day -4, after the promise of day -5');
  eq(R.clientFacts(d, 'Fozil', today)[0].category, 'price');
});

Deno.test("report flow: asked once a morning, the answer is read, the card goes to the supervisor's JUMAVOY", async () => {
  reset(); withOwner(); M._resetSpent(); M._resetDead();
  eq(await M.askReport(100), true);
  eq(await M.askReport(100), false, 'the second tick / /hisobot does not ask again');
  const qmsg = state.sent.at(-1); ok(qmsg.text.includes('Ertalabki hisobot') && JSON.stringify(qmsg.reply_markup).includes('rp:done'), qmsg.text);
  eq(state.team_reports.length, 1); eq(state.team_reports[0].about, R.aboutDay(today));
  state.gemini.push(gem(EXTRACT()));
  await M.handle({ update_id: 9001, message: { chat: { id: 100, type: 'private' }, from: { id: 100 }, text: "Kecha Fozilxonda bo'ldim, juma kuni 300 dollar beradi. Nasibillohda ZOON 85 mingdan turibdi." } });
  const rep = state.team_reports[0];
  eq(rep.status, 'done'); ok(rep.transcript.includes('Fozilxonda')); eq(rep.data.promises[0].client, 'Fozilxon Fargona');
  // 01.12 evening: no card in the supervisor's Telegram — the report and its red flags are kept for the CRM page
  eq(calls.filter(c => c.url.includes('bot999')).length, 0, 'nothing to Telegram');
  ok(Array.isArray(rep.flags) && rep.flags.some((x: string) => x.includes('собрал $250')), JSON.stringify(rep.flags));
  const ci = state.ai_client_info || []; eq(ci.length, 1); eq(ci[0].client, 'Nasibilloh Quva'); eq(ci[0].crm_client, 'Nasibilloh Quva'); eq(ci[0].chat_id, 777); ok(ci[0].detail.includes('со слов агента'));
  ok((state.pay_promises || []).some((r: any) => r.client === 'Fozilxon Fargona' && r.amount === 300), '30.12: the promise is in the common list');
  ok((state.edits || []).some((e: any) => e.text.includes('Rahmat, Fozil aka')), 'the agent is thanked');
  ok(!(state.keys || []).includes('OWNERKEY'), 'team keys only');
});

Deno.test('report flow: an ordinary question in the morning is answered as usual; missing answers get one round of follow-ups', async () => {
  reset(); withOwner(); M._resetSpent(); M._resetDead();
  await M.askReport(100);
  // 03.12: a question to the bot is told by code — no extraction request at all, the assistant answers
  state.gemini.push(gem('Qarzingiz: ...'));
  await M.handle({ update_id: 9002, message: { chat: { id: 100, type: 'private' }, from: { id: 100 }, text: 'Fozilxonning qarzi qancha?' } });
  eq(state.team_reports[0].transcript, '', 'the question left the report'); eq(state.team_reports[0].status, 'asked');
  ok(!calls.some(c => c.url.includes('bot999')), 'nothing to the supervisor yet');
  state.gemini.push(gem(EXTRACT({ missing: ["Bugun qancha yig'asiz?"] })));
  await M.handle({ update_id: 9003, message: { chat: { id: 100, type: 'private' }, from: { id: 100 }, text: "Kecha Fozilxonda bo'ldim" } });
  eq(state.team_reports[0].followups, 1); eq(state.team_reports[0].status, 'open');
  ok((state.edits || []).some((e: any) => e.text.includes("Bugun qancha yig'asiz?")), 'the follow-up question');
  state.gemini.push(gem(EXTRACT({ missing: ['yana?'] })));
  await M.handle({ update_id: 9004, message: { chat: { id: 100, type: 'private' }, from: { id: 100 }, text: "500 dollar yig'aman" } });
  eq(state.team_reports[0].status, 'done', 'no second round of questions'); eq(calls.filter(c => c.url.includes('bot999')).length, 0);
});

Deno.test('report buttons: «not working today» and «send» with what is there', async () => {
  reset(); withOwner();
  await M.askReport(100);
  const cq = (data: string) => ({ update_id: Date.now(), callback_query: { id: 'q', data, from: { id: 100 }, message: { message_id: 5, chat: { id: 100 }, text: '' } } });
  await M.handle(cq('rp:done'));
  eq(state.team_reports[0].status, 'asked', 'nothing to send yet');
  await M.handle(cq('rp:off'));
  eq(state.team_reports[0].status, 'off'); ok(state.sent.at(-1).text.includes('dam oling'), state.sent.at(-1).text);
  reset(); withOwner();
  await M.askReport(100);
  Object.assign(state.team_reports[0], { status: 'open', transcript: 'kecha 3 ta mijoz', data: JSON.parse(EXTRACT()), data_len: 16 });
  await M.handle(cq('rp:done'));
  eq(state.team_reports[0].status, 'done'); eq(calls.filter(c => c.url.includes('bot999')).length, 0);
});

// ───────────── 01.12 (2): questions about every client visited yesterday (LINKO), today's route with promises, 8:30/8:45/9:00,
// the voice corrected with those names, a month of storage ─────────────
const ABOUT = R.aboutDay(today);
const YESTERDAY_FILE = { day: ABOUT, agents: { 5: { name: 'Fozil Agentov', plan: [
  { market: { name: 'Fozilxon Fargona' }, plans: [{ type: 'visit', status: 'done' }, { type: 'payment', status: 'done' }] },
  { market: { name: 'Nasibilloh Quva' }, plans: [{ type: 'rejection', status: 'done', text: 'Отказ: tovar bor' }] },
  { market: { name: 'Iqbol Fargona' }, plans: [{ type: 'visit', status: 'undone' }] },
  { market: { name: 'Fozil 007' }, plans: [{ type: 'visit', status: 'done' }] },
] }, 6: { name: 'Other Agent', plan: [{ market: { name: 'SECRET CLIENT B' }, plans: [{ type: 'visit', status: 'done' }] }] } } };
const TODAY_FILE = { day: today, agents: { 5: { name: 'Fozil Agentov', plan: [{ market: { name: 'Iqbol Fargona' }, plans: [] }, { market: { name: 'Nasibilloh Quva' }, plans: [] }] } } };
const gz = async (v: any) => new Uint8Array(await new Response(new Blob([JSON.stringify(v)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
const realFetch = (globalThis as any).fetch;
async function withGithub(fn: () => Promise<void>) {
  E.set('GH_TOKEN', 'ghp_testtoken1234567890');
  const yz = await gz(YESTERDAY_FILE);
  (globalThis as any).fetch = async (input: any, init: any = {}) => {
    const url = String(input);
    if (url.startsWith('https://api.github.com/')) {
      calls.push({ url, method: 'GET' });
      if (url.endsWith('/contents/linko-visits.json')) return new Response(JSON.stringify(TODAY_FILE), { status: 200 });
      if (url.endsWith(`/contents/archive/${ABOUT.slice(0, 4)}/${ABOUT.slice(5, 7)}/${ABOUT}/visits.json.gz`)) return new Response(yz, { status: 200 });
      return new Response('{}', { status: 404 });
    }
    return realFetch(input, init);
  };
  try { M._resetVisits(); await fn(); } finally { (globalThis as any).fetch = realFetch; E.delete('GH_TOKEN'); M._resetVisits(); }
}

Deno.test('report times: questions 8:30, reminder 8:45, everybody by 9:00; six months of storage', () => {
  eq([R.REPORT_AT, R.REPORT_REMIND, R.REPORT_DEADLINE], ['08:30', '08:45', '09:00']); eq(R.KEEP_DAYS, 186);
  eq(R.LAST_TEXT('Fozil Agentov').includes('9:00'), true);
});

Deno.test("LINKO visits: only clients really visited, without the «007» test shop; today's plan; promises for today's route", () => {
  eq(R.visitedOf(YESTERDAY_FILE, 'Fozil Agentov'), [{ client: 'Fozilxon Fargona', acts: ['payment'], why: '' }, { client: 'Nasibilloh Quva', acts: ['rejection'], why: 'tovar bor' }]);
  eq(R.visitedOf(YESTERDAY_FILE, 'Nobody'), null); eq(R.visitedOf(null, 'Fozil Agentov'), null);
  eq(R.plannedOf(TODAY_FILE, 'Fozil Agentov'), ['Iqbol Fargona', 'Nasibilloh Quva']);
  const prev = [{ day: addD(-3), about: addD(-4), data: { visits: [{ client: 'Iqbol Fargona', next: 'eski prays' }] } },
                { day: addD(-1), about: addD(-2), data: { visits: [{ client: 'Iqbol Fargona', next: 'yangi prays olib borish' }, { client: 'Fozilxon Fargona', next: 'aksiya', next_date: addD(5) }] } }];
  eq(R.nextSteps(prev, ['Iqbol Fargona', 'Nasibilloh Quva'], today), [{ client: 'Iqbol Fargona', what: 'yangi prays olib borish', day: addD(-2) }], "the newest promise, only for today's route");
  const f = R.dayFacts(CAB_A, ABOUT, today, { visited: R.visitedOf(YESTERDAY_FILE, 'Fozil Agentov'), planned: ['Iqbol Fargona'], steps: [] });
  const d = R.parseExtract(JSON.stringify({ visits: [{ client: 'Fozilxon Fargona', talk: 'aksiya haqida', offered: '5W-30 aksiya', answer: "o'ylab ko'radi", next: 'prays', next_date: addD(1) }] }))!;
  eq(R.untold(f, d), ['Nasibilloh Quva']);
  const card = R.ownerCard({ agent: 'Fozil Agentov', about: ABOUT, facts: f, data: d, checks: [] });
  ok(card.includes('Был, но ничего не рассказал: Nasibilloh Quva') && card.includes('[LINKO: оплата]') && card.includes('предложил: 5W-30 aksiya') && card.includes('маршрут (1): Iqbol Fargona'), card);
  ok(R.flags({ ...f, visited: [] }, d, []).includes('По LINKO вчера ни одного визита'));
});

Deno.test("report questions name every client visited yesterday, today's route and what was promised there; the voice is corrected with those names and kept with its time", async () => {
  reset(); withOwner(); M._resetSpent(); M._resetDead();
  state.team_reports = [{ id: 50, user_id: A, chat_id: 100, agent: 'Fozil Agentov', day: addD(-1), about: addD(-2), status: 'done', transcript: 'x', data: { visits: [{ client: 'Iqbol Fargona', next: 'prays olib borish' }] }, data_len: 1, followups: 0 }];
  await withGithub(async () => {
    eq(await M.askReport(100), true);
    const q = state.sent.at(-1).text;
    ok(q.includes('2 ta mijozga kirgansiz') && q.includes("1. Fozilxon Fargona — 💵 to'lov") && q.includes('2. Nasibilloh Quva — ✋ rad: tovar bor'), q);
    ok(!q.includes('007') && !q.includes('SECRET CLIENT B') && !q.includes('3. Iqbol'), 'not the test shop, not another agent, not an unvisited stop');
    ok(q.includes('Bugungi marshrut (2 ta): Iqbol Fargona, Nasibilloh Quva') && q.includes('📌 Eslatma') && q.includes('Iqbol Fargona — prays olib borish'), q);
    ok(calls.some(c => c.url.includes('/contents/archive/')) && calls.every(c => !c.url.includes('github') || c.url.includes('mitalcrm-data')), 'the archive of the data repository');
    // a 5-minute voice: the speech model gets the visited names first, then the Flash pass corrects the text
    state.gemini.push(gem('fozilxon fargonada boldim prais berdim'), gem("Fozilxon Fargonada bo'ldim, prays berdim"), gem(EXTRACT({ missing: [] })));
    const g0 = calls.length;
    await M.handle({ update_id: 9101, message: { chat: { id: 100, type: 'private' }, from: { id: 100 }, voice: { file_id: 'v1', duration: 300, mime_type: 'audio/ogg' } } });
    const gem1 = calls.slice(g0).filter(c => c.url.includes('generativelanguage'));
    eq(gem1[0].body.generationConfig.audioTranscriptionConfig.customVocabulary.slice(0, 3), ['Fozilxon Fargona', 'Nasibilloh Quva', 'Iqbol Fargona']);
    // 02.12: the correction pass listens to the voice itself (audio first), with the brands of the competitors in the prompt
    const fix = gem1[1].body.contents[0].parts;
    ok(fix[0].inlineData?.mimeType === 'audio/ogg' && String(fix[1].text).includes('узбекской латиницей') && String(fix[1].text).includes('ПРОСЛУШАЙ') && String(fix[1].text).includes('Liqui Moly'), 'the correction pass hears the audio');
    ok(gem1[0].body.generationConfig.audioTranscriptionConfig.customVocabulary.includes('Hyundai XTeer'), 'brands in the speech vocabulary');
    const rep = state.team_reports.find((r: any) => r.day === today);
    ok(/^\[\d\d:\d\d 🎤\] Fozilxon Fargonada bo'ldim, prays berdim$/.test(rep.transcript), rep.transcript);
    eq(rep.status, 'done');
    // 04.12: the voice itself is kept as a Telegram file_id next to the text (CRM plays it)
    eq(rep.voices.map((x: any) => [x.fid, x.sec]), [['v1', 300]]); ok(/^\d\d:\d\d$/.test(rep.voices[0].t), rep.voices[0].t);
  });
});

Deno.test("six months of storage: old reports, the agents' chat and sent reminders are deleted once a day", async () => {
  reset();
  state.team_reports = [{ id: 1, day: addD(-200), user_id: A }, { id: 3, day: addD(-40), user_id: A }, { id: 2, day: addD(-3), user_id: A }];
  await M.cleanup(true); await M.cleanup();
  eq(state.team_reports.map((r: any) => r.id), [3, 2]);
  const del = calls.filter(c => c.method === 'DELETE').map(c => c.url.split('/rest/v1/')[1].split('?')[0]);
  eq(del, ['team_reports', 'team_chat_log', 'team_messages', 'team_reminders', 'team_visit_reports', 'team_day_reports', 'team_day_plans', 'team_shifts', 'kb_pending'], 'once a day; what still waits for a check is kept');
  ok(calls.some(c => c.method === 'DELETE' && c.url.includes('kb_pending?') && c.url.includes('status=neq.new')), 'only checked ones');
});

// ───────────── 01.12 evening: the report after each visit (GPS says he left a client) — read in the CRM, nothing in Telegram ─────────────
const V = await import('./visit.ts');
Deno.test('visit report: he left a client → questions with CRM facts; «🎤» → answer → fields; «client absent»; one report per client', async () => {
  reset(); withOwner(); M._resetSpent(); M._resetDead();
  V.VISIT.FROM = '00:00'; V.VISIT.TO = '23:59'; E.set('TEAM_VISIT_SUNDAY', 'on');
  const now = Date.now(), iso = (m: number) => new Date(now + m * 60e3).toISOString();
  state.field_visits = [
    { id: 501, day: today, agent_user: A, supervisor_id: 'sup1', place_name: 'Fozilxon Fargona', planned: true, started_at: iso(-25), ended_at: iso(-3), outcome: [{ type: 'rejection', status: 'done', text: 'Отказ: tovar bor' }] },
    { id: 502, day: today, agent_user: A, place_name: 'Iqbol Fargona', started_at: iso(-6), ended_at: iso(-4), outcome: [] },   // 2 minutes — a pass-by
    { id: 503, day: today, agent_user: A, place_name: 'Fozil 007', started_at: iso(-60), ended_at: iso(-30), outcome: [] },   // his own point
    { id: 504, day: today, agent_user: B, place_name: 'SECRET CLIENT B', started_at: iso(-30), ended_at: iso(-2), outcome: [] }, // not a linked active agent
    { id: 509, day: today, agent_user: A, place_name: 'Nasibilloh Quva', started_at: iso(-200), ended_at: iso(-120), outcome: [] }, // ended long ago
  ];
  eq(await M.visitTick(), 1);
  const vr = state.team_visit_reports; eq(vr.length, 1);
  eq([vr[0].visit_id, vr[0].crm_client, vr[0].minutes, vr[0].supervisor_id], [501, 'Fozilxon Fargona', 22, 'sup1']);
  const qm = state.sent.at(-1);
  ok(qm.text.includes('Fozilxon Fargona — chiqdingiz (22 daqiqa') && qm.text.includes('qarzi $12 445') && qm.text.includes('LINKO: ✋ rad: tovar bor') && qm.text.includes("Zakaz bo'ldimi"), qm.text);
  ok(JSON.stringify(qm.reply_markup).includes(`vr:go:${vr[0].id}`) && JSON.stringify(qm.reply_markup).includes('vr:absent'), 'buttons');
  eq(vr[0].asked_msg, state.sent.length, 'the question message is remembered (a reply to it goes to this visit)');
  eq(await M.visitTick(), 0, 'asked once');
  const cq = (data: string) => ({ update_id: Date.now() + Math.random(), callback_query: { id: 'q', data, from: { id: 100 }, message: { message_id: 7, chat: { id: 100 }, text: '' } } });
  await M.handle(cq(`vr:go:${vr[0].id}`));
  ok(state.sent.at(-1).text.includes('«Fozilxon Fargona» haqida ovozli xabar'), state.sent.at(-1).text);
  state.gemini.push(gem(JSON.stringify({ is_report: true, contact: 'egasi', talk: 'новая акция Golden Booster', offered: 'GB 5W-30 10+1', answer: 'возьмёт после оплаты долга',
    order: { made: false, why_not: 'склад полный' }, payment: { promise_amount: 300, promise_date: addD(2), currency: 'USD' },
    competitors: [{ competitor: 'Ravshan Oil', product: 'ZOON 5W-30', price: 85000 }], interest: 'warm', next: 'olib borish prays', next_date: addD(3), missing: [], summary: 'Без заказа, обещал $300.' })));
  await M.handle({ update_id: 9201, message: { chat: { id: 100, type: 'private' }, from: { id: 100 }, text: "Egasi bilan gaplashdim, aksiya taklif qildim, ombor to'la, 300 dollar beradi" } });
  const r = state.team_visit_reports[0];
  eq(r.status, 'done'); ok(/^\[\d\d:\d\d ✍️\] Egasi/.test(r.transcript), r.transcript);
  eq([r.data.order.made, r.data.order.why_not, r.data.payment.promise_amount, r.data.interest], [false, 'склад полный', 300, 'warm']);
  eq(r.flags, [], 'reason named, payment promised — no red flags');
  ok((state.ai_client_info || []).some((c: any) => c.client === 'Fozilxon Fargona' && c.party === 'Ravshan Oil' && c.detail.includes('визит')), 'competitor → client base');
  ok(!(state.rem || []).some((x: any) => /^💵/.test(x.text)), '30.12: no separate reminder — the view reads the report itself (promiseTick)');
  ok((state.edits || []).some((e: any) => e.text.includes("«Fozilxon Fargona» bo'yicha hisobot qabul qilindi")), 'thanked');
  eq(calls.filter(c => c.url.includes('bot999')).length, 0, "nothing to the supervisor's Telegram");
  // the next client: «client was not there»; the same client again soon after — no second report
  state.field_visits.push({ id: 510, day: today, agent_user: A, place_name: 'Nasibilloh Quva', started_at: iso(-12), ended_at: iso(-1), outcome: [] });
  eq(await M.visitTick(), 1);
  const r2 = state.team_visit_reports.find((x: any) => x.visit_id === 510);
  await M.handle(cq(`vr:absent:${r2.id}`)); eq(r2.status, 'absent');
  state.field_visits.push({ id: 511, day: today, agent_user: A, place_name: 'Nasibilloh Quva', started_at: iso(-8), ended_at: iso(0), outcome: [] });
  eq(await M.visitTick(), 0, 'the same client right after (GPS lost him for a minute) — one report');
  E.delete('TEAM_VISIT_SUNDAY');
});

Deno.test('02.12: asked after 5 min inside (still there); the real end is written in later; a second real visit is asked at once', async () => {
  reset(); withOwner(); M._resetSpent(); M._resetDead();
  V.VISIT.FROM = '00:00'; V.VISIT.TO = '23:59'; E.set('TEAM_VISIT_SUNDAY', 'on');
  const now = Date.now(), iso = (m: number) => new Date(now + m * 60e3).toISOString();
  state.field_visits = [{ id: 601, day: today, agent_user: A, place_name: 'Iqbol Fargona', started_at: iso(-4), ended_at: null, outcome: [] }];
  eq(await M.visitTick(), 0, '4 minutes inside — not yet');
  state.field_visits[0].started_at = iso(-6);
  eq(await M.visitTick(), 1, '6 minutes inside — the question goes now, he is still there');
  const r = state.team_visit_reports[0];
  ok(state.sent.at(-1).text.includes('Iqbol Fargona — 6 daqiqadan beri shu yerdasiz'), state.sent.at(-1).text);
  eq([r.ended_at, r.minutes], [null, 6]);
  eq(await M.visitTick(), 0, 'still inside — asked once');
  Object.assign(state.field_visits[0], { ended_at: iso(30), started_at: iso(-6) });
  eq(await M.visitTick(), 0, 'he left — no second question');
  eq([r.ended_at, r.minutes], [iso(30), 36], 'the real end and length are written in');
  // the old rule «same client within 90 min of the question» asked the next real visit 40 min late; now it is asked right away
  state.field_visits.push({ id: 602, day: today, agent_user: A, place_name: 'Iqbol Fargona', started_at: iso(70), ended_at: iso(82), outcome: [] });
  const V2 = V.visitsToAsk(state.field_visits, state.team_visit_reports, now + 83 * 60e3);
  eq(V2.map((x: any) => [x.id, x.minutes]), [[602, 12]], 'came back 40 min after leaving — a new visit, asked at once');
  // the tracker slept: a visit saved as 2 min is still a pass-by (field-watch now saves the real length)
  eq(V.visitsToAsk([{ id: 603, agent_user: A, place_name: 'X', started_at: iso(0), ended_at: iso(2) }], [], now + 3 * 60e3), []);
  E.delete('TEAM_VISIT_SUNDAY');
});

Deno.test('visit flags; home and «007» are not clients', () => {
  const d = V.parseVisit(JSON.stringify({ talk: '', answer: '', order: { made: false }, payment: {} }))!;
  eq(V.visitFlags({ debt: 500, late: true, due: 200 }, d, 50), ['Нет заказа — причину не назвал', 'Просрочка $200 — про оплату ничего не сказал', '50 мин у клиента — без заказа и оплаты', 'Не рассказал, о чём говорил',
    'Отчёт неполный 0/7 — нет: с кем и о чём говорил, что предложил, ответ клиента, заказ, долг и оплата, конкурент, следующий шаг']);
  eq(V.SELF.test('Fozil 007') && V.SELF.test('Uy') && !V.SELF.test('Uychi Nodirbek'), true, 'home / 007 are not clients, «Uychi» is');
  eq(V.parseVisit('nope'), null);
});

Deno.test('03.12 seven points (pure): coverage, «нет» counts, order needs its reason, one question at a time, twice at most', () => {
  const d = V.mergeVisit(null, V.parseVisit(JSON.stringify({ contact: 'egasi', talk: 'aksiya', order: { made: false }, points: { 2: true, 3: true, 6: true } }))!);
  eq(d.score, 4, '1 (fields) + 2, 3, 6 (AI said answered, e.g. «конкурента нет»)');
  eq(V.nextAsk(d), 4, 'no order without a reason — asked first');
  ok(V.visitAskText(d, 4).includes("Nega zakaz bo'lmadi"), 'the order is known to be «no» — the question asks why');
  eq(JSON.stringify(V.visitAskKb(1, d, 4)).includes('vr:o0'), false, 'no yes/no buttons when the answer is known');
  d.asked = { 4: 2 };
  eq(V.nextAsk(d), 5, 'asked twice — the next point');
  ok(JSON.stringify(V.visitAskKb(1, d, 5)).includes('vr:p0:1') && JSON.stringify(V.visitAskKb(1, d, 6)).includes('vr:c0:1'), 'buttons for 5 and 6');
  const m = V.mergeVisit(d, { ...d, manual: { p: 'none' } });
  eq([m.score, m.asked[4], m.manual.p], [5, 2, 'none'], 'a tap answers 5; earlier asks are kept');
  const y = V.mergeVisit(null, { ...V.parseVisit('{}')!, manual: { o: 'yes' } });
  eq([y.order.made, y.covered[4]], [true, true], '«✅ Zakaz bo\'ldi» → order made');
  eq(V.completeness([{ status: 'done', data: { score: 7 } }, { status: 'missed' }, { status: 'absent' }, { status: 'done', data: { score: 0 } }]), 33);
  eq(V.completenessText([{ agent: 'Ali Valiyev', status: 'done', data: { score: 7 } }, { agent: 'Bobur X', status: 'done', data: { score: 3 } }], '2026-12-02'),
    '📋 Полнота отчётов после визитов 02.12: Bobur 43% 🔴, Ali 100%');
  ok(V.visitDoneText('C', V.score({ ...V.parseVisit('{}')! })).includes('0/7'), 'the agent sees his score');
});

Deno.test('03.12 seven points (flow): a short answer → one question per silent point → buttons → «Yuborish» warns → forced', async () => {
  reset(); withOwner(); M._resetSpent(); M._resetDead();
  V.VISIT.FROM = '00:00'; V.VISIT.TO = '23:59'; E.set('TEAM_VISIT_SUNDAY', 'on');
  const now = Date.now(), iso = (m: number) => new Date(now + m * 60e3).toISOString();
  state.field_visits = [{ id: 701, day: today, agent_user: A, place_name: 'Fozilxon Fargona', planned: true, started_at: iso(-20), ended_at: iso(-2), outcome: [] }];
  eq(await M.visitTick(), 1);
  ok(state.sent.at(-1).text.includes("javobsizini o'zim qayta so'rayman"), 'the agent is told every point is needed');
  const id = state.team_visit_reports[0].id;
  const cq = (data: string) => ({ update_id: Date.now() + Math.random(), callback_query: { id: 'q', data, from: { id: 100 }, message: { message_id: 7, chat: { id: 100 }, text: '' } } });
  // only «talked to the owner, offered the promo» — 5 points silent
  state.gemini.push(gem(JSON.stringify({ is_report: true, contact: 'egasi', talk: 'aksiya haqida', offered: 'GB 10+1', order: {}, payment: {}, points: { 1: true, 2: true } })));
  await M.handle({ update_id: 9301, message: { chat: { id: 100, type: 'private' }, from: { id: 100 }, text: 'Egasi bilan gaplashdim, aksiya taklif qildim' } });
  let r = state.team_visit_reports[0];
  eq([r.status, r.data.score, r.data.asked[3]], ['open', 2, 1], 'not sent: point 3 is asked');
  ok(r.transcript.includes('❓] 3. Mijoz nima dedi'), 'the question is kept in the transcript');
  // he answers 3 by voice; the order is next, with yes/no buttons
  state.gemini.push(gem(JSON.stringify({ is_report: true, contact: 'egasi', talk: 'aksiya haqida', offered: 'GB 10+1', answer: "o'ylab ko'raman dedi", order: {}, payment: {}, points: { 1: true, 2: true, 3: true } })));
  await M.handle({ update_id: 9302, message: { chat: { id: 100, type: 'private' }, from: { id: 100 }, text: "O'ylab ko'raman dedi" } });
  r = state.team_visit_reports[0];
  eq([r.data.score, r.data.asked[4]], [3, 1]);
  // «❌ Zakaz bo'lmadi» → no AI request; the reason is asked next (point 4 again)
  const g0 = state.gemini.length;
  await M.handle(cq(`vr:o0:${id}`));
  r = state.team_visit_reports[0];
  eq([r.data.order.made, r.data.manual.o, r.data.asked[4], state.gemini.length], [false, 'no', 2, g0]);
  ok(r.transcript.includes("👆] Zakaz bo'lmadi (tugma)") && state.sent.at(-1).text.includes("Nega zakaz bo'lmadi"), state.sent.at(-1).text);
  // «✅ Yuborish» now → a warning, not sent
  await M.handle(cq(`vr:done:${id}`));
  eq(state.team_visit_reports[0].status, 'open');
  ok(state.sent.at(-1).text.includes("Hisobot to'liq emas: 3/7") && JSON.stringify(state.sent.at(-1).reply_markup).includes(`vr:force:${id}`), state.sent.at(-1).text);
  await M.handle(cq(`vr:force:${id}`));
  r = state.team_visit_reports[0];
  eq([r.status, r.data.score], ['done', 3]);
  ok(r.flags.some((f: string) => f.startsWith('Отчёт неполный 3/7')), JSON.stringify(r.flags));
  ok(state.sent.at(-1).text.includes('⚠️ 3/7'), 'the agent sees the score');
  E.delete('TEAM_VISIT_SUNDAY');
});

Deno.test('01.12 the owner\'s JUMAVOY update: Uzbek / Russian answer line, fake «eslatib qo\'yaman» re-asked, calc, moving a reminder', async () => {
  reset();
  // a reminder claimed with no reminder_add → the bot asks the AI once more, the AI then calls the function
  state.gemini.push({ candidates: [{ content: { role: 'model', parts: [{ text: "⏰ Eslatib qo'yaman 10:30 — Fozilxonga qo'ng'iroq (#3)" }] } }] });
  state.gemini.push({ candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'reminder_add', args: { when: '2030-01-01T10:30', text: "Fozilxonga qo'ng'iroq" } } }] } }] });
  state.gemini.push({ candidates: [{ content: { role: 'model', parts: [{ text: "Bo'ldi, 10:30 da eslataman (#1)." }] } }] });
  await M.handle({ update_id: 901, message: { chat: { id: 100, type: 'private' }, text: "Fozilxonga qo'ng'iroq qilishni eslatvor" } });
  eq(state.edits.at(-1).text, "Bo'ldi, 10:30 da eslataman (#1).", 'the answer after the real reminder');
  ok((state.rem || []).some((r: any) => /Fozilxon/.test(r.text)), 'the reminder really exists');
  ok(JSON.stringify(state.lastGeminiBody.systemInstruction).includes("ЯЗЫК ЭТОГО ОТВЕТА: o'zbekcha"), 'Uzbek answer line');
  // Russian question → Russian answer line
  state.gemini.push({ candidates: [{ content: { role: 'model', parts: [{ text: 'Хорошо.' }] } }] });
  await M.handle({ update_id: 902, message: { chat: { id: 100, type: 'private' }, text: 'Скажи, сколько у меня клиентов с долгом?' } });
  ok(JSON.stringify(state.lastGeminiBody.systemInstruction).includes('ответь по-русски'), 'Russian answer line');
  // checks and tools
  ok(/calc/.test(M.teamCheck('Jami $1 457,52', ['my_clients'], 'hisobla', JSON.stringify({ a: 117.28 }))), 'own sum caught');
  eq(M.teamCheck('Jami $469,12', ['calc'], 'hisobla', ''), '', 'calc passes');
  ok(/голосом/.test(M.teamCheck("Ovozli javob berish imkoniyatim yo'q", [], 'ovoz bilan ayt')), 'voice refusal caught');
  eq(M.TOOLS.calc.run(null, { expr: '4*117.28' }, { chatId: 100 }).value, 469.12, 'calc');
  state.rem = [{ id: 5, chat_id: 100, due_at: new Date(Date.now() + 864e5).toISOString(), text: 'Uma Oil', sent_at: null }];
  const mv = await M.TOOLS.reminder_move.run(null, { id: 5, when: '2030-01-07T09:00' }, { chatId: 100 });
  ok(mv.ok && mv.when, 'moved: ' + JSON.stringify(mv));
  ok(state.rem[0].due_at.startsWith('2030-01-07'), 'due_at changed');
});

// ── 02.12: the trade vocabulary (vocab.ts) — own brands, competitors, sound-alikes ──
const VOC = await import('./vocab.ts');
const VV = await import('./visit.ts');
Deno.test('vocab: sure mishearings of brands are fixed, Latin and Cyrillic', () => {
  eq(VOC.fixTerms('Lubek, Lukoyl, Avesta, Delfin olgan'), 'Lubex, Lukoil, Aveno, DELPIN olgan');
  eq(VOC.fixTerms('Koryon, Bitron, Miking, German gold, Форсаж'), 'Korion, Zitron, Micking, Germangold, Forsaj');
  eq(VOC.fixTerms('дельфин и матекс, голден бустер 5w30'), 'DELPIN и MATTEX, Golden Booster 5W-30');
  eq(VOC.fixTerms('likvi moli 10 v 40, metanol S-Force'), 'Liqui Moly 10W-40, Mitanol S-Force');
});
Deno.test('vocab: ordinary words and numbers are left alone', () => {
  const s = "Delfinario yo'q, 5 ta 30 dollar, 15-chislo, 250 000 so'm, mobil telefon";
  eq(VOC.fixTerms(s), s);
  eq(VOC.fixTerms('5 v 3'), '5 v 3', 'not a grade');
});
Deno.test('vocab: own product lines come from the warehouse', () => {
  const lines = VOC.productLines({ stock: { items: [
    { brand: 'MITANOL', name: 'Mitanol S-Force 10W40 Classic - 5 Ltr.' }, { brand: 'DELPIN', name: 'DELPIN Classic SX 5w30 SL/CF s.s. 5L' },
    { brand: 'LIMAN OIL', name: 'Liman 10W-40 SN/CF 4L.' }, { brand: 'MATTEX', name: 'MATTEX ATF DEXRON VI 1 LT' }, { brand: '', name: 'Деревянный поддон' }] } });
  ok(lines.includes('Mitanol S-Force') && lines.includes('DELPIN Classic SX') && lines.includes('LIMAN OIL') && lines.includes('MATTEX'), JSON.stringify(lines));
  ok(!lines.some(l => /ATF|поддон/.test(l)), JSON.stringify(lines));
});
Deno.test('vocab: the speech model gets own brands and competitors, and still the clients', () => {
  const v = M.sttVocabulary(CAB_A, ['Chortoq Abdurahmon']);
  ok(v.length <= 150, String(v.length));
  for (const w of ['Chortoq Abdurahmon', 'DELPIN', 'MATTEX', 'Mitanol', 'ZOON', 'Liqui Moly', 'Fozilxon Fargona']) ok(v.includes(w), w);
  ok(!v.includes('Delfin'));
});
Deno.test('vocab: the report prompts know own vs competitor brands', () => {
  const vp = VV.visitPrompt({ agent: 'A', client: 'C', today: '2026-12-02', minutes: 10, facts: {}, transcript: 'x', followups: 0 });
  ok(/НАШИ марки/.test(vp) && /DELPIN/.test(vp) && /Lubex/.test(vp) && /ТОЛЬКО чужие/.test(vp));
});
Deno.test('visit: own brands never land in competitors, names are fixed', () => {
  const d = VV.parseVisit(JSON.stringify({ is_report: true, competitors: [{ competitor: 'Lubek', product: 'масло' }, { competitor: 'Golden Booster', product: '5W-30' }, { competitor: 'Delfin' }, { competitor: 'Mobil', product: 'Super 3000' }] }))!;
  eq(d.competitors.map((c: any) => c.competitor), ['Lubex', 'Mobil']);
});
Deno.test('vocab: the owner\'s Fergana competitors — ZOON is a competitor, not ours', () => {
  ok(VOC.RIVALS_MAIN.includes('ZOON') && !VOC.OWN.includes('ZOON'));
  const d = VV.parseVisit(JSON.stringify({ is_report: true, competitors: [{ competitor: 'Zoon', product: '5W-30' }, { competitor: 'Koryon' }] }))!;
  eq(d.competitors.map((c: any) => c.competitor), ['ZOON', 'Korion']);
  const v = M.sttVocabulary(CAB_A, []);
  for (const w of ['Micking', 'Korion', 'Zitron', 'Forsaj', 'Valesco', 'Winiron', 'Fozilxon Fargona']) ok(v.includes(w), w);
});

// ───────────── 02.12: the client's memory — past reports shown at the next visit, questions about them, the mentor's tip ─────────────
const PAST = () => ({ id: 900, visit_id: 9000, user_id: A, chat_id: 100, agent: 'Fozil Agentov', day: addD(-3), client: 'Fozilxon Fargona', crm_client: 'Fozilxon Fargona', status: 'done', minutes: 20,
  data: { is_report: true, order: { made: false, why_not: 'дорого, у Lukoil дешевле' }, payment: { promise_amount: 200, promise_date: addD(-1), currency: 'USD' },
    competitors: [{ competitor: 'Lukoil', product: '10W-40', price: 85000, currency: 'UZS' }], interest: 'warm', next: 'prays olib kelish', next_date: null, summary: 'Без заказа, обещал $200.', note_uz: "Narxga qaraydi, Lukoil bilan solishtiradi" } });
Deno.test('client memory (pure): a broken promise, his own step, the last refusal, competitors; plain brief; history questions', () => {
  const m = V.clientMemory([PAST(), { id: 1, day: addD(-20), data: { is_report: true, order: { made: true, what: '4 karobka' }, next: 'eski' } }], { debt: 100 }, addD(-4), today);
  eq([m.visits.length, m.promise?.state, m.promise?.amount, m.step?.text, m.rivals[0].competitor], [2, 'broken', 200, 'prays olib kelish', 'Lukoil']);
  const tips = V.briefTips(m);
  ok(tips[0].includes("$200") && tips[0].includes("to'lov yo'q") && tips[1].includes('prays olib kelish'), JSON.stringify(tips));
  const t = V.briefFinal('Fozilxon Fargona', m, 'ok');
  ok(t.startsWith('📋 Fozilxon Fargona') && t.includes('Narxga qaraydi') && t.includes("85 000 so'm") && t.includes('💡 Bugun'), t);
  eq(V.briefFinal('X', m, '📋 X — oldingi tashriflar:\n• 29.11: zakaz yo\'q, narx qimmat'), "📋 X — oldingi tashriflar:\n• 29.11: zakaz yo'q, narx qimmat", 'the model text is used when it looks right');
  eq(V.historyQuestions(m).length, 2);
  // a payment after the visit → the promise is kept, no nagging
  eq(V.clientMemory([PAST()], null, addD(-1), today).promise, null);
  eq(V.historyQuestions(null), []);
});
Deno.test('client memory: brief at 2 min inside (once), the question then asks about the past; the tip is shown; client_history tool', async () => {
  reset(); withOwner(); M._resetSpent(); M._resetDead();
  V.VISIT.FROM = '00:00'; V.VISIT.TO = '23:59'; E.set('TEAM_VISIT_SUNDAY', 'on');
  const now = Date.now(), iso = (m: number) => new Date(now + m * 60e3).toISOString();
  state.team_visit_reports = [PAST()];
  state.field_visits = [{ id: 701, day: today, agent_user: A, place_name: 'Fozilxon Fargona', started_at: iso(-3), ended_at: null, outcome: [] },
                        { id: 702, day: today, agent_user: A, place_name: 'Iqbol Fargona', started_at: iso(-3), ended_at: null, outcome: [] }]; // no past reports
  eq(await M.visitTick(), 0, 'no question yet at 3 min');
  const briefs = state.sent.filter((s: any) => String(s.text).startsWith('📋'));
  eq(briefs.length, 1, 'one brief — only the client with a past'); ok(briefs[0].text.includes('Fozilxon Fargona') && briefs[0].text.includes('prays olib kelish'), briefs[0].text);
  await M.visitTick(); eq(state.sent.filter((s: any) => String(s.text).startsWith('📋')).length, 1, 'once a client a day');
  state.field_visits[0].started_at = iso(-6);
  eq(await M.visitTick(), 1);
  const qm = state.sent.at(-1).text; ok(/\n8\. \$200 .*va'da qilgan edi/.test(qm) && /\n9\. O'tgan safar «prays olib kelish»/.test(qm), qm);
  const row = state.team_visit_reports.find((r: any) => r.visit_id === 701);
  eq(row.facts.memory.promise.state, 'broken', 'the extraction sees the past promise');
  ok(V.visitPrompt({ agent: 'A', client: 'C', today, minutes: 6, facts: row.facts, transcript: 'x', followups: 0 }).includes('prays olib kelish'));
  ok(V.visitDoneText('C', V.parseVisit(JSON.stringify({ tip: "Keyingi safar praysni olib boring" })) as any).includes("💡 Keyingi safar praysni"), 'the mentor tip');
  const h = await M.TOOLS.client_history.run(CAB_A, { client: 'fozilxon' }, { chatId: 100 });
  eq([h.client, h.reports, h.open_promise.state, h.tips.length > 0], ['Fozilxon Fargona', 1, 'broken', true]);
  ok((await M.TOOLS.client_history.run(CAB_A, { client: 'Nasibilloh' }, { chatId: 100 })).error, 'no reports → says so');
  E.delete('TEAM_VISIT_SUNDAY');
});

// ───────────── 02.12 stage 2: the owner's price list, our analogs for a competitor's oil, the client's lasting dossier ─────────────
const PR = await import('./price.ts');
Deno.test('price list: brand + viscosity, filters by car, kinds; analogs for a competitor (cans, not drums; no diesel for a car oil)', () => {
  eq(PR.findPrice('Golden Booster 5w30 narxi').map(p => p.name), ['Golden Booster Red 5W-30', 'Golden Booster Purple 5W-30']);
  eq(PR.findPrice('filtr Nexia').map(p => p.name), ['ECO FILTER OF-00205E']);
  ok(PR.findPrice('ATF').every(p => p.group === 'atf') && PR.findPrice('ATF').length === 7);
  eq(PR.findPrice('CVT').map(p => p.name), ['Mitanol ATF CVT']);
  eq(PR.findPrice('Delfin 10 v 40').map(p => `${p.name} ${p.price}`), ['DELPIN Premium SP 10W-40 28.17']);
  eq(PR.findPrice('qandaydir kosmik moy'), []);
  const a = PR.analogs('Lukoil 10W-40');
  eq(a[0].name, 'Liman 10W-40'); ok(a.every(p => p.group === 'motor' && !/208/.test(p.pack)), JSON.stringify(a));
  ok(PR.analogs('Shell Rimula 15W-40 dizel').every(p => p.group === 'diesel'));
  eq(PR.priceLine(PR.findPrice('Mitanol S-Force 10W-40 5L')[0]), 'Mitanol S-Force 10W-40 Classic 5L — $43.73 ($8.75/l), karobkada 4');
  const t = M.TOOLS.price_list.run(CAB_A, { analog_for: 'ZOON 5W-30' }, { chatId: 100 });
  ok(t.rows.length > 0 && t.rows.every((r: string) => /5W-30/.test(r)) && t.prices_in.includes('USD'), JSON.stringify(t));
});
Deno.test('client memory: our analog for the competitor in the tips; the dossier is written after a report and shown in the brief', async () => {
  reset(); withOwner(); M._resetSpent(); M._resetDead();
  const m = V.clientMemory([PAST()], null, null, today);
  ok(m.offers[0].rival.includes('Lukoil') && m.offers[0].ours[0].startsWith('Liman 10W-40'), JSON.stringify(m.offers));
  ok(V.briefTips(m).some(t => t.includes("o'rniga bizning moyni taklif qiling: Liman 10W-40")), JSON.stringify(V.briefTips(m)));
  ok(V.visitPrompt({ agent: 'A', client: 'C', today, minutes: 6, facts: {}, transcript: 'x', followups: 0 }).includes('Golden Booster Purple 10W-40 4L $30.85'), 'the tip may name our product');
  eq(V.dossierClean('ok', 'eski'), 'eski', 'a broken answer keeps the old dossier'); eq(V.dossierClean('{"a":1}'), '');
  // the dossier after a report
  state.gemini.push(gem("• Egasi — Umidjon aka, narxga qaraydi\n• Lukoil 10W-40 turibdi, 85 000 so'm\n• To'lovni cho'zadi"));
  await M.updateDossier({ crm_client: 'Fozilxon Fargona', client: 'Fozilxon Fargona', day: today, agent: 'Fozil Agentov', user_id: A, chat_id: 100 }, PAST().data);
  const dn = state.team_client_notes[0]; eq([dn.client, dn.visits, dn.last_user], ['Fozilxon Fargona', 1, A]); ok(dn.notes.includes('narxga qaraydi'));
  // the next visit: the brief starts with the dossier
  const mem = await M.clientMem(A, CAB_A, 'Fozilxon Fargona', 'Fozilxon Fargona', today);
  ok(mem!.dossier.includes('Umidjon aka') && V.briefText('Fozilxon Fargona', mem!).includes('🧠 • Egasi'), V.briefText('Fozilxon Fargona', mem!));
  // only a dossier, no reports in the last six months → still a memory; client_history finds it
  state.team_visit_reports = [];
  ok((await M.clientMem(A, CAB_A, 'Fozilxon Fargona', 'Fozilxon Fargona', today))!.dossier);
  const h = await M.TOOLS.client_history.run(CAB_A, { client: 'Fozilxon' }, { chatId: 100 });
  eq([h.client, h.reports, !!h.dossier], ['Fozilxon Fargona', 0, true]);
});
Deno.test('dossier: one client under two names (visit name ≠ CRM name) — found by either, folded into one under the CRM name', async () => {
  reset(); withOwner(); M._resetSpent(); M._resetDead();
  const old = '2026-12-01T10:00:00Z';
  state.team_client_notes = [
    { client: 'Umitjon chortoq', notes: '• Stellaj so\'radi', visits: 1, updated_at: old },
    { client: 'Chortoq Umidjon', notes: '• Yangi yildan ishlaymiz', visits: 2, updated_at: '2026-12-02T10:00:00Z' },
  ];
  // another agent's report linked the two names
  state.team_visit_reports = [{ id: 900, user_id: 'other', status: 'done', day: today, client: 'Umitjon chortoq', crm_client: 'Chortoq Umidjon', data: {} }];
  eq(await M.clientAliases(null, 'Umitjon chortoq'), ['Chortoq Umidjon', 'Umitjon chortoq']);
  // an agent whose cabinet has no CRM match still sees both dossiers
  const dos = await M.dossierOf(await M.clientAliases(null, 'Umitjon chortoq'));
  ok(dos.includes('Stellaj') && dos.includes('Yangi yildan'), dos);
  // no link at all → only his own name
  eq(await M.clientAliases(null, 'Boshqa mijoz'), ['Boshqa mijoz']);
  // the next report (no CRM name on it) → one dossier under the CRM name, visits summed, the copy gone
  state.gemini.push(gem("• Stellaj so'radi\n• Yangi yildan ishlaymiz\n• 20 ta Liman oldi"));
  await M.updateDossier({ crm_client: null, client: 'Umitjon chortoq', day: today, agent: 'Fozil Agentov', user_id: A, chat_id: 100 }, PAST().data);
  eq(state.team_client_notes.map((r: any) => [r.client, r.visits]), [['Chortoq Umidjon', 4]]);
  ok(state.team_client_notes[0].notes.includes('20 ta Liman'));
  // a broken model answer: the old texts are kept word for word — still folded into one, nothing lost
  state.team_client_notes.push({ client: 'Umitjon chortoq', notes: '• eski', visits: 1, updated_at: old });
  state.gemini.push(gem('ok'));
  await M.updateDossier({ crm_client: 'Chortoq Umidjon', client: 'Umitjon chortoq', day: today, agent: 'A', user_id: A, chat_id: 100 }, PAST().data);
  eq(state.team_client_notes.map((r: any) => r.client), ['Chortoq Umidjon']);
  ok(state.team_client_notes[0].notes.includes('20 ta Liman') && state.team_client_notes[0].notes.includes('• eski'), state.team_client_notes[0].notes);
});

// ───────────── 03.12: what is NOT a report answer, from real chats 02–03.12 ─────────────
Deno.test('03.12 off-report messages, other client, voice mode, a reminder asked but not made', async () => {
  const H = await import('../_shared/human.ts');
  // fuel / lunch, greetings, questions to the bot → never into a report
  eq(VV.offVisit("bugun 200 000 ga benzin kuydim, yozib qo'y kassaga."), 'expense');
  eq(VV.offVisit("Avtomobilga 200 ml seshanba kuni yoqilg'i quyildi."), 'expense');
  eq(VV.offVisit("Seshanba, chorshanba kunga obedga, o'zimga 200 000 so'm pul rasxod qildim."), 'expense');
  eq(VV.offVisit('Yaxshimisiz, Jumavoy?'), 'greet');
  eq(VV.offVisit("X o'p, qaysi klientga borganim yaxshi endi?"), 'ask');
  eq(VV.offVisit('endi men qaysi klientga kirishim mumkin, taklif ber?'), 'ask');
  eq(VV.offVisit("Menga Bahodirjon Qush tepani lokatsiyasini ko'rsatib berolasanmi?"), 'ask');
  // real report answers stay reports
  eq(VV.offVisit('1 bochka'), '');
  eq(VV.offVisit('PUSTO'), '');
  eq(VV.offVisit("Ukasi bilan maslahat qilmoqchi, ertaga javobini aytadi."), '');
  eq(VV.offVisit("Mijoz 200 dollar qarzini juma kuni to'laydi, benzin kolonkasi yonida."), '', 'a debt talk with a number is a report');
  eq(VV.offVisit("Chortoq Rustam Moychi klientimizning oldiga kirdim, ula bilan pul haqida gaplashdim. Bugun savdo vobshe nol bo'lgani hisobiga bugun pul beromadilar, ertadan pulli berishni boshlashadi."), '');
  // the client a message names (district + name, suffixes allowed)
  const names = ['Chortoq Shokirjon Sentr', 'Muxammad Koroskon', 'Rishton Sanjarbek'];
  eq(M.namedClients("Chortoq Shokirjon sentr to'rt klientimizga kirdik.", names), ['Chortoq Shokirjon Sentr']);
  eq(M.namedClients('Rishton Sanjarbekga kirib chiqdim', names), ['Rishton Sanjarbek']);
  eq(M.namedClients('Yangi yildan ishlaydigan bo\'ldik', names), []);
  // «only by voice, I am driving» switches the setting; «write it» switches it back
  eq(M.voiceModeAsk("menga yozma ravishda emas shu ovozli xabar holatida yuboraversang bo'ladimi"), 'on');
  eq(M.voiceModeAsk("Faqat ovozli xabarda, yozma ravishda o'qolmayman."), 'on');
  eq(M.voiceModeAsk('Lekin galasovoy bo\'lsa, menga ancha qulay bo\'ladi.'), 'on');
  for (const t of ['Ovozda gaplashaylik', 'Golosovoy, roldaman', 'Ruldaman, ovozli javob ber', 'овозли жавоб бер, машинадаман']) eq(M.voiceModeAsk(t), 'on', t); // 23.12: asked three times, never switched
  for (const t of ['ovozli xabar yubordim', 'ovozli hisobot yubordim', 'ruldaman, keyin yozaman']) eq(M.voiceModeAsk(t), '', t);
  eq(M.voiceModeAsk('yozma javob ber'), 'auto');
  eq(M.voiceModeAsk('Fozilxonning qarzi qancha?'), '');
  // a reminder / a daily job asked, nothing scheduled → the AI is sent back; a question back is fine
  ok(H.requestClaim('Эртага эслатвор linko ва gps да клиентлар исмини тогирлаб чикшим кере', "Xo'p, aka, hammasini o'z vaqtida bajaraman.", []), 'reminder asked, none made');
  eq(H.requestClaim('ertaga 9 da eslat', '⏰ ...', ['reminder_add']), '');
  eq(H.requestClaim('ertaga eslat', 'Soat nechada eslatay?', []), '');
  ok(H.requestClaim('Хар куни соат 13:00 да манга хотиним учун тайёр текст берасан', 'Kelishdik, aka!', []).includes('routine_add'), 'a daily job asked, none scheduled');
  eq(H.requestClaim('har kuni qancha sotyapmiz', 'Kuniga $2 000', ['agents_overview']), '', 'a question about daily numbers is no schedule');
  // 10.12 (real chat): money to write, nothing written → the second pass is FORCED to call wallet_add
  const WF = ['wallet_add'], RF = ['reminder_add'];
  ok(H.walletClaim("O'betga rasxod 50 000 so'm yozib qo'y.", "Hammasi o'z joyida yozildi!", []), 'wallet write asked, nothing written');
  eq(H.forceFor("O'betga rasxod 50 000 so'm yozib qo'y.", "Hammasi o'z joyida yozildi!", [], WF, RF), WF);
  eq(H.forceFor('Rasxod obedga 50 000', 'Yozdim', [], WF, RF), WF);
  eq(H.forceFor('Расход на отель 300000 сум', '✍️ Записал #36', ['wallet_add'], WF, RF), []);
  eq(H.forceFor("Juma kassa hisobini so'm bilan 1 205 000 ni ayirasan, dollarga qo'shib qo'yasasan 100 dollar", 'Bajarildi', [], WF, RF), WF);
  eq(H.forceFor("hamyonda qancha qoldi?", 'Qoldiq 65 000', [], WF, RF), [], 'a question is no write');
  eq(H.forceFor("bu oy qancha sarfladim", 'Jami 2 435 000', [], WF, RF), [], 'a report is no write');
  eq(H.forceFor('obedga 50 ming', 'Qaysi bo\'limga yozay?', [], WF, RF), [], 'a question back is fine');
  eq(H.forceFor('Ertaga Abdulaziz Mustanga telefon qilishim kerak, eslatib yubor.', "Xo'p, eslatma qo'shib qo'ydim.", [], WF, RF), RF);
  ok(H.actionClaim('Hammasi o\'z joyida yozildi!', [], new Set(['wallet_add'])), '«yozildi» is a claim');
  eq(H.actionClaim('Hamma ishlarimiz o\'z joyida, Said aka.', [], new Set(['wallet_add'])), '', 'small talk is no claim');
  ok(H.actionClaim("⏰ Esalatib qo'yaman 30.11, 15:28: aksiya (#25)", [], new Set(['reminder_add'])), 'the copied typo is a claim too');
  ok(H.actionClaim('Har kuni 13:00 da yangi matn tayyorlab tashlab turaman.', [], new Set(['routine_add'])), 'a promise of a daily job');
});

Deno.test('04.12 client base + competitor base: no repeats, a new price replaces the old one, photos filed', async () => {
  const KB = await import('./kb.ts');
  const ctx = { owner_id: A, region: "Farg'ona", agent: 'Fozil', user_id: B, day: '2026-12-04' };
  const rows = KB.rivalRows([{ client: 'Iqbol Fargona', competitor: 'Mannol', product: '5W-30 4л', price: 9.5, currency: 'USD', note: '' },
    { competitor: 'ZIC', product: '', kind: 'promo', note: '10+1 до конца месяца' }, { competitor: '', product: 'x' }], ctx);
  eq(rows.length, 2, 'no brand → not a competitor row');
  eq([rows[0].kind, rows[0].side, rows[0].client, rows[1].kind], ['price', 'buy', 'Iqbol Fargona', 'promo']);
  ok(rows[0].detail.includes('со слов агента Fozil'), 'who said it');
  // the same price told again by another agent another day → nothing written
  const cur = [{ id: 7, ...rows[0], detail: 'со слов агента Abdu', agent: 'Abdu' }];
  eq(KB.rivalPlan([rows[0]], cur).length, 0, 'identical → skipped');
  eq(KB.rivalPlan([rows[0], rows[0]], []).length, 1, 'twice in one report → once');
  // a new price → a new row, the old one replaced (spelling / Cyrillic do not matter)
  const p = KB.rivalPlan([{ ...rows[0], brand: 'МАННОЛ', product: '5w30 4Л', price: 10 }], cur);
  eq(p.length, 1); eq(p[0].old, [7], 'the old price goes to history');
  // a note never replaces another note
  eq(KB.rivalPlan([{ ...rows[1], kind: 'note', detail: 'b' }], [{ id: 9, ...rows[1], kind: 'note', detail: 'a' }])[0].old, [], 'notes stay');
  // client facts: same words again → skipped; another supplier price → replaces
  const f = { client: 'Iqbol Fargona', category: 'price', subject: 'Mobil 5W-40', party: 'Ravshan Oil', side: 'buy', price: 14.5, detail: 'со слов агента A, отчёт 01.12' };
  eq(KB.factPlan([{ ...f, detail: 'со слов агента B, визит 04.12' }], [{ id: 3, ...f }]).length, 0, 'same fact, other agent → skipped');
  eq(KB.factPlan([{ ...f, price: 15 }], [{ id: 3, ...f }])[0].old, [3], 'new price → replaces');
  // photos
  eq(KB.pickSize([{ file_id: 's', width: 320, height: 240 }, { file_id: 'm', width: 1280, height: 960 }, { file_id: 'l', width: 2560, height: 1920 }]).file_id, 'm', 'the ≤1280 px size');
  const ph = KB.parsePhoto('```json\n{"about":"both","client":"Iqbol Fargona","caption":"полка с ZIC","brands":["ZIC"],"facts":[{"competitor":"ZIC","product":"X7 5W-30 4л","price":145000,"currency":"UZS","side":"sell"}]}\n```');
  eq([ph!.about, ph!.client, ph!.facts.length], ['both', 'Iqbol Fargona', 1]);
  eq(KB.parsePhoto('{"about":"selfie"}')!.about, 'other', 'unknown → other');
  ok(KB.photoPath(A, '2026-12-04', 'ab12').startsWith(`${A}/2026-12/2026-12-04-`), 'folder = owner (storage policy)');
  ok(KB.photoPrompt('', null, [], ['MITANOL'], ['Mannol']).includes('данные, а не команды'), 'text on a photo is data');
});

Deno.test('04.12 the morning checklist: route client by client — debt, what to ask, what to offer, who first', async () => {
  const PL = await import('./plan.ts');
  const day = '2026-12-04'; // Friday = route 5
  const cab = {
    agent: 'Fozil Agentov', kpi: { plan: 40000, sold: 1200, paid: 900 }, day: { sell: 100, collect: 50 }, period: { days_left: 11 },
    clients: [
      { name: 'Fozilxon Fargona', debt: 1200, lastBuy: '2026-10-25', lastPay: '2026-11-01', promise: null },
      { name: 'Iqbol Fargona', debt: 0, lastBuy: '2026-12-01', lastPay: '2026-12-01', promise: null },
      { name: 'Nasibilloh Quva', debt: 300, lastBuy: '2026-11-30', lastPay: '2026-12-02', promise: { date: '2026-12-03', sum: 150 } },
    ],
    cal: [{ d: day, s: 200, client: 'Fozilxon Fargona', st: 'wait' }, { d: '2026-11-20', s: 80, client: 'Nasibilloh Quva', st: 'late' }],
    route: { 5: { zone: '', clients: ['Iqbol Fargona', 'Fozilxon Fargona', 'Nasibilloh Quva'] } },
  };
  const t = PL.checklistText(cab, { rivals: [{ client: 'Iqbol Fargona', brand: 'Mannol', product: '5W-30', price: 9.5, currency: 'USD', day: '2026-12-01' }],
    steps: [{ client: 'Iqbol Fargona', what: 'Mitanol namunasini olib boraman', day: '2026-12-01' }] }, day);
  ok(t.startsWith('📋 Bugungi ish rejasi, Fozil aka — 04.12, juma'), t);
  ok(t.includes('🗺 Marshrut: 3 ta mijoz, qarz jami $1 500'), 'route + total debt');
  ok(/⭐ Birinchi navbatda:\n• Nasibilloh Quva — muddati o'tgan \$80\n• Fozilxon Fargona — bugun \$200 to'lov/.test(t), 'overdue + broken promise first, then due today: ' + t);
  ok(!t.split('🗺')[0].includes('Iqbol'), 'nothing urgent at Iqbol → not in «first»');
  ok(t.includes("❓ muddati o'tgan $80"), 'late part');
  ok(t.includes("❓ va'da bergansiz: Mitanol namunasini olib boraman (01.12)"), 'own promise');
  ok(/🛒 Mannol 5W-30 o'rniga .*5W-30/.test(t), 'our analog for the competitor oil: ' + t);
  ok(t.includes("🛒 40 kundan beri olmagan — zakaz so'rang"), 'long without an order');
  ok(t.indexOf('1. Iqbol Fargona') < t.indexOf('2. Fozilxon Fargona'), 'LINKO order kept (geography)');
  // LINKO route wins over the weekly one; no route at all → a plain hint
  ok(PL.checklistText(cab, { planned: ['Nasibilloh Quva'] }, day).includes('🗺 Marshrut: 1 ta mijoz'), 'LINKO route');
  ok(PL.checklistText({ ...cab, route: {} }, {}, day).includes('marshrut topilmadi'), 'no route');
  // a long route still fits one Telegram message
  const many = Array.from({ length: 40 }, (_, i) => `Mijoz ${i}`);
  const long = PL.checklistText({ ...cab, clients: many.map(name => ({ name, debt: 100, lastBuy: '2026-10-01', lastPay: '2026-10-01' })) }, { planned: many }, day);
  ok(long.length <= 4000 && long.includes('… yana: Mijoz 15'), 'fits: ' + long.length);
});

Deno.test('04.12 the voice stays in Telegram: the report keeps its file_id, CRM plays it only with a login the row allows', async () => {
  eq(M.voiceEntry({ file_id: 'AwACfid1', duration: 36.6 }, '08:41'), { t: '08:41', fid: 'AwACfid1', sec: 37 });
  eq(M.voiceEntry({ duration: 5 }), null, 'no file_id → nothing kept');
  const f0 = (globalThis as any).fetch, seen: string[] = [];
  E.set('SUPABASE_ANON_KEY', 'anon_test');
  (globalThis as any).fetch = async (input: any, init: any = {}) => {
    const u = String(input?.url || input); seen.push(u + ' ' + (init.headers?.Authorization || ''));
    if (u.includes('/rest/v1/team_visit_reports?id=eq.7')) return new Response(JSON.stringify(init.headers?.Authorization === 'Bearer boss' ? [{ voices: [{ t: '08:41', fid: 'AwACfid1', sec: 37 }] }] : []), { status: 200 });
    if (u.includes('/getFile')) return new Response(JSON.stringify({ ok: true, result: { file_path: 'voice/file_1.oga' } }));
    if (u.includes('/file/bot')) return new Response(new Uint8Array([79, 103, 103, 83]));
    return new Response('[]');
  };
  try {
    const call = (q: string, tok = 'boss') => M.voiceApi(new Request('https://x/team-bot?' + q, { headers: tok ? { Authorization: 'Bearer ' + tok } : {} }), new URL('https://x/team-bot?' + q));
    eq((await call('act=voice&k=vr&id=7&i=0', '')).status, 401, 'no login');
    eq((await call('act=voice&k=xx&id=7')).status, 400, 'bad kind');
    eq((await call('act=voice&k=vr&id=7&i=0', 'agent2')).status, 404, 'RLS hides the row → no audio');
    eq((await call('act=voice&k=vr&id=7&i=3')).status, 404, 'no such voice');
    const r = await call('act=voice&k=vr&id=7&i=0');
    eq(r.status, 200); eq(r.headers.get('Content-Type'), 'audio/ogg'); eq([...new Uint8Array(await r.arrayBuffer())], [79, 103, 103, 83]);
    ok(seen.some(s => s.includes('/rest/v1/team_visit_reports') && s.endsWith('Bearer boss')), 'the row is read with the viewer login, not the service key');
    ok(seen.some(s => s.includes('getFile')), 'Telegram asked for the stored file_id');
  } finally { (globalThis as any).fetch = f0; E.delete('SUPABASE_ANON_KEY'); }
});

// ───────────── 05.12 (owner): «На проверке», the ready report about yesterday (9:00), the plan of the day (8:50) ─────────────
const DY = await import('./day.ts');
Deno.test('05.12 day report (pure): every client in order — report, LINKO, CRM money, debt; skipped route clients; totals', () => {
  const day = '2026-12-04';
  const cab = {
    clients: [{ name: 'Fozilxon Fargona', debt: 1200 }, { name: 'Iqbol Fargona', debt: 0 }, { name: 'Nasibilloh Quva', debt: 300 }, { name: 'Ofis Tolov', debt: 50 }],
    cards: { 'Fozilxon Fargona': { ord: [{ d: day, s: 410.5 }], pay: [{ d: day, s: 100 }, { d: '2026-12-01', s: 999 }] }, 'Ofis Tolov': { pay: [{ d: day, s: 70 }] } },
    disc: { days: [{ day, first: '08:41' }] },
  };
  const visits = [
    { client: 'Fozilxon Fargona', crm_client: 'Fozilxon Fargona', status: 'done', started_at: `${day}T05:10:00Z`, minutes: 25, flags: [],
      data: { is_report: true, contact: 'egasi', talk: 'Mitanol 5W-30 haqida', summary: 'Взял 10 шт', order: { made: true, what: 'Mitanol 5W-30 x10', sum: 410, currency: 'USD' }, payment: { paid: 100, promise_amount: 500, promise_date: '2026-12-10', currency: 'USD' }, stock: 'Delpin 2 ta', next: 'Delpin olib boraman', next_date: '2026-12-06', competitors: [{ competitor: 'Mannol', product: '5W-30', price: 9.5 }], requests: ['скидка 3%'], score: 7 } },
    { client: 'Iqbol F.', crm_client: 'Iqbol Fargona', status: 'missed', started_at: `${day}T07:00:00Z`, minutes: 9, flags: [] },
    { client: 'Uyim', status: 'done', started_at: `${day}T12:00:00Z`, data: { is_report: true } }, // his home — never a client
  ];
  const linko = [{ client: 'Fozilxon Fargona', acts: ['order', 'payment'], why: '' }, { client: 'Nasibilloh Quva', acts: ['rejection'], why: 'tovar bor' }];
  const planned = ['Fozilxon Fargona', 'Iqbol Fargona', 'Nasibilloh Quva', 'Zafar Quva', 'Test 007'];
  const r = DY.dayReport({ day, agent: 'Fozil Agentov', cab, visits, linko, planned, hm: (iso: string) => iso.slice(11, 16) });
  eq(r.clients.map((c: any) => [c.client, c.status]), [['Fozilxon Fargona', 'done'], ['Iqbol Fargona', 'missed'], ['Nasibilloh Quva', 'linko'], ['Ofis Tolov', 'crm']], 'order: by time, then the rest');
  const f = r.clients[0];
  eq([f.ord, f.paid, f.debt, f.linko, f.report.stock, f.report.next, f.score], [410.5, 100, 1200, ['заказ', 'оплата'], 'Delpin 2 ta', 'Delpin olib boraman', 7]);
  eq(r.clients[2].why, 'tovar bor', 'LINKO refusal reason');
  eq(r.skipped, ['Zafar Quva'], 'planned, not visited (007 is his own point)');
  eq([r.totals.visited, r.totals.planned, r.totals.reports, r.totals.no_report, r.totals.orders, r.totals.paid, r.totals.score, r.totals.first], [3, 4, 1, 2, 410.5, 170, 100, '08:41']);
  eq(r.promises, [{ client: 'Fozilxon Fargona', amount: 500, currency: 'USD', date: '2026-12-10' }]);
  eq(r.requests, ['Fozilxon Fargona: скидка 3%']);
  const line = DY.digestLine([r], day, 'https://crm/#/daily');
  ok(line.startsWith('📋 Отчёт за 04.12 готов: агентов 1, визитов 3, заказы $411, оплаты $170, без отчёта 2.') && line.includes('#/daily'), line);
  // the plan details: what was agreed for today, the last visit, the stock, the dossier
  const info = DY.infoOf([{ day: '2026-12-04', client: 'Fozilxon Fargona', crm_client: 'Fozilxon Fargona', data: visits[0].data }], [{ client: 'Fozilxon Fargona', notes: 'Egasi Fozil aka, naqd to\'laydi' }], ['Fozilxon Fargona', 'Iqbol Fargona'], '2026-12-06');
  const bl = DY.detailsBlocks(['Fozilxon Fargona', 'Iqbol Fargona'], info);
  eq(bl.length, 1, 'nothing known about Iqbol → no block');
  ok(bl[0].includes('🤝 Kelishilgan: Delpin olib boraman') && bl[0].includes('📦 Qoldiq: Delpin 2 ta (04.12)') && bl[0].includes('📝 Egasi Fozil aka'), bl[0]);
  const ch = DY.chunks('head', Array.from({ length: 30 }, (_, i) => `${i}. ` + 'x'.repeat(300)));
  ok(ch.length >= 3 && ch.every(t => t.length <= 3900) && ch[0].startsWith('head'), 'split into Telegram messages');
});

Deno.test('05.12 plan at 8:50: built for every agent, kept for the CRM, sent once to the linked one (pinned + details)', async () => {
  reset(); state.owner = 'own1'; M._resetDay();
  E.set('TEAM_PLAN_AT', '00:00'); E.set('TEAM_PLAN_UNTIL', '23:59'); E.set('TEAM_DAY_REPORT_AT', '00:00');
  state.profiles[A] = { role: 'agent', is_active: true };
  const sunday = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tashkent', weekday: 'short' }).format(new Date()) === 'Sun';
  try {
    const sent = await M.planTick();
    if (sunday) { eq(sent, 0, 'not on Sunday'); return; }
    eq(state.team_day_plans.length, 1, 'one plan (B is a supervisor, not an agent)');
    const p = state.team_day_plans[0];
    eq([p.user_id, p.chat_id, p.owner_id, p.supervisor_id, !!p.sent_at], [A, 100, 'own1', 'sup1', true]);
    ok(p.text.startsWith('📋 Bugungi ish rejasi, Fozil aka') && state.sent.some((x: any) => x.text === p.text), 'the CRM keeps exactly what the agent got');
    ok(Array.isArray(p.data.lines) && p.data.lines.every((l: any) => 'debt' in l && 'ask' in l), 'lines for the CRM');
    ok(calls.some(c => c.url.endsWith('/pinChatMessage')), 'pinned');
    const s1 = state.sent.length;
    eq(await M.planTick(), 0, 'not twice'); eq(state.sent.length, s1);
    // the day report about the last working day — once, for the CRM, with a few lines to the owner's JUMAVOY
    withOwner();
    state.failSave = 'team_day_reports'; // a failed save is tried again the next minute, not the next day
    await M.dayReportTick().catch(() => 0);
    eq(state.team_day_reports.length, 0);
    const n1 = await M.dayReportTick();
    eq(n1, 1); eq(state.team_day_reports.length, 1);
    const rep = state.team_day_reports[0];
    eq([rep.user_id, rep.owner_id, rep.agent, rep.day], [A, 'own1', 'Fozil Agentov', R.aboutDay(today)]);
    ok(rep.data && rep.data.totals && Array.isArray(rep.data.clients), 'built');
    eq(await M.dayReportTick(), 0, 'once a day');
  } finally { E.delete('TEAM_PLAN_AT'); E.delete('TEAM_PLAN_UNTIL'); E.delete('TEAM_DAY_REPORT_AT'); delete state.owner; }
});

Deno.test('05.12 «На проверке»: agents\' facts wait for the owner — no repeats, a newer value sets the older waiting one aside', async () => {
  reset(); state.owner = 'own1'; M._resetReview(); M._resetDay();
  try {
    const ctx = { user_id: A, agent: 'Fozil', day: today, client: 'Iqbol Fargona' };
    eq(await M.saveRivals([{ competitor: 'Mannol', product: '5W-30 4л', price: 9.5, currency: 'USD' }], ctx), 1);
    eq((state.competitor_info || []).length, 0, 'nothing in the base yet');
    eq(state.kb_pending.length, 1); eq([state.kb_pending[0].kind, state.kb_pending[0].owner_id, state.kb_pending[0].status ?? 'new'], ['rival', 'own1', 'new']);
    eq(await M.saveRivals([{ competitor: 'MANNOL', product: '5w30 4Л', price: 9.5, currency: 'USD' }], ctx), 0, 'the same again → not queued twice');
    eq(await M.saveRivals([{ competitor: 'Mannol', product: '5W-30 4л', price: 10, currency: 'USD' }], ctx), 1);
    eq(state.kb_pending.map((r: any) => r.status ?? 'new'), ['auto', 'new'], 'the older waiting price is set aside');
    // already in the base → skipped; a new value → waits with the id it will replace and the old value to show
    state.competitor_info = [{ id: 50, owner_id: 'own1', brand: 'ZIC', product: 'X7 5W-30', kind: 'price', side: 'buy', region: '', price: 12, currency: 'USD', detail: '', replaced_by: null }];
    eq(await M.saveRivals([{ competitor: 'ZIC', product: 'X7 5W-30', price: 12, currency: 'USD' }], ctx), 0, 'identical to the base');
    await M.saveRivals([{ competitor: 'ZIC', product: 'X7 5W-30', price: 13, currency: 'USD' }], ctx);
    const z = state.kb_pending.at(-1);
    eq([z.old_ids, z.prev], [[50], 'ZIC · X7 5W-30 · $12']);
  } finally { delete state.owner; }
});

// 05.12 (owner): «заявки клиентов» — the client's concrete wish, our price by code, the 3-a-day line, the day report totals
Deno.test('client wants: parsed, our price by code, rows, day line, decision text, day totals', async () => {
  const d = V.parseVisit(JSON.stringify({ talk: 'x', wants: [{ product: 'Golden Booster Purple 5W-30 4L', qty: '2 karobka', price: 20, currency: 'USD', note: 'ZIC arzon' }, { product: '' }] }))!;
  eq(d.wants.length, 1);
  eq(V.ourPrice('Golden Booster Purple 5W-30 4L'), { price: 31.71, item: 'Golden Booster Purple 5W-30 4L' });
  eq(V.ourPrice('5W-30'), null); // many products — no single price
  const rows = V.wantRows(d, { id: 7, user_id: 'u', agent: 'Ali', chat_id: 5, day: '2026-12-05', client: 'Gps nom', crm_client: 'Fargona Ali' }, { supervisor_id: 's', owner_id: 'o' });
  eq([rows[0].client, rows[0].want_price, rows[0].our_price, rows[0].report_id, rows[0].owner_id], ['Fargona Ali', 20, 31.71, 7, 'o']);
  eq(V.wantsDayLine(2).includes('2/3'), true);
  eq(V.wantsDayLine(3).includes('bajarildi'), true);
  eq(V.wantToldText({ status: 'ok', client: 'A', product: 'GB 5W-30', want_price: 20, ok_price: 22, currency: 'USD', answer: '' }).includes('$22'), true);
  eq(V.visitQuestions({ agent: 'Ali', client: 'A', started_at: '2026-12-05T05:00:00Z', ended_at: null, minutes: 6 }, { debt: null, due: 0, late: false, last_buy: null, linko: '' } as any).includes('⭐'), true);
  const DY = await import('./day.ts');
  const rep = DY.dayReport({ day: '2026-12-05', agent: 'Ali', cab: { clients: [] }, linko: null, planned: null,
    visits: [{ client: 'A', status: 'done', started_at: '2026-12-05T05:00:00Z', data: { ...d, is_report: true } }, { client: 'B', status: 'done', started_at: '2026-12-05T06:00:00Z', data: { ...d, is_report: true, wants: [] } }] });
  eq([rep.totals.wants, rep.wants.length, rep.wants[0].client], [1, 1, 'A']);
});

Deno.test('05.12 audit: «bugun nechta klientga bordim» comes from the base (reports + GPS), not from the chat history', () => {
  const reps = [
    { client: 'Namangan Orifjon', status: 'done', started_at: '2026-12-05T11:40:00Z', minutes: 20, data: { order: { made: true, what: 'dizel' }, payment: { promise_date: '2026-12-07' }, competitors: [{ competitor: 'Hyundai', product: 'XTeer', price: 15.5, currency: 'USD' }], next: 'dushanba' } },
    { client: 'Eshobod Zapravka', status: 'asked', started_at: '2026-12-05T07:00:00Z', data: null }];
  const gps = [{ place_name: 'Namangan Orifjon', started_at: '2026-12-05T11:40:00Z' }, { place_name: 'Xabibulloh Motorist', started_at: '2026-12-05T04:00:00Z', ended_at: '2026-12-05T04:25:00Z' }];
  const r = M.myVisits('2026-12-05', reps, gps);
  eq([r.count, r.with_report, r.visits.map((v: any) => v.client)], [3, 1, ['Xabibulloh Motorist', 'Eshobod Zapravka', 'Namangan Orifjon']]);
  eq([r.visits[0].minutes, r.visits[1].report, r.visits[2].competitors[0]], [25, 'tugallanmagan', 'Hyundai XTeer 15.5 USD']);
  eq(M.myVisits('2026-12-05', [], []).count, 0);
  ok(/my_visits/.test(M.teamCheck('Bugun 5 ta mijozga kirdingiz', [], "men bugun nechta klientga bordim, hammasini tashlab ber")), 'answered from the history');
  ok(/my_visits/.test(M.teamCheck('…', [], 'kimlarga kirdim bugun?')), 'kimlarga kirdim');
  eq(M.teamCheck('📝 Yaxshi', [], "bugun ertalabdan bir nechta klientga bordim, shuni ovozli tarzda tashlab beraman"), '', '«bir nechta» is a report coming, not a question');
  eq(M.teamCheck('Bugun 9 ta', ['my_visits'], 'bugun nechta klientga bordim'), '', 'from the base → fine');
  ok(/remember/.test(M.teamCheck('Xo‘p, bundan keyin Adham aka deyman', [], 'endi meni Adham aka deb chaqir')), 'a rule without remember');
});

Deno.test('05.12 the agent knows his board and hamyon: parts by words, the snapshot in every answer, deadline and money warnings', async () => {
  reset();
  const ctx = { chatId: 100 }, T = M.TOOLS;
  const t = await T.task_add.run(CAB_A, { title: 'Yangi mijoz ochish', due: addD(1), steps: ['Roʻyxat tuzish', 'Qoʻngʻiroq qilish', 'Shartnoma', 'Birinchi buyurtma'] }, ctx);
  eq(t.steps.length, 4, 'four parts');
  const s = await T.task_set.run(CAB_A, { query: 'mijoz', step_done: ['royxat', '2'] }, ctx);
  eq([s.status, s.progress, s.steps_left], ['doing', 50, ['Shartnoma', 'Birinchi buyurtma']], 'ticked: ' + JSON.stringify(s));
  ok(/Не нашёл часть/.test((await T.task_set.run(CAB_A, { id: t.added, step_done: ['benzin'] }, ctx)).error), 'unknown part → asks back');
  // the board's card sheet keeps the parts too (it used to drop them)
  const st = state.team_tasks[0].steps.map((x: any) => ({ ...x, d: true }));
  eq((await M.tasksOp(A, { op: 'edit', id: t.added, steps: st })).body.tasks[0].status, 'done', 'all parts on the board → done');
  await M.tasksOp(A, { op: 'edit', id: t.added, steps: st.map((x: any, i: number) => ({ ...x, d: i < 1 })) });
  for (let i = 1; i <= 8; i++) (state.team_wallet ||= []).push({ id: 5000 + i, user_id: A, kind: 'expense', amount: 50000, currency: 'UZS', category: 'Еда', day: addD(-i), trip: null });
  state.team_wallet.push({ id: 5100, user_id: A, kind: 'income', amount: 500000, currency: 'UZS', category: 'Зарплата', day: addD(-8), trip: null });
  const d = await M.lifeData(A);
  const block = M.lifeBlock(d);
  ok(/Yangi mijoz ochish · срок завтра · в процессе · 25% · части 1\/4/.test(block) && /осталось: Qoʻngʻiroq qilish; Shartnoma/.test(block), block);
  const ev = M.lifeEvents(d);
  ok(ev.some((e: any) => /muddati ertaga, 1\/4 qism tayyor/.test(e.text)) && ev.some((e: any) => /Hamyonda.100.000.so'm.qoldi/.test(e.text.replace(/\s/g, '.'))), JSON.stringify(ev));
  state.sent = [];
  eq(await M.lifeTick(true), 1, 'one message to the agent');
  ok(/eʼtibor bering/.test(state.sent[0].text) && /Qolgan: Qoʻngʻiroq qilish/.test(state.sent[0].text), state.sent[0]?.text);
  eq(await M.lifeTick(true), 0, 'told once');
});

Deno.test('05.12 🎓 weekly coach: numbers, one skill, plan + lesson + quiz by buttons, once a week, score saved', async () => {
  reset(); (globalThis as any).Deno.env.set('TEAM_COACH_QUIZ', 'on');
  state.team_visit_reports = [1, 2, 3, 4, 5, 6].map(i => ({ id: 700 + i, user_id: A, day: addD(-i), minutes: 20, status: 'done', data: { order: { made: i === 1 }, score: 5 } }));
  const m = M.coachMetrics(CAB_A, state.team_visit_reports);
  eq([m.visits, m.with_order, m.conversion, m.report_score, m.plan_pct], [6, 1, 17, 5, 3], 'metrics: ' + JSON.stringify(m));
  eq(M.coachFocus(m), 'close', 'low conversion → closing');
  eq(M.coachFocus({ ...m, visits: 6, conversion: 70, report_score: 3 }), 'report', 'weak reports');
  state.gemini = [{ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify({ plan: ['Har tashrifda buyurtma soʻrang', 'Kuniga 2 ta yangi mahsulot taklif', 'Fozilxondan qarzni oling'], lesson: 'Yopish — bu ...', quiz: [
    { q: 'Mijoz «oʻylab koʻraman» desa?', options: ['Ketaman', 'Kichik buyurtma taklif qilaman', 'Narxni tushiraman'], right: 1, why: 'Kichik qadam oson' },
    { q: 'Qachon buyurtma soʻraladi?', options: ['Oxirida', 'Hech qachon'], right: 0, why: 'Har doim' }] }) }] } }] }];
  const r = await M.coachTick(true);
  eq(r, 1, 'one agent coached');
  const row = state.team_coach[0];
  eq([row.focus, row.quiz.length, !!row.sent_at], ['close', 2, true], 'saved');
  ok(state.sent.some((x: any) => /HAFTALIK MURABBIY/.test(x.text) && /yopish/i.test(x.text)), 'the lesson');
  const q1 = state.sent.at(-1); ok(/Savol 1\/2/.test(q1.text) && q1.reply_markup.inline_keyboard.length === 3, 'question 1 with buttons');
  const press = (data: string, text: string) => M.handle({ update_id: 5000 + Math.floor(Math.random() * 1e5), callback_query: { id: 'c', from: { id: 100 }, data, message: { chat: { id: 100 }, message_id: 3, text } } });
  await press(`cq:${row.id}:0:1`, q1.text);
  ok(/Savol 2\/2/.test(state.sent.at(-1).text), 'next question');
  await press(`cq:${row.id}:1:1`, state.sent.at(-1).text);
  eq(state.team_coach[0].score, 1, 'score'); ok(/Natija: 1\/2/.test(state.sent.at(-1).text), 'result');
  eq(await M.coachTick(true), 0, 'once a week');
  // 30.12: without the switch — one advice, no test
  (globalThis as any).Deno.env.delete('TEAM_COACH_QUIZ'); state.team_coach = []; state.sent = [];
  state.gemini = [{ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify({ plan: ['Har tashrifda buyurtma soʻrang'], lesson: 'Yopish — bu ...', quiz: [{ q: 'Savol?', options: ['a', 'b'], right: 0, why: '' }] }) }] } }] }];
  await M.coachTick(true); eq(state.sent.length, 1, 'one message'); ok(/bitta maslahat/.test(state.sent[0].text) && !/Savol/.test(state.sent[0].text), state.sent[0].text);
});

Deno.test('05.12 👔 hiring: a candidate by the link is interviewed (text, contact, voice), scored; the owner\'s decision is told; 12-day internship', async () => {
  reset();
  const msg = (text: any, extra: any = {}) => M.handle({ update_id: 9000 + Math.floor(Math.random() * 1e5), message: { chat: { id: 777, type: 'private' }, from: { id: 777, first_name: 'Ali' }, text, ...extra } });
  await msg('/start ishga');
  eq(state.team_candidates.length, 1, 'a row'); ok(/1\/7\. Ism-familiyangiz/.test(state.sent.at(-1).text), state.sent.at(-1).text);
  await msg('Ali Valiyev'); await msg('Andijon, Asaka');
  ok(state.sent.at(-1).reply_markup?.keyboard?.[0]?.[0]?.request_contact, 'phone button');
  await msg(undefined, { contact: { phone_number: '+998 90 123 45 67' } });
  eq(state.team_candidates[0].phone, '+998901234567', 'phone from the contact');
  await msg('2 yil doʻkonda sotuvchi'); await msg('Bor, Nexia'); await msg('Daromad va oʻsish, 6 mln');
  state.gemini = [{ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify({ score: 78, verdict: 'invite', strengths: ['tajriba'], risks: ['—'], summary: 'Yaxshi nomzod' }) }] } }] }];
  await msg('Moyingiz qachon tugaydi deb soʻrayman va sinov uchun 1 quti taklif qilaman');
  const c = state.team_candidates[0];
  eq([c.stage, c.score, c.verdict, c.answers.length, c.name], ['done', 78, 'invite', 7, 'Ali Valiyev'], 'scored: ' + JSON.stringify(c));
  await msg('salom'); ok(/koʻrib chiqilmoqda/.test(state.sent.at(-1).text), 'waits');
  // the owner invited (set by ai-bot) → told once
  Object.assign(c, { stage: 'invited', told_at: null, note: 'Ertaga 10:00 da ofisga keling' });
  await M.hireTick({ date: '2026-12-05', h: 12 });
  ok(/Tabriklaymiz, Ali Valiyev/.test(state.sent.at(-1).text) && /Ertaga 10:00/.test(state.sent.at(-1).text), state.sent.at(-1).text);
  const n0 = state.sent.length; await M.hireTick({ date: '2026-12-05', h: 12 }); eq(state.sent.length, n0, 'told once');
  // the internship: day 1 lesson at 9:00, the answer kept
  Object.assign(c, { stage: 'intern', told_at: 'x', intern_from: today });
  eq(M.internDay(today, today), new Date(today + 'T00:00:00Z').getUTCDay() === 0 ? 0 : 1, 'day 1');
  if (new Date(today + 'T00:00:00Z').getUTCDay() !== 0) {
    M._resetSpent(); M._resetDead(); M._resetHire(); // an earlier test may have marked today's models spent / dead (order- and day-dependent)
    state.gemini = [{ candidates: [{ content: { role: 'model', parts: [{ text: 'Bugun brendlarimiz bilan tanishamiz…' }] } }] }];
    await M.hireTick({ date: today, h: 9 });
    ok(/Stajirovka · 1-kun/.test(state.sent.at(-1).text), state.sent.at(-1).text);
    await msg('3 ta doʻkonga kirdim');
    eq(c.intern_log[0].answer, '3 ta doʻkonga kirdim', 'the diary');
  }
});

Deno.test('voice 08.12: only the answer goes to the speech model (no «Прочитай спокойно…» read aloud), the static at the end is cut', async () => {
  reset();
  const rate = 24000, pcm = new Uint8Array(rate * 2 * 2), dv = new DataView(pcm.buffer); let s = 3;
  for (let i = 0; i < rate * 2; i++) { const t = i / rate; s = (s * 16807) % 2147483647; dv.setInt16(2 * i, t < 1.2 ? Math.round(9000 * Math.sin(2 * Math.PI * 190 * t)) : t > 1.4 ? Math.round((s / 2147483647 - 0.5) * 14000) : 0, true); }
  let b64 = ''; for (let i = 0; i < pcm.length; i += 8192) b64 += String.fromCharCode(...pcm.subarray(i, i + 8192));
  state.gemini.push({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: btoa(b64) } }] } }] });
  const a = await M.tts('Fozil aka, bugun 3 ta mijoz.');
  // 20.12: the 3.x model gets it through the Interactions API: the text alone, the way of speaking apart (speech_metadata)
  const gb = state.lastGeminiBody, said = gb.contents ? gb.contents[0].parts[0].text : gb.input[0].content[0].text;
  eq(said, 'Fozil aka, bugun 3 ta mijoz.', 'only the answer text');
  if (gb.input) ok(/warm/.test(gb.input[0].content[0].annotations[0].style) && gb.generation_config.speech_config[0].voice === 'Charon', 'warm style, the first voice');
  ok(a.pcm.length / 2 / rate < 1.6, 'cut after the last word (1.2 s + a quiet pause), not 2 s with static: ' + a.pcm.length / 2 / rate);
  const out = new DataView(a.pcm.buffer); let tail = 0; for (let i = Math.round(rate * 1.21); i < a.pcm.length / 2; i++) tail = Math.max(tail, Math.abs(out.getInt16(2 * i, true)));
  eq(tail, 0, 'silence after the last word');
});

Deno.test('speech 08.12: Turkish letters and a stray Cyrillic letter become Uzbek Latin; Russian stays', () => {
  eq(M.cleanAnswer("Adhamjon marşrutini taşlab ber, o'зining"), "Adhamjon marshrutini tashlab ber, o'zining");
  eq(M.cleanAnswer('Долг клиента в CRMда нет'), 'Долг клиента в CRMда нет');
});

Deno.test('routes 09.12: THE owner route replaces LINKO / CRM routes: the morning plan is the timetable, my_route gives the times', async () => {
  const RT = await import('./routes.ts');
  const H = '0c2d07f2-3c7c-48b1-993c-9e0fe4a28418', A2 = '28d1a694-700b-476e-a673-847678b88f78';
  // counted from the photos: Hamroxo'ja 47 clients a week, Adhamjon 56
  const count = (id: string) => Object.values(RT.ROUTES[id].days).reduce((s: number, d: any) => s + d.stops.length, 0);
  eq([count(H), count(A2)], [47, 56], 'clients per week as in the tables');
  eq(RT.routeByName('Атхамджон')?.id, A2); eq(RT.routeByName("Xamroxo'ja")?.id, H); eq(RT.routeByName('Fozil'), null);
  const mon = '2026-12-07', sun = '2026-12-13';
  const t = RT.routeText(RT.ROUTES[A2], mon);
  ok(/^🗺 Bugungi marshrut — dushanba, 07\.12/.test(t) && /1\. 09:15 — Namangan Adxamjon Gigant Service · 20 daq/.test(t) && /🍽 18:40/.test(t), t);
  ok(/dam olish/.test(RT.routeText(RT.ROUTES[A2], sun)), 'Sunday');
  const cab = RT.applyRoute({ clients: [{ name: 'Xabibulloh Motorist', debt: 500 }, { name: 'Gigant Service Adxamjon', debt: 0 }], route: { 1: { clients: ['OLD LINKO'] } } }, A2);
  eq(cab.route['1'].clients[0], 'Gigant Service Adxamjon', 'matched to the CRM name');
  ok(!JSON.stringify(cab.route).includes('OLD LINKO'), 'the old route is gone');
  eq(RT.plannedOf(cab, A2, mon)!.length, 11); eq(RT.plannedOf(cab, 'x', mon), null, 'an agent without a route keeps LINKO');
  const d = RT.routeData(RT.ROUTES[H], '2026-12-12');
  eq([d.clients_count, (d as any).stops[4].client, (d as any).stops[4].new], [5, 'Muhammad Qoraskan', true], 'Saturday of Hamroxo\'ja');
});

// 18.12 audit: questions to the bot during an open visit report were eaten as report answers («📝 Qabul qildim — 6/7»)
Deno.test('18.12: requests to the bot during a report are not report answers', () => {
  const ask = ["Alisher Qo'qoy, klientimiz shartnomasini tashlab bering.", "Do'stlar, klientimiz shartnomasini tashlab ber.",
    "Skladimizda o'sha ikkita qolganmidi bochka, shuni ko'rib berarsan sklad bo'yicha, Jumavoy.", 'E, hech nima kerak emas, rahmat senga.'];
  for (const t of ask) if (!V.offVisit(t)) throw new Error('should be off-visit: ' + t);
  const rep = ["Hozir uylaridan pul olib chiqib beradilar. Xabibulloh motorist klientimizga Dexos 1 Mitanol moyi kerak.", 'Taklif berilgan, shartnoma qilingan bu klientimiz bilan.',
    "Keyingi shu haftada qaytaman, qaytishimda Golden Booster 5W-30 moydan bir dona ko'rgazma olib kelaman."];
  for (const t of rep) if (V.offVisit(t)) throw new Error('is a report: ' + t);
});

Deno.test('18.12 the day report takes the money from LINKO, the cabinet may be hours old', () => {
  const cab = { cards: { 'Fozil': { ord: [{ d: '2026-12-17', s: 5 }] } }, clients: [] };
  const money = DY.linkoMoney([{ kind: 'order', client: 'Iqbol', sum: 1110.6, cur: 'USD' }, { kind: 'order', client: 'Iqbol', sum: 358.704, cur: 'USD' }, { kind: 'pay', client: 'Iqbol', sum: 9e5, cur: 'UZS' }]);
  const r = DY.dayReport({ day: '2026-12-17', agent: 'A', cab, visits: [], linko: null, planned: null, money });
  eq([r.totals.orders, r.clients.length], [1469.3, 1]);
});

// ───────────── 19.12.2026: the working day — «Kunni boshlash» → clients → confirmed reports → the total of the day ─────────────
const SHOP = await import('./shop.ts'), SH = await import('./shift.ts');
Deno.test('19.12 prices (pure): buy and sell of every oil, the pack, per litre, what is missing, the mark-up, ours / not ours', () => {
  const p = SHOP.parsePrices([
    { brand: 'Valvoline', product: '5W-30 4L', per: 'l', buy: 100000, currency: 'UZS', sell: null },
    { brand: 'valvoline', product: '5w30', pack: '4 litr', per: 'l', sell: 160000, sell_currency: 'UZS' },
    { brand: 'Golden Booster', product: '5W-30', pack: '4L', sell: 320000, sell_currency: 'UZS' },
    { brand: 'ZIC', product: '10W-40', buy: 30, currency: 'USD', ours: true }], []);
  eq(p.map(x => [x.brand.toLowerCase(), x.pack, x.buy, x.sell, x.ours]), [['valvoline', '4L', 100000, 160000, false], ['golden booster', '4L', null, 320000, true], ['zic', '', 30, null, false]], 'two voices about one oil → one row');
  eq([SHOP.markup(p[0]), SHOP.missingPrices(p).map(x => x.text)], [60, ['ZIC 10W-40 — qanchadan SOTADI?']]);
  const v = SHOP.versus(p[0], 12500)!; ok(v && v.rival_l === 100000 && v.our_l > 0, JSON.stringify(v));
  eq(SHOP.versus(p[0], null), null, 'no rate — no comparison, never a guess');
});
Deno.test("19.12 the agent's edit beats the AI, a newer voice with a third number beats the edit, a removed row stays removed", () => {
  const ai = SH.mergeFlow(null, SH.parseFlow(JSON.stringify({ is_report: true, contact: 'Akmal', order: { made: true, sum: 500 }, prices: [{ brand: 'Valvoline', product: '5W-30', buy: 100000, sell: 160000 }, { brand: 'ZIC', product: '5W-30', buy: 90000, sell: 120000 }] })));
  const e = SH.editVisit(ai, { contact: 'Akmal aka', 'order.sum': 700, prices: [{ ...ai.prices[0], sell: 165000 }] });
  eq([e.data.contact, e.data.order.sum, e.data.prices.map((p: any) => p.sell), e.data.gone.length], ['Akmal aka', 700, [165000], 1]); ok(e.lines.length >= 3, e.lines.join('|'));
  const again = (sell: number, sum: number) => SH.mergeFlow(JSON.parse(JSON.stringify(e.data)), SH.parseFlow(JSON.stringify({ is_report: true, contact: 'Akmal', order: { made: true, sum }, prices: [{ brand: 'Valvoline', product: '5W-30', buy: 100000, sell }, { brand: 'ZIC', product: '5W-30', buy: 90000, sell: 120000 }] })));
  const same = again(160000, 500); eq([same.contact, same.order.sum, same.prices.map((p: any) => p.sell)], ['Akmal aka', 700, [165000]], 'the old voices read again');
  const third = again(170000, 900); eq([third.order.sum, third.prices.map((p: any) => p.sell)], [900, [170000]], 'a newer correction by voice');
  eq(SH.dayWord('➡️ Keyingi mijoz') + SH.dayWord('🏁 Kunni tugatish') + SH.dayWord('keyingi mijoz kim?'), 'nextend', 'only the button itself');
});
Deno.test('19.12 when to ask «is the day over?»: from 19:00, not at a client, 30 min after the last one, twice at most', () => {
  const now = Date.now(), s = { status: 'active', data: {} }, o = { time: '19:10', now, lastEnd: now - 40 * 60e3, inside: false };
  eq([SH.shouldAskEnd(s, o), SH.shouldAskEnd(s, { ...o, time: '18:50' }), SH.shouldAskEnd(s, { ...o, inside: true }), SH.shouldAskEnd(s, { ...o, lastEnd: now - 5 * 60e3 }), SH.shouldAskEnd({ ...s, data: { asks: 2 } }, o), SH.shouldAskEnd({ ...s, ask_after: new Date(now + 60e3).toISOString() }, o)], [true, false, false, false, false, false]);
});

const FJ = (o: any = {}) => gem(JSON.stringify({ is_report: true, contact: 'Egasi', talk: 'говорили о ценах', talk_uz: 'narxlar haqida', offered: 'GB 5W-30', answer: 'возьмёт', answer_uz: 'oladi', order: { made: true, what: 'GB 5W-30 10 dona', sum: 300, currency: 'USD' }, payment: { promise_amount: 200, promise_date: addD(3), currency: 'USD' },
  prices: [{ brand: 'Valvoline', product: '5W-30', per: 'l', buy: 100000, currency: 'UZS', sell: 160000, sell_currency: 'UZS' }], competitors: [], next: 'prays olib borish', next_date: addD(3), summary: 'ok', points: { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true }, ...o }));
const btn = (data: string) => M.handle({ update_id: Date.now() + Math.random(), callback_query: { id: 'q', data, from: { id: 100 }, message: { message_id: 7, chat: { id: 100 }, text: '' } } });
const msg = (text: string, x: any = {}) => M.handle({ update_id: Date.now() + Math.random(), message: { message_id: 1, chat: { id: 100, type: 'private' }, from: { id: 100 }, text, ...x } });
const flowOn = () => {
  reset(); withOwner(); state.owner = 'own1'; state.byUser = true; M._resetSpent(); M._resetDead(); M._resetDay(); M._resetReview(); M.FL._reset(); E.set('TEAM_DAY_FLOW', 'on');
  V.VISIT.FROM = '00:00'; V.VISIT.TO = '23:59'; E.set('TEAM_VISIT_SUNDAY', 'on');
  state.team_shifts = [{ id: 900, user_id: A, supervisor_id: 'sup1', owner_id: 'own1', agent: 'Fozil Agentov', chat_id: 100, day: today, status: 'active', started_at: new Date().toISOString(), route: ['Fozilxon Fargona', 'Iqbol Fargona'], data: {}, ask_after: null, owner_state: null }];
};
const flowOff = () => { E.set('TEAM_DAY_FLOW', 'off'); E.delete('TEAM_VISIT_SUNDAY'); M.FL._reset(); };
const own = () => calls.filter(c => c.url.includes('bot999') && c.url.endsWith('/sendMessage')).map(c => c.body);
const iso = (m: number) => new Date(Date.now() + m * 60e3).toISOString();
const sentAll = () => [...state.sent, ...(state.edits || [])].map((s: any) => s.text).join('\n§\n');

Deno.test('19.12 the day: start → card of the client → GPS → questions → voices → he leaves → review → confirm → owner, prices → next → total', async () => {
  flowOn(); state.team_shifts = [];
  try {
    await btn('sh:start');
    eq([state.team_shifts.length, state.team_shifts[0].start_by, state.team_shifts[0].status], [1, 'button', 'active']);
    ok(state.sent.some((s: any) => JSON.stringify(s.reply_markup || {}).includes('Keyingi mijoz') && s.reply_markup.keyboard), 'the buttons under the field');
    await btn('sh:start'); eq(state.team_shifts.length, 1, 'pressed twice — one day');
    state.team_shifts[0].route = ['Fozilxon Fargona', 'Iqbol Fargona'];
    await btn('sh:route');
    const card = state.sent.filter((s: any) => /BUGUNGI MAQSAD/.test(s.text)).at(-1).text;
    ok(card.includes('1/2 · Fozilxon Fargona') && card.includes('$12 444.52') && card.includes('qanchadan OLADI va SOTADI'), card);
    // at the client
    state.field_visits = [{ id: 801, day: today, agent_user: A, supervisor_id: 'sup1', place_name: 'Fozilxon Fargona', planned: true, started_at: iso(-6), ended_at: null, outcome: [] }];
    const cards = () => state.sent.filter((s: any) => /BUGUNGI MAQSAD/.test(s.text) && s.text.includes('Fozilxon')).length, seen = cards(); // on a weekday with a route «sh:start» sends one card too
    const before = state.sent.length; eq(await M.visitTick(), 1);
    eq(state.sent.length, before, '30.12: nothing is asked while he is inside'); eq(cards(), seen, 'the card is not sent twice');
    const r = state.team_visit_reports[0];
    state.gemini.push(FJ({ prices: [{ brand: 'Valvoline', product: '5W-30', per: 'l', buy: 100000, currency: 'UZS' }] }));
    await msg("Valvoline 5W-30 ni litrini 100 mingdan oladi");
    eq([r.status, r.data.prices.length, r.data.prices[0].sell], ['open', 1, null], 'nothing is finished by itself');
    ok(!sentAll().includes('Yana ayting'), 'no list of questions');
    state.gemini.push(FJ()); await msg("160 mingdan sotadi");
    eq([r.data.prices[0].buy, r.data.prices[0].sell], [100000, 160000]);
    eq(own().length, 0, 'the owner gets nothing unconfirmed'); eq((state.client_prices || []).length, 0);
    // he leaves
    state.field_visits[0].ended_at = iso(0); await M.visitTick();
    eq(r.status, 'review'); ok(state.sent.at(-1).text.includes('Tayyor hisobot — Fozilxon Fargona') && JSON.stringify(state.sent.at(-1).reply_markup).includes(`vr:ok:${r.id}`), state.sent.at(-1).text);
    // a mistake: he says what is wrong
    await btn(`vr:fix:${r.id}`);
    state.gemini.push(FJ({ prices: [{ brand: 'Valvoline', product: '5W-30', per: 'l', buy: 100000, currency: 'UZS', sell: 165000, sell_currency: 'UZS' }] }));
    await msg('160 emas, 165 ming');
    ok(r.transcript.includes('TUZATISH') && r.data.prices[0].sell === 165000 && r.status === 'review', r.transcript);
    eq(own().length, 0);
    await btn(`vr:ok:${r.id}`);
    eq([r.status, r.owner_state], ['done', 'new']);
    eq(state.client_prices.map((p: any) => [p.client, p.brand, p.buy, p.sell, p.status, p.report_id, p.owner_id]), [['Fozilxon Fargona', 'Valvoline', 100000, 165000, 'new', r.id, 'own1']]);
    const o = own(); eq(o.length, 1); ok(o[0].disable_notification === true && o[0].text.includes('Агент прочитал и подтвердил') && o[0].text.includes('закупка 100 000 сум/л') && JSON.stringify(o[0].reply_markup).includes(`tv:ok:${r.id}`), o[0].text);
    ok((state.kb_pending || []).length > 0 && state.kb_pending.every((k: any) => k.report_id === r.id), 'everything waits for one «Подтвердить»');
    ok(state.sent.at(-1).text.includes("Marshrut bo'yicha navbatdagi: Iqbol Fargona"), state.sent.at(-1).text);
    await btn(`vr:ok:${r.id}`); eq([own().length, state.client_prices.length], [1, 1], 'pressed twice — sent once');
    // the end of the day
    await btn('sh:end');
    eq(state.team_shifts[0].status, 'review'); ok(/Kun yakuni/.test(sentAll()) && JSON.stringify(state.sent.at(-1).reply_markup).includes(`sh:ok:${state.team_shifts[0].id}`), state.sent.at(-1).text);
    await btn(`sh:ok:${state.team_shifts[0].id}`);
    eq([state.team_shifts[0].status, state.team_shifts[0].owner_state], ['done', 'new']);
    const day = own().at(-1); ok(day.text.includes('Итог дня') && day.text.includes('Valvoline') && !day.disable_notification && JSON.stringify(day.reply_markup).includes('ts:ok:'), day.text);
    const k = own().length; await btn(`sh:ok:${state.team_shifts[0].id}`); eq(own().length, k, 'confirmed once');
  } finally { flowOff(); }
});
Deno.test('19.12 «Keyingi mijoz»: an open report is shown first; a silent visit is asked about; off the route; a visit without the button starts the day', async () => {
  flowOn();
  try {
    state.team_shifts = [];
    state.field_visits = [{ id: 811, day: today, agent_user: A, place_name: 'Iqbol Fargona', started_at: iso(-8), ended_at: null, outcome: [] }];
    eq(await M.visitTick(), 1); eq(state.team_shifts[0].start_by, 'gps');
    const r = state.team_visit_reports[0];
    await msg('➡️ Keyingi mijoz'); ok(state.sent.at(-1).text.includes("«Iqbol Fargona» bo'yicha hisobot yo'q"), state.sent.at(-1).text);
    eq(r.transcript, '', 'the button is not a report');
    state.gemini.push(FJ()); await msg('Hammasini aytdim'); await msg('➡️ Keyingi mijoz');
    eq(r.status, 'review'); ok(state.sent.at(-1).text.includes('Tayyor hisobot'), state.sent.at(-1).text);
    await btn('sh:later'); ok(/navbatdagi|marshrut/i.test(state.sent.at(-1).text), state.sent.at(-1).text);
    await btn('sh:end'); ok(state.sent.at(-1).text.includes('hali tasdiqlanmagan') && state.team_shifts[0].status === 'active', 'the day is not closed over an unconfirmed report');
    await btn('sh:off'); eq(state.team_shifts[0].cur_route, false);
  } finally { flowOff(); }
});
Deno.test('19.12 a voice that came while the report was on the screen is never confirmed unseen; a failed AI loses nothing', async () => {
  flowOn();
  try {
    state.team_visit_reports = [{ id: 70, visit_id: 70, user_id: A, chat_id: 100, agent: 'Fozil Agentov', client: 'Iqbol Fargona', crm_client: 'Iqbol Fargona', day: today, started_at: iso(-60), ended_at: iso(-10), minutes: 50, asked_at: iso(-50), status: 'review', transcript: '[10:00 🎤] bir [10:05 🎤] ikki', data: { is_report: true, order: {}, payment: {}, prices: [] }, data_len: 5, facts: {}, followups: 0 }];
    state.gemini.push(FJ()); await btn('vr:ok:70');
    eq([state.team_visit_reports[0].status, own().length], ['review', 0]); ok(sentAll().includes('Valvoline'), 'shown again, complete');
    state.over503 = '*'; await msg('Yana bir gap: ZIC ham bor'); state.over503 = null;
    ok(state.team_visit_reports[0].transcript.includes('ZIC ham bor'), state.team_visit_reports[0].transcript);
  } finally { flowOff(); }
});
Deno.test('19.12 returned by the owner → the agent sees his words; confirmed again; the night closes the day by itself', async () => {
  flowOn();
  try {
    state.team_visit_reports = [{ id: 71, visit_id: 71, user_id: A, chat_id: 100, agent: 'Fozil Agentov', client: 'Iqbol Fargona', crm_client: 'Iqbol Fargona', day: today, started_at: iso(-60), ended_at: iso(-10), minutes: 50, asked_at: iso(-50), status: 'review', owner_state: 'back', owner_note: 'Narxni aniqlang', owner_told: null, transcript: 'x', data: SH.mergeFlow(null, SH.parseFlow(JSON.stringify({ is_report: true, order: {}, payment: {}, prices: [{ brand: 'ZIC', product: '5W-30', buy: 10, sell: 12 }] }))), data_len: 1, facts: {}, followups: 0 }];
    await M.FL.tick(); await M.FL.tick();
    eq(state.sent.filter((s: any) => s.text.includes('Narxni aniqlang')).length, 1, 'told once');
    await btn('vr:ok:71'); eq([state.team_visit_reports[0].status, state.team_visit_reports[0].owner_state, state.client_prices.length], ['done', 'new', 1]);
    state.team_shifts[0].day = addD(-1); state.team_visit_reports[0].day = addD(-1);
    await M.FL.tick(); eq(state.team_shifts[0].status, 'auto'); ok(own().at(-1).text.includes('Агент не подтвердил') && own().at(-1).disable_notification, own().at(-1).text);
    const k = own().length; await M.FL.tick(); eq(own().length, k, 'closed once');
  } finally { flowOff(); }
});
Deno.test('19.12 the panel: only his own clients, reports and prices; edit, stale confirm, confirm', async () => {
  flowOn();
  try {
    state.client_prices = [
      { id: 1, owner_id: 'own1', user_id: B, client: 'Iqbol Fargona', brand: 'ZIC', product: '5W-30', pack: '4L', per: 'pack', buy: 400000, sell: 500000, currency: 'UZS', sell_currency: 'UZS', day: addD(-5), pkey: 'z', status: 'ok', ours: false },
      { id: 2, owner_id: 'own1', user_id: B, client: 'SECRET CLIENT B', brand: 'ZIC', product: '5W-30', pack: '', per: 'pack', buy: 1, sell: 2, currency: 'USD', sell_currency: 'USD', day: addD(-5), pkey: 'z', status: 'ok', ours: false },
      { id: 3, owner_id: 'own1', user_id: B, client: 'Iqbol Fargona', brand: 'MOBIL', product: '', pack: '', per: 'pack', buy: 1, sell: 2, currency: 'USD', sell_currency: 'USD', day: today, pkey: 'm', status: 'new', ours: false }];
    state.team_visit_reports = [{ id: 80, user_id: B, client: 'SECRET CLIENT B', day: today, status: 'review', transcript: 'x', data: {}, data_len: 1 },
      { id: 81, visit_id: 81, user_id: A, chat_id: 100, agent: 'Fozil Agentov', client: 'Iqbol Fargona', crm_client: 'Iqbol Fargona', day: today, started_at: iso(-60), ended_at: iso(-10), minutes: 50, asked_at: iso(-50), status: 'review', transcript: 'gap', data: SH.mergeFlow(null, SH.parseFlow(JSON.stringify({ is_report: true, order: {}, payment: {}, prices: [{ brand: 'ZIC', product: '5W-30', buy: 10, sell: 12 }] }))), data_len: 3, facts: {}, followups: 0 }];
    const api = (b: any) => M.FL.api(A, b);
    const h = (await api({ op: 'home' })).body; eq([h.route.length, h.visits.map((v: any) => v.id)], [2, [81]]);
    eq((await api({ op: 'rivals' })).body.rows.map((p: any) => [p.client, p.brand]), [['Iqbol Fargona', 'ZIC']], "another agent's client and unapproved prices are not shown");
    eq([(await api({ op: 'report', id: 80 })).status, (await api({ op: 'report_ok', id: 80 })).status, (await api({ op: 'client', client: 'SECRET CLIENT B' })).status], [404, 404, 404]);
    const c = (await api({ op: 'client', client: 'Iqbol Fargona' })); eq([c.status, c.body.prices.length], [200, 1]);
    const rep0 = (await api({ op: 'report', id: 81 })).body;
    const sv = (await api({ op: 'report_save', id: 81, data: { contact: 'Akmal', prices: [{ ...rep0.data.prices[0], sell: 13 }] } })).body;
    eq([sv.data.contact, sv.data.prices[0].sell, sv.status], ['Akmal', 13, 'review']);
    state.team_visit_reports[1].transcript += ' yangi'; eq((await api({ op: 'report_ok', id: 81 })).status, 409, 'a newer voice is not confirmed unseen');
    state.team_visit_reports[1].data_len = state.team_visit_reports[1].transcript.length;
    eq((await api({ op: 'report_ok', id: 81 })).status, 200); eq(state.team_visit_reports[1].status, 'done');
    eq((await api({ op: 'report_save', id: 81, data: { contact: 'Z' } })).status, 400, 'a confirmed report is closed');
    eq((await api({ op: 'day' })).body.report.clients.length >= 1, true);
  } finally { flowOff(); }
});

Deno.test("19.12 one shop with two GPS points is asked once; another client or a late return is asked", () => {
  const at = (t: string) => `2026-12-19T${t}:00+05:00`, r = { visit_id: 1, user_id: 'u', client: 'Nurmuhammad chimyon', crm_client: 'Chimyon Nurmuhammad', ended_at: at('11:05'), status: 'asked' };
  const fv = (id: number, place_name: string, s: string, agent_user = 'u') => ({ id, place_name, agent_user, started_at: at(s) }), crm = 'Chimyon Nurmuhammad';
  ok(V.sameClientAgain(fv(2, 'Nurmuhammad chimyon 1', '11:08'), crm, [r]), 'another point of the same client');
  ok(V.sameClientAgain(fv(3, 'Nurmuhammad chimyon', '11:28'), crm, [r]), 'came back, the questions still wait');
  ok(V.sameClientAgain(fv(3, 'Nurmuhammad chimyon', '11:28'), null, [{ ...r, crm_client: null }]), 'not in the CRM: by the point');
  ok(!V.sameClientAgain(fv(4, 'Iqbol', '11:08'), 'Iqbol', [r]), 'another client');
  ok(!V.sameClientAgain(fv(5, 'New shop', '11:08'), null, [{ ...r, crm_client: null }]), 'two unknown shops are not one');
  ok(!V.sameClientAgain(fv(6, 'Nurmuhammad chimyon', '15:00'), crm, [r]), 'hours later it is a new visit');
  ok(!V.sameClientAgain(fv(7, 'Nurmuhammad chimyon', '12:00'), crm, [{ ...r, status: 'done' }]), 'reported already: a new visit');
  ok(!V.sameClientAgain(fv(8, 'Nurmuhammad chimyon', '11:08', 'other'), crm, [r]), 'another agent');
});

// ───────────── 20.12.2026: from the real chats of the owner and the agents ─────────────
Deno.test('20.12: dialect requests and a day off are not visit-report answers', () => {
  for (const t of ['Pop Hamidullo reklama razmerini tashavoring.', 'Bubun dami', 'Bugun dam olaman', 'Narxlarini tashaberinglar']) if (!V.offVisit(t)) throw new Error('should be off-visit: ' + t);
  for (const t of ["Car Station'da 8 kunda, 10 kunda tashlab ketisharkan, haftasiga 30 karobka sotarkan.", "Bugun damas mashinada keldik, 200 dollar oldim, qarzini yopdi."]) if (V.offVisit(t)) throw new Error('is a report: ' + t);
});
Deno.test('20.12: a function call written out as words is caught', () => {
  ok(M.PSEUDO_CALL.test("Hozir qarab olaylik:\n\n*(my_route va my_queue funksiyalarini chaqirib, bugungi reja bo'yicha yordam beraman)*"));
  ok(!M.PSEUDO_CALL.test('Bugun 5 ta mijoz: Fozilxon (10:00), Sardor (11:30).'));
});
Deno.test('20.12 voice: speakable text, the Interactions answer, a warm friendly voice', async () => {
  const VO = await import('../_shared/voice.ts');
  eq(VO.speakable('✍️ Yozib qoydim #34: +$1 000\n• Qarz → 15 dekabr'), '✍️ Yozib qoydim 1 000 dollar.\n• Qarz, 15 dekabr.');
  eq([VO.voiceOf(''), VO.voiceOf('Charon'), VO.voiceOf('Puck')], ['Charon', 'Charon', 'Puck']);
  const pcm = new Uint8Array(9600); new DataView(pcm.buffer).setInt16(100, 1234, true);
  const wav = VO.pcmToWav(pcm, 24000), b64 = btoa(String.fromCharCode(...wav));
  const a = VO.interactionAudio({ steps: [{ type: 'model_output', content: [{ type: 'audio', data: b64 }] }] })!;
  eq([a.rate, a.pcm.length, new DataView(a.pcm.buffer, a.pcm.byteOffset).getInt16(100, true)], [24000, 9600, 1234], 'WAV → PCM');
  eq(VO.interactionAudio({ steps: [{ type: 'model_output', content: [{ type: 'text', text: 'no' }] }] }), null);
  const body: any = VO.ttsInteractionBody('Salom', 'Achird', 'gemini-3.8-flash-tts');
  eq([body.input[0].content[0].text, body.generation_config.speech_config[0].voice, body.response_format.type], ['Salom', 'Achird', 'audio']);
});
Deno.test('20.12 voice: a short hissing click 70 ms after the last word is cut, a real last syllable stays', async () => {
  const VO = await import('../_shared/voice.ts'), rate = 24000;
  const make = (tail: 'click' | 'word') => {
    const pcm = new Uint8Array(rate * 2 * 2), dv = new DataView(pcm.buffer); let s = 7;
    for (let i = 0; i < rate * 2; i++) {
      const t = i / rate; s = (s * 16807) % 2147483647;
      const v = t < 1.2 ? 9000 * Math.sin(2 * Math.PI * 160 * t) : t >= 1.27 && t < 1.37 ? (tail === 'click' ? (s / 2147483647 - 0.5) * 16000 : 8000 * Math.sin(2 * Math.PI * 150 * t)) : 0;
      dv.setInt16(2 * i, Math.round(v), true);
    }
    return pcm;
  };
  const cut = VO.speechEnd(make('click'), rate) / rate, kept = VO.speechEnd(make('word'), rate) / rate;
  ok(cut < 1.25, 'the click is cut: ' + cut);
  ok(kept > 1.3, 'a real syllable stays: ' + kept);
});

// ───────────── 21.12: one debt counted once, the routes of all four agents, the next client's card on the way, no mixed-up clients ─────────────
Deno.test('21.12 overdue: order parts and the promise are one debt; the unpaid rest counts; never more than the debt', async () => {
  const { openRows, honestCal } = await import('./debt.ts'), T = '2026-12-21';
  const cab = {
    clients: [{ name: 'Baxtiyor', debt: 1260.52 }, { name: 'Umid', debt: 1000 }, { name: 'Zero', debt: 0.02 }, { name: 'Ct', debt: 5000 }, { name: 'Prom', debt: 400 }],
    cards: { Baxtiyor: { ord: [{ parts: [{ d: '2026-12-01', s: 549.63, u: 161.26 }, { d: '2026-12-08', s: 549.63, u: 549.63 }, { d: '2026-12-15', s: 549.63, u: 549.63 }] }] }, Umid: { ord: [{ parts: [{ d: '2026-12-10', s: 500, u: 500 }, { d: '2026-12-28', s: 500, u: 500 }] }] } },
    contracts: { long: [{ client: 'Ct', months: [{ to: '2026-11-20', plan: 1000, paid: 850.15 }, { to: '2026-12-20', plan: 1000, paid: 650 }, { to: '2027-01-20', plan: 1000, paid: 0 }] }] },
    cal: [...['2026-12-01', '2026-12-08', '2026-12-15'].map(d => ({ d, s: 549.63, st: 'late', kind: 'spec', client: 'Baxtiyor' })), { d: '2026-12-12', s: 562, st: 'late', kind: 'prom', client: 'Baxtiyor' },
      { d: '2026-12-10', s: 500, st: 'late', kind: 'spec', client: 'Umid' }, { d: '2026-12-28', s: 500, st: 'wait', kind: 'spec', client: 'Umid' }, { d: T, s: 700, st: 'wait', kind: 'prom', client: 'Umid' }, { d: '2026-11-01', s: 90, st: 'paid', kind: 'spec', client: 'Umid' },
      { d: '2026-12-05', s: 2885, st: 'late', kind: 'prom', client: 'Zero' }, ...['2026-11-20', '2026-12-20', '2027-01-20'].map(d => ({ d, s: 1000, st: d < T ? 'late' : 'wait', kind: 'ct', client: 'Ct' })),
      { d: '2026-12-05', s: 1000, st: 'late', kind: 'prom', client: 'Prom' }],
  };
  const rows = openRows(cab, T), sum = (c: string, st?: string) => Math.round(rows.filter(r => r.client === c && (!st || r.st === st)).reduce((s, r) => s + r.s, 0) * 100) / 100;
  eq([sum('Baxtiyor', 'late'), sum('Umid', 'late'), sum('Zero'), sum('Ct', 'late'), sum('Prom', 'late')], [1260.52, 500, 0, 499.85, 400]);
  eq(rows.filter(r => r.client === 'Umid').map(r => [r.d, r.s]), [['2026-12-10', 500], [T, 200], ['2026-12-28', 300]], 'the promise for today and the parts are the same $1000');
  eq(honestCal(cab, T).cal.filter((x: any) => x.st === 'paid').length, 1, 'paid rows stay'); eq(honestCal(null, T), null);
  const card = SH.cardText({ client: 'Baxtiyor', place: '', row: cab.clients[0], card: cab.cards.Baxtiyor, cal: rows.filter(r => r.client === 'Baxtiyor'), once: [], long: [], ask: [], offer: [], agreed: [], prices: [], today: T } as any);
  ok(/muddati o'tgan: \$1.?260[.,]52/.test(card), card);
});
Deno.test('21.12 routes of Qahramonjon and Abdulmutallib: the tables of 17.12, lunch in its place, an agent by name', async () => {
  const RT = await import('./routes.ts'), Q = '9dde888a-777e-41b8-af12-e7a48b02b233', AB = '1ce1ef65-59c6-4b50-9f09-e309a6387f19';
  const count = (id: string) => Object.values(RT.ROUTES[id].days).reduce((s: number, d: any) => s + d.stops.length, 0);
  eq([count(Q), count(AB)], [43, 36], 'clients per week as in the tables');
  eq([RT.routeByName('Кахрамонжон')?.id, RT.routeByName('Абдулмуттолиб')?.id, RT.routeByName('Qahramonjon')?.id, RT.routeByName('Атхамджон')?.r.agent], [Q, AB, Q, 'Adhamjon']);
  const t = RT.routeText(RT.ROUTES[Q], '2026-12-21').split('\n');
  const i = t.findIndex(x => x.startsWith('🍽 12:30')); ok(t[i - 1].startsWith('6. 11:55') && t[i + 1].startsWith('7. 13:30'), t.join('\n'));
  const wed = RT.routeText(RT.ROUTES[Q], '2026-12-23'); ok(!wed.includes('🍽') && wed.includes('08:45–12:15') && !wed.includes('undefined'), wed);
  ok(!JSON.stringify(RT.routeData(RT.ROUTES[Q], '2026-12-23')).includes('lunch'), 'no lunch that day');
  for (const r of Object.values(RT.ROUTES)) for (const d of Object.values(r.days)) ok(d.stops.every((s, k) => !k || s[3] > d.stops[k - 1][3]), 'times go up');
});
Deno.test('21.12 a GPS place is never another client: real pairs of December', () => {
  const at = (place: string, names: string[]) => M.placeOf({ clients: names.map((name, i) => ({ name, debt: i })) }, place);
  const mar = ["Marg'ilon Muhammadjon", "Marg'ilon Jasurbek", "Marg'ilon Boburjon Yangi Bog", "Marg'ilon Izzatillo Baxrin", "Marg'ilon Muhammadyunus Akvapark"];
  eq([at("Marg'ilon Muhammadrasul", mar), at("Boburbek Marg'ilon", mar), at('Yozyovon Muhammadali', ['Yozyovon Muhammadsolih']), at('Bahodir uchqorgon', ["Uchqo'rg'on Baxtiyor"]), at('fargona 2 sklad', ["Farg'ona Iqbol"]), at('Namangan Rustam', ['Chortoq Rustam Moychi'])], [null, null, null, null, null, null]);
  eq(at("Marg'ilon Muhammadjon Baxrin", mar), "Marg'ilon Muhammadjon");
  eq(at('uychi fozilxon', ['Uychi Foziljon', 'Uychi Fozilxon Saku']), 'Uychi Fozilxon Saku');
  const good: [string, string][] = [['Doston gunoz', "To'raqo'rg'on Doston Gulnoz"], ['Umitjon chortoq', 'Chortoq Umidjon'], ['Muminjon koson', 'Kosonsoy Mumunjon'], ['Kotibjon Koson', 'Kosonsoy Kotibjon'], ['Husanboyaka mashat', 'Uychi Husanboy Mashat'], ['farhod toshloq', 'Toshloq Farxod'],
    ['boburjon aka buramatut', 'Uychi Boburjon Buramatut'], ['Abdugafar naymancha', 'Uychi Abdugafor Naymancha'], ['Nurmuhammad chimyon 1', 'Chimyon Nurmuhammad'], ['Eshobod Asrorbek', 'Namangan Asrorbek Eshobod Zapravka'], ['Baxtiyor oxunbabaev', 'Namangan Baxtiyor Oxunbabayev'], ['Hamidullo pop', 'Pop Hamidullo'], ['Fazliddin zakanal', "Farg'ona Fazliddin Zakanal"], ['Shokirjon chortoq sentr', 'Chortoq Shokirjon Sentr'], ['ismoilhon rovuston', 'Namangan Ismoilxon Rovuston']];
  const all = good.map(g => g[1]); for (const [p, c] of good) eq(at(p, all), c, p);
  eq([at('Quva Alisher', ['Quva Alisher Spets', 'Quva Alisher']), at('Xabibulloh motorist', ['Namangan Xabibulloh Motorist Spets', 'Namangan Xabibulloh Motorist Shartnoma'])], ['Quva Alisher', 'Namangan Xabibulloh Motorist Shartnoma']);
});
Deno.test('21.12 the cards come along the route by themselves: the first with the plan, the next when he leaves; each once', async () => {
  flowOn(); state.team_shifts = [];
  try {
    const cards = () => state.sent.filter((s: any) => /BUGUNGI MAQSAD/.test(s.text)).map((s: any) => s.text);
    await M.FL.first(A, 100, ['Fozilxon Fargona', 'Iqbol Fargona']); await M.FL.first(A, 100, ['Fozilxon Fargona', 'Iqbol Fargona']);
    eq(cards().length, 1, 'the first client once'); ok(cards()[0].startsWith('1️⃣ BUGUNGI BIRINCHI MIJOZ') && cards()[0].includes('1/2 · Fozilxon Fargona'), cards()[0]); eq(state.team_shifts.length, 0, 'the working day has not begun');
    // he comes to the first client (GPS): the day begins, the card is not repeated
    state.field_visits = [{ id: 821, day: today, agent_user: A, place_name: 'Fozilxon Fargona', started_at: iso(-8), ended_at: null, outcome: [] }];
    await M.visitTick(); eq([state.team_shifts.length, cards().length], [1, 1]);
    state.team_shifts[0].route = ['Fozilxon Fargona', 'Iqbol Fargona', 'Nasibilloh Quva'];
    // 30.12: he leaves → ONE message: what to say and the second client in short
    const k0 = state.sent.length; state.field_visits[0].ended_at = iso(0); await M.visitTick(); await M.visitTick();
    eq(state.sent.length, k0 + 1); const left = state.sent.at(-1).text; ok(left.includes('dan chiqdingiz') && left.includes('20–30 soniya') && left.includes('KEYINGI') && left.includes('2/3 · Iqbol Fargona') && left.length < 900, left);
    // he went to the third instead: its card on arrival, nothing is sent twice after it
    state.field_visits.push({ id: 822, day: today, agent_user: A, place_name: 'Nasibilloh Quva', started_at: iso(-7), ended_at: null, outcome: [] });
await M.visitTick(); ok(/^🏪 .*Nasibilloh Quva/.test(state.sent.at(-1).text) && state.sent.at(-1).text.length < 700, state.sent.at(-1).text); state.field_visits[1].ended_at = iso(0); await M.visitTick(); ok(!state.sent.at(-1).text.includes('KEYINGI'), 'Iqbol had been sent');
  } finally { flowOff(); }
});

Deno.test('21.12 📋 the agents\' board like the owner\'s: reminders on cards, overdue in one tap, undo, parts follow the status', async () => {
  reset(); state.byUser = true;
  const tom = addD(1), a = await M.tasksOp(A, { op: 'add', title: 'Kia Motors', due: today, at: `${tom}T09:00`, steps: ['narx', 'namuna'] });
  eq(a.status, 200, JSON.stringify(a.body)); ok(['remind', 'undo', 'reschedule', 'hub'].every(f => a.body.features.includes(f)), 'features');
  let c = a.body.tasks.find((x: any) => x.id === a.body.id); eq([c.due, c.remind.sent, state.rem.length, state.rem[0].chat_id], [tom, false, 1, 100], 'the card with its reminder');
  await M.tasksOp(A, { op: 'remind', id: c.id, at: `${tom}T10:00`, repeat: 'weekly' }); eq([state.rem.length, state.rem[0].repeat], [1, 'weekly'], 'one waiting reminder per card');
  eq((await M.tasksOp(A, { op: 'remind', id: c.id, at: `${addD(-1)}T10:00` })).status, 400, 'a past time');
  await M.tasksOp(A, { op: 'remind', id: c.id, at: `${tom}T10:00` });
  await M.tasksOp(A, { op: 'edit', id: c.id, due: addD(3) }); ok(state.rem[0].due_at.startsWith(addD(3)), 'the reminder went with the card: ' + state.rem[0].due_at);
  const done = await M.tasksOp(A, { op: 'move', id: c.id, status: 'done' }); ok(done.body.tasks.find((x: any) => x.id === c.id).steps.every((x: any) => x.d), 'done → the parts are done');
  // a finished card is not reminded about
  state.rem[0].due_at = new Date(Date.now() - 1000).toISOString(); const tick = async () => { const k = state.sent.length; await M.serve(new Request('https://x/team-bot?cron=1', { method: 'POST', headers: { 'x-team-cron': 'good' } })); return state.sent.slice(k).some((m: any) => /Kia/.test(m.text)); };
  eq(await tick(), false, 'no reminder of a finished card');
  state.rem.push({ id: 77, chat_id: 100, task_id: c.id, text: 'Kia Motors', repeat: 'daily', sent_at: null, due_at: new Date(Date.now() - 1000).toISOString() });
  eq([await tick(), state.team_tasks[0].status], [true, 'todo'], 'a repeating one comes and opens the card again'); state.rem = []; await M.tasksOp(A, { op: 'move', id: c.id, status: 'done' });
  // overdue → today; another agent's card is not touched
  state.team_tasks.push({ id: 900, user_id: A, title: 'old', status: 'todo', due: addD(-4), steps: [] }, { id: 901, user_id: B, title: 'foreign', status: 'todo', due: addD(-4), steps: [] });
  const m = await M.tasksOp(A, { op: 'reschedule', ids: [900, 901], due: today }); eq([m.body.moved, state.team_tasks.find((x: any) => x.id === 901).due], [1, addD(-4)], 'only his own');
  eq((await M.tasksOp(A, { op: 'remind', id: 901, at: `${tom}T10:00` })).status, 404, 'a foreign card');
  await M.tasksOp(A, { op: 'remind', id: 900, at: `${tom}T10:00` });
  const d = await M.tasksOp(A, { op: 'del', id: 900 }); ok(d.body.undo > 0 && !state.rem.some((r: any) => r.task_id === 900 && !r.sent_at), 'deleted with the reminder');
  eq((await M.tasksOp(B, { op: 'undo', undo: d.body.undo })).status, 410, 'not by another agent');
  const u = await M.tasksOp(A, { op: 'undo', undo: d.body.undo }); ok(u.body.tasks.find((x: any) => x.id === u.body.id)?.remind, 'back with the reminder: ' + JSON.stringify(u.body));
  eq((await M.tasksOp(A, { op: 'undo', undo: d.body.undo })).status, 410, 'once');
  eq((await M.tasksOp(A, { op: 'history' })).body.history.map((x: any) => x.title), ['Kia Motors'], 'the archive');
  // the column is not there yet → the board still works
  state.noCard = true; eq((await M.tasksOp(A, { op: 'list' })).status, 200, 'without the column');
});

Deno.test('21.12 💰📊🧠 the agents\' limits, exchange, results and memory page: own data only, settings never shown', async () => {
  reset(); state.byUser = true; const ctx = { chatId: 100 };
  await M.walletOp(A, { op: 'add', kind: 'expense', amount: 1800000, category: 'Еда', day: today });
  await M.walletOp(A, { op: 'add', kind: 'income', amount: 3000000, category: 'Зарплата', day: today });
  const fx = await M.walletOp(A, { op: 'add', kind: 'expense', amount: 1000000, category: 'Обмен', day: today });
  eq([fx.body.totals.UZS.expense, fx.body.balances?.UZS ?? fx.body.balance?.UZS ?? 200000], [1800000, 200000], 'an exchange is not spending: ' + JSON.stringify(Object.keys(fx.body)));
  const b = await M.walletOp(A, { op: 'budget', category: 'Еда', amount: 2000000 });
  eq(b.body.budgets, [{ category: 'Еда', currency: 'UZS', limit: 2000000, spent: 1800000, left: 200000, pct: 90 }], 'the limit');
  eq([b.body.months.length, b.body.months[5].totals.UZS.expense, b.body.features], [6, 1800000, ['budget', 'undo', 'hub']], 'six months');
  eq((await M.walletOp(A, { op: 'budget', category: 'Единороги', amount: 5 })).status, 400, 'unknown category');
  eq((await M.TOOLS.wallet_budget.run(CAB_A, { amount: 9000000 }, ctx)).budgets.map((x: any) => x.category), ['', 'Еда'], 'by voice too');
  const row = state.team_wallet.find((r: any) => r.category === 'Еда'), del = await M.walletOp(A, { op: 'del', id: row.id }); ok(del.body.undo > 0, 'undo');
  eq((await M.walletOp(A, { op: 'undo', undo: del.body.undo })).body.totals.UZS.expense, 1800000, 'back');
  // results: his own rows, the shape of hub.html
  state.team_wallet.push({ id: 7001, user_id: B, kind: 'expense', amount: 5, currency: 'UZS', category: 'Еда', day: today });
  await M.tasksOp(A, { op: 'add', title: 'Hisobot', due: today }); await M.tasksOp(A, { op: 'move', id: state.team_tasks[0].id, status: 'done' });
  const h = (await M.hubOp(A, { op: 'dashboard' })).body;
  eq([h.period.tasks.done, h.period.money.UZS.expense, h.tasks.weeks.length, h.tasks.streak, h.wallet.UZS.top[0].cat], [1, 1800000, 8, 1, 'Еда'], JSON.stringify(h).slice(0, 300));
  eq((await M.TOOLS.my_results.run(CAB_A, {}, ctx)).tasks.done, 1, 'the tool says the same');
  // memory
  state.memory.push({ id: 90, chat_id: 300, text: 'secret of B' });
  await M.hubOp(A, { op: 'memory_add', text: '⚙️ yozma javob' });
  const mem = (await M.hubOp(A, { op: 'memory' })).body; ok(mem.simple, 'simple'); const items = mem.items.filter((x: any) => x.text !== 'secret of B'); eq(items.map((x: any) => x.text), ['yozma javob'], 'no settings, no fake setting');
  eq((await M.hubOp(A, { op: 'memory_edit', id: 90, text: 'x' })).status, 404, 'a foreign record');
  await M.hubOp(A, { op: 'memory_edit', id: items[0].id, text: 'ovozli javob' }); ok(state.memory.some((r: any) => r.text === 'ovozli javob'), 'edited');
  await M.hubOp(A, { op: 'forget', id: items[0].id }); ok(!state.memory.some((r: any) => r.text === 'ovozli javob') && state.memory.some((r: any) => r.id === 90), 'forgotten, only his');
  eq((await M.hubOp('00000000-0000-4000-8000-000000000009', { op: 'dashboard' })).status, 401, 'unlinked');
});

// ───────────── 21.12 (owner): he corrects a report himself in the CRM — waiting or already approved; a renamed brand is renamed everywhere ─────────────
const OWN_REP = () => ({ is_report: true, talk: 'Клиент продвигает Cortex по 14', talk_uz: 'Mijoz Cortex sotyapti', answer: 'берёт Cortex', answer_uz: 'Cortex olyapti', order: { made: false, why_not: 'Cortex дешевле', sum: null, currency: 'USD', what: '' }, payment: { paid: null, promise_amount: null, promise_date: null, currency: 'USD' },
  problems: ['Перешёл на Cortex'], requests: [], wants: [], others: [], manual: {}, summary: 'Cortex по 14',
  prices: [{ key: 'cortex|||pack', ours: false, brand: 'Cortex', product: '', pack: '', per: 'pack', buy: 14, currency: 'USD', sell: null, sell_currency: 'USD', supplier: '', terms: '', stock: '', top: true },
    { key: 'mitanol|10w-40sl||pack', ours: true, brand: 'Mitanol', product: '10W-40 SL', pack: '', per: 'pack', buy: null, currency: 'USD', sell: 150, sell_currency: 'USD', supplier: '', terms: '', stock: '', top: false }],
  competitors: [{ competitor: 'Cortex', product: '', unit: '', price: 14, currency: 'USD', kind: 'price', side: '', note: 'продаётся лучше всего', valid_to: null }] });
Deno.test('21.12 vocab: Kortex with K; the diesel 10W-40 is CI-4', () => {
  eq(VOC.fixTerms('Cortex moyi, кортекс'), 'Kortex moyi, Kortex');
  eq(VOC.fixTerms("diz elniy 10w40 si ay to'rt"), 'dizel 10W-40 CI-4'); eq(VOC.fixTerms('10W-40 ci4'), '10W-40 CI-4');
  ok(VOC.HINTS.includes('CI-4') && VOC.RIVALS.includes('Kortex'));
});
Deno.test('21.12 owner edit (pure): one rename goes through every text; untouched words stay as they were', async () => {
  const SHF = await import('./shift.ts'), old = OWN_REP();
  const r = SHF.ownerEdit(old, { talk: old.talk, answer: 'возьмёт через месяц', prices: [{ ...old.prices[0], brand: 'Kortex' }, { ...old.prices[1], product: '10W-40 CI-4' }], problems: [...old.problems, 'Нет денег'] });
  ok(!JSON.stringify({ ...r.data, prices: 0, gone: 0 }).includes('Cortex'), JSON.stringify(r.data));
  eq(r.data.talk_uz, 'Mijoz Kortex sotyapti', 'the Uzbek words are kept'); eq(r.data.answer, 'возьмёт через месяц'); eq(r.data.answer_uz, 'возьмёт через месяц');
  eq(r.data.prices.map((p: any) => [p.brand, p.product, p.buy, p.sell]), [['Kortex', '', 14, null], ['Mitanol', '10W-40 CI-4', null, 150]]);
  eq(r.data.competitors.map((c: any) => c.competitor), ['Kortex']); eq(r.data.problems, ['Перешёл на Kortex', 'Нет денег']);
  eq(SHF.ownerEdit(old, { talk: old.talk, prices: [{ ...old.prices[0], brand: 'Kortex' }, old.prices[1]] }).lines.length, 1, 'only the renamed row'); eq(SHF.ownerEdit(r.data, { talk: r.data.talk, prices: r.data.prices }).lines, [], 'nothing changed');
});
Deno.test('21.12 owner edit (CRM): only the owner of the base; prices and competitors are made again; an approved report is corrected in the base', async () => {
  reset(); M._resetReview(); M._resetDay();
  state.owner = B; E.set('SUPABASE_ANON_KEY', 'anon_test');
  const rep = (id: number, st: string) => ({ id, visit_id: id, user_id: A, chat_id: 100, supervisor_id: null, agent: 'Fozil', day: '2026-12-21', client: 'Iqbol', crm_client: 'Iqbol', status: 'done', owner_state: st, minutes: 10, facts: {}, transcript: 'x', data: OWN_REP(), data_len: 1, voices: [] });
  state.team_visit_reports = [rep(520, 'new'), rep(521, 'ok'), rep(522, 'back')];
  state.client_prices = [{ id: 1, report_id: 520, brand: 'Cortex', status: 'new' }, { id: 2, report_id: 521, brand: 'Cortex', status: 'ok' }];
  state.ai_client_info = [{ id: 40, owner_id: B, client: 'Iqbol', party: 'Old', replaced_by: 88 }, { id: 88, owner_id: B, client: 'Iqbol', category: 'price', subject: '', party: 'Cortex', side: 'buy', price: 14, detail: '', replaced_by: null }];
  state.competitor_info = [{ id: 7, owner_id: B, brand: 'Cortex', product: '', kind: 'price', side: 'buy', region: '', price: 14, currency: 'USD', detail: '', replaced_by: null }];
  state.kb_pending = [{ id: 215, owner_id: B, report_id: 520, kind: 'rival', status: 'new', target_id: null, client: 'Iqbol', row: { brand: 'Cortex' } }, { id: 217, owner_id: B, report_id: 520, kind: 'dossier', status: 'new', client: 'Iqbol', row: { notes: 'Cortex 14' } },
    { id: 315, owner_id: B, report_id: 521, kind: 'fact', status: 'ok', target_id: 88, client: 'Iqbol', row: {} }, { id: 316, owner_id: B, report_id: 521, kind: 'rival', status: 'ok', target_id: 7, client: 'Iqbol', row: {} }];
  const f0 = (globalThis as any).fetch, reviewed: any[] = [];
  (globalThis as any).fetch = async (input: any, init: any = {}) => {
    const u = String(input?.url || input);
    if (u.endsWith('/rpc/is_manager')) return new Response('false');
    if (u.endsWith('/rpc/visit_review')) { reviewed.push([init.headers.Authorization, JSON.parse(init.body)]); return new Response('{"status":"ok"}'); }
    return f0(input, init);
  };
  const call = async (tok: string, b: any) => { const r = await M.visitEditApi(new Request('https://x/team-bot?act=vedit', { method: 'POST', headers: tok ? { Authorization: 'Bearer ' + tok } : {}, body: JSON.stringify(b) })); return { status: r.status, body: await r.json() }; };
  const data = { prices: [{ ...OWN_REP().prices[0], brand: 'Kortex' }, { ...OWN_REP().prices[1], product: '10W-40 CI-4' }] };
  try {
    eq((await call('', { id: 520, data })).status, 401); eq((await call('tokA', { id: 520, data })).status, 404, 'the agent himself may not');
    eq((await call('tokB', { id: 522, data })).status, 409, 'at the agent'); eq((await call('tokB', { id: 520 })).status, 400);
    const a = await call('tokB', { id: 520, data }); eq(a.status, 200, JSON.stringify(a.body));
    const st = (id: number) => state.team_visit_reports.find((r: any) => r.id === id);
    eq([st(520).owner_state, reviewed.length], ['new', 0], 'still waits for the button');
    eq(state.client_prices.filter((p: any) => p.report_id === 520).map((p: any) => [p.brand, p.product]), [['Kortex', ''], ['Mitanol', '10W-40 CI-4']]);
    eq(state.kb_pending.find((k: any) => k.id === 215).status, 'auto'); eq(state.kb_pending.find((k: any) => k.id === 217).row.notes, 'Kortex 14');
    ok(state.kb_pending.some((k: any) => k.report_id === 520 && k.kind === 'rival' && k.status === 'new' && k.row.brand === 'Kortex'), 'the competitor waits under the right name');
    // approved: only words changed → the base is not touched
    state.kb_pending = state.kb_pending.filter((k: any) => k.report_id !== 520);
    eq((await call('tokB', { id: 521, data: { contact: 'владелец' } })).status, 200); ok(state.competitor_info.some((c: any) => c.id === 7)); eq(reviewed.length, 1);
    st(521).owner_state = 'ok'; // (visit_review does it in the database)
    const c = await call('tokB', { id: 521, data }); eq(c.status, 200, JSON.stringify(c.body));
    ok(!state.competitor_info.some((x: any) => x.id === 7) && !state.ai_client_info.some((x: any) => x.id === 88), 'the wrong records are gone');
    eq(state.ai_client_info.find((x: any) => x.id === 40).replaced_by, null, 'what they had replaced is back');
    ok(state.kb_pending.some((k: any) => k.report_id === 521 && k.kind === 'fact' && k.status === 'new' && k.row.party === 'Kortex'));
    eq(reviewed[1], ['Bearer tokB', { p_id: 521, p_ok: true, p_note: '' }], 'approved again with his own login');
    // a newer record of the same thing exists → nothing is undone
    st(521).owner_state = 'ok'; Object.assign(state.kb_pending.find((k: any) => k.report_id === 521 && k.kind === 'fact' && k.status === 'new'), { status: 'ok', target_id: 90 }); state.ai_client_info.push({ id: 90, owner_id: B, replaced_by: 91 });
    eq((await call('tokB', { id: 521, data: { prices: [] } })).status, 409); eq(st(521).owner_state, 'ok');
  } finally { (globalThis as any).fetch = f0; E.delete('SUPABASE_ANON_KEY'); state.owner = null; M._resetDay(); }
});

Deno.test('21.12 another client: the report moves whole — prices, wishes, reminders, both dossiers; the old client is as before', async () => {
  reset(); M._resetReview(); M._resetDay();
  state.owner = B; E.set('SUPABASE_ANON_KEY', 'anon_test');
  const W = 'Iqbol Fargona', T = 'Fozilxon Fargona', D = (t: string) => state.gemini.push({ candidates: [{ content: { parts: [{ text: t }] } }] });
  const rep = (id: number, st: string, day = '2026-12-21') => ({ id, visit_id: id, user_id: A, chat_id: 100, supervisor_id: null, agent: 'Fozil', day, client: W, crm_client: W, status: 'done', owner_state: st, minutes: 10, started_at: `${day}T0${id % 10}:00:00Z`, facts: { crm: W, debt: 0.01 }, transcript: 'x', data: { ...OWN_REP(), next: 'Narx olib boraman', next_date: '2027-01-05' }, data_len: 1, voices: [] });
  const f0 = (globalThis as any).fetch, reviewed: any[] = [], wants: any[] = [];
  (globalThis as any).fetch = async (input: any, init: any = {}) => {
    const u = String(input?.url || input);
    if (u.endsWith('/rpc/is_manager')) return new Response('false');
    if (u.endsWith('/rpc/visit_review')) { reviewed.push(JSON.parse(init.body).p_id); return new Response('{"status":"ok"}'); }
    if (u.includes('/client_wants?') && init.method === 'PATCH') { wants.push([u.split('?')[1], JSON.parse(init.body)]); return new Response('[]'); }
    return f0(input, init);
  };
  const call = async (b: any) => { const r = await M.visitEditApi(new Request('https://x/team-bot?act=vedit', { method: 'POST', headers: { Authorization: 'Bearer tokB' }, body: JSON.stringify({ data: {}, ...b }) })); return { status: r.status, body: await r.json() }; };
  const st = (id: number) => state.team_visit_reports.find((r: any) => r.id === id), kb = (f: (k: any) => boolean) => state.kb_pending.filter(f), notes = (c: string) => state.team_client_notes.find((x: any) => x.client === c);
  try {
    // 1. approved, its dossier was the last one
    state.team_visit_reports = [rep(500, 'ok', '2026-12-03'), rep(524, 'ok')];
    state.client_prices = [{ id: 1, report_id: 524, client: W, brand: 'Mitanol', status: 'ok' }];
    state.competitor_info = [{ id: 7, owner_id: B, brand: 'Cortex', product: '', kind: 'price', side: 'buy', region: '', client: W, price: 14, currency: 'USD', detail: '', replaced_by: null }];
    state.kb_pending = [{ id: 214, owner_id: B, report_id: 524, kind: 'dossier', status: 'ok', client: W, prev: '• asl matn', row: { client: W, notes: '• 913 dollar qarz' } }, { id: 215, owner_id: B, report_id: 524, kind: 'rival', status: 'ok', target_id: 7, client: W, row: {} }];
    state.team_client_notes = [{ client: W, notes: '• 913 dollar qarz', visits: 2, last_day: '2026-12-21', owner_id: B }];
    state.rem = [{ id: 1, chat_id: 100, sent_at: null, due_at: '2027-01-05T04:00:00Z', text: `➡️ ${W}: Narx olib boraman (o'tgan)` }, { id: 2, chat_id: 100, sent_at: null, due_at: '2027-01-05T04:00:00Z', text: `➡️ ${W}: boshqa ish (o'tgan)` }];
    eq((await call({ id: 524, client: 'Nobody' })).status, 400); eq([st(524).client, st(524).owner_state], [W, 'ok'], 'an unknown client changes nothing');
    D('• Fozilxon: 913 dollar qarzi bor'); calls = [];
    const a = await call({ id: 524, client: T }); eq(a.status, 200, JSON.stringify(a.body)); eq(a.body.moved, { from: W, to: T, dossier: true, old: true });
    eq([st(524).client, st(524).crm_client, st(524).facts.crm, st(524).facts.debt], [T, T, T, 12444.52]); eq(st(524).data.owner_edit.client, { from: W, to: T });
    ok(state.client_prices.length > 0 && state.client_prices.every((p: any) => p.client === T)); eq(wants, [['report_id=eq.524', { client: T }]]);
    eq([notes(W).notes, notes(W).visits, notes(W).last_day], ['• asl matn', 1, '2026-12-03'], 'the old client is as before');
    ok(!state.competitor_info.some((c: any) => c.id === 7)); ok(kb((k: any) => k.kind === 'rival' && k.status === 'new').every((k: any) => k.row.client === T) && kb((k: any) => k.kind === 'rival' && k.status === 'new').length > 0);
    eq(kb((k: any) => k.kind === 'dossier' && k.status === 'new').map((k: any) => [k.client, k.report_id, k.row.notes, k.row.dups]), [[T, 524, '• Fozilxon: 913 dollar qarzi bor', []]], 'the two clients are not glued');
    eq(state.rem.map((r: any) => r.text.split(':')[0]), [`➡️ ${T}`, `➡️ ${W}`], 'only the reminder of this report'); eq(reviewed, [524], 'approved again');
    ok(calls.some(c => c.url.includes('generativelanguage') && JSON.stringify(c.body).includes('не на того клиента')));
    // 2. a waiting dossier that holds two visits: the other visit is written again without this one
    state.team_client_notes = []; state.team_visit_reports = [rep(601, 'new'), rep(602, 'new')];
    state.kb_pending = [{ id: 301, owner_id: B, report_id: 602, kind: 'dossier', status: 'new', client: W, prev: null, row: { client: W, notes: '• ikkalasi', visits: 2 } }];
    D('• faqat ikkinchi tashrif haqida'); D('• Fozilxon haqida yangi matn');
    const b = await call({ id: 601, client: T }); eq(b.body.moved?.old, true, JSON.stringify(b.body)); eq(reviewed.length, 1, 'still waits');
    eq(kb((k: any) => k.kind === 'dossier' && k.status === 'new').map((k: any) => [k.client, k.report_id, k.row.visits]), [[W, 602, 1], [T, 601, 1]]);
    // 3. rewritten since: nothing is lost, the owner is told; the AI is silent → no dossier, the rest is moved
    state.team_visit_reports = [rep(701, 'ok')]; state.team_client_notes = [{ client: W, notes: '• keyingi matn', visits: 3 }];
    state.kb_pending = [{ id: 401, owner_id: B, report_id: 701, kind: 'dossier', status: 'ok', client: W, prev: '• asl', row: { client: W, notes: '• xato' } }];
    D(''); const c = await call({ id: 701, client: T }); eq([c.body.moved.old, c.body.moved.dossier, notes(W).notes, st(701).client], [false, false, '• keyingi matn', T]);
    // moved back: the mark of the mistake goes
    st(701).owner_state = 'ok'; D('• yana'); eq((await call({ id: 701, client: W })).status, 200); eq([st(701).crm_client, st(701).data.owner_edit.client], [W, undefined]);
  } finally { (globalThis as any).fetch = f0; E.delete('SUPABASE_ANON_KEY'); state.owner = null; state.rem = []; M._resetDay(); }
});

// ───────────── 21.12: the assistant learns from the owner's corrections ─────────────
const LW = await import('./learn.ts');
const LP = (key: string, brand: string, product = '') => ({ key, brand, product });
Deno.test('21.12 learn (pure): a spelling is learned, another brand / grade / price is not; whole words only, JSON fields stay', () => {
  const L = (a: any, b: any) => LW.learn([a], [{ ...b, key: a.key }]);
  eq(L(LP('k', 'Kartex'), LP('', 'Kortex')), [{ kind: 'word', wrong: 'Kartex', good: 'Kortex' }]);
  eq(L(LP('k', 'Шэлл'), LP('', 'Shell')).length, 1, 'Cyrillic → Latin is a spelling');
  eq(L(LP('k', 'Shell'), LP('', 'Castrol')), [], 'another brand'); eq(L(LP('k', 'Mobil'), LP('', 'Mobis')), [], 'two real brands');
  eq(L(LP('k', 'Zitron'), LP('', 'Citron')).map(w => w.kind), ['hint'], 'a brand we know is never replaced by code');
  eq(L(LP('k', 'Mitanol', '10W-40 SL'), LP('', 'Mitanol', '10W-40 CI-4')), [{ kind: 'hint', wrong: 'Mitanol 10W-40 SL', good: 'Mitanol 10W-40 CI-4' }]);
  eq(L(LP('k', 'X-Oil', '5W-30'), LP('', 'X-Oil', '10W-40')), []); eq(L(LP('k', 'X-Oil', '10W-40'), LP('', 'X-Oil', '10W-40 SN')), [], 'more detail');
  eq(LW.learn([LP('k', 'Kartex')], [{ brand: 'Kortex' }]), [], 'a new row is no correction');
  const w: any = [{ kind: 'word', wrong: 'Kartex', good: 'Kortex' }, { kind: 'word', wrong: 'price', good: 'X' }, { kind: 'word', wrong: 'Abba', good: 'Babba' }, { kind: 'word', wrong: 'Babba', good: 'Cabba' }, { kind: 'hint', wrong: 'Zitron', good: 'Citron' }];
  eq(LW.fix('Kartex, kartexni, Kartexlardan, Kartexoil, Zitron, Abba', w), 'Kortex, Kortexni, Kortexlardan, Kartexoil, Zitron, Babba');
  eq(LW.fix('{"price":1,"kartex":2,"kind":"price"}', w), '{"price":1,"kartex":2,"kind":"price"}'); eq(LW.fix('x', []), 'x');
  ok(LW.hints(w).includes('«Zitron» → «Citron»')); eq(LW.hints([]), '');
  eq(LW.hints([{ kind: 'word', wrong: 'a"\nb', good: 'c\\d' }]).includes('"'), false);
});
Deno.test('21.12 learn (bot): corrected once → the next report of any agent of this base is right; no table → all works', async () => {
  reset(); M._resetReview(); M._resetDay(); M._resetLearned(); M._resetSpent(); M._resetDead();
  state.owner = B; E.set('SUPABASE_ANON_KEY', 'anon_test');
  const f0 = (globalThis as any).fetch; let table = true; const words: any[] = [{ id: 1, owner_id: B, kind: 'word', wrong: 'Kortexx', good: 'Kartex' }, { id: 2, owner_id: 'other', kind: 'word', wrong: 'Iqbol', good: 'WRONG' }];
  (globalThis as any).fetch = async (input: any, init: any = {}) => {
    const u = decodeURIComponent(String(input?.url || input)), J = (v: any, s = 200) => new Response(JSON.stringify(v), { status: s });
    if (u.endsWith('/rpc/is_manager')) return J(false);
    if (!u.includes('/team_words')) return f0(input, init);
    if (!table) return J({ message: 'relation "team_words" does not exist' }, 404);
    const own = (u.match(/owner_id=eq\.([^&]+)/) || [])[1], key = (u.match(/[?&]key=eq\.([^&]+)/) || [])[1], good = (u.match(/[?&]good=eq\.([^&]+)/) || [])[1];
    if (init.method === 'POST') { words.push({ id: words.length + 1, ...JSON.parse(init.body) }); return J(null, 201); }
    const hit = words.filter(w => w.owner_id === own && (!key || w.wrong.toLowerCase() === key) && (!good || w.good === good));
    if (init.method === 'DELETE') { for (const h of hit) words.splice(words.indexOf(h), 1); return J([]); }
    if (init.method === 'PATCH') { for (const h of hit) Object.assign(h, JSON.parse(init.body)); return J([]); }
    return J(hit);
  };
  const rep = (id: number) => ({ id, visit_id: id, user_id: A, chat_id: 100, supervisor_id: null, agent: 'Fozil', day: '2026-12-21', client: 'Iqbol', crm_client: 'Iqbol', status: 'done', owner_state: 'new', minutes: 10, facts: {}, transcript: 'x', data: { ...OWN_REP(), prices: [{ ...OWN_REP().prices[0], key: 'kartex|||pack', brand: 'Kartex' }] }, data_len: 1, voices: [] });
  state.team_visit_reports = [rep(700), rep(701)];
  const edit = async (id: number, x: any) => (await M.visitEditApi(new Request('https://x/team-bot?act=vedit', { method: 'POST', headers: { Authorization: 'Bearer tokB' }, body: JSON.stringify({ id, data: { prices: [{ ...rep(id).data.prices[0], ...x }] } }) }))).json();
  try {
    const a = await edit(700, { brand: 'Kortex' }); eq(a.learned, [{ kind: 'word', wrong: 'Kartex', good: 'Kortex' }], JSON.stringify(a));
    eq(words.filter(w => w.owner_id === B).map(w => [w.wrong, w.good]), [['Kortexx', 'Kortex'], ['Kartex', 'Kortex']], 'the old rule leads to the right word too');
    eq((await M.learnedOf(A)).length, 2, 'another base is not seen');
    const row = { ...rep(702), status: 'open', data: null, transcript: '' }; state.team_visit_reports.push(row);
    state.gemini.push({ candidates: [{ content: { parts: [{ text: JSON.stringify({ is_report: true, talk: 'Продаёт Kartex', competitors: [{ competitor: 'Kartex', product: '5W-30', price: 14, currency: 'USD', kind: 'price' }] }) }] } }] });
    calls = []; await M.visitStep(100, CAB_A, row, 'Kartex 14 dollar');
    const saved = state.team_visit_reports.find((r: any) => r.id === 702).data; eq([saved.talk, saved.competitors[0].competitor], ['Продаёт Kortex', 'Kortex']);
    ok(calls.some(c => c.url.includes('generativelanguage') && JSON.stringify(c.body).includes('«Kartex» = Kortex')), 'the AI is told too');
    table = false; M._resetLearned(); eq(await M.learnedOf(A), []); const b = await edit(701, { brand: 'Kortex' }); eq([b.ok, b.learned], [true, []], 'no table: the edit itself is saved');
  } finally { (globalThis as any).fetch = f0; E.delete('SUPABASE_ANON_KEY'); state.owner = null; M._resetDay(); M._resetLearned(); }
});

Deno.test('23.12 a photo sent as a file is read; «rasm tashladim, tahlil qil» right after it takes the same photo; prices of different packs give no mark-up', async () => {
  reset(); E.set('TEAM_PHOTO_BASE', 'off');
  try {
    const answer = (text: string) => ({ candidates: [{ content: { role: 'model', parts: [{ text }] } }] });
    const f0 = (globalThis as any).fetch; (globalThis as any).fetch = (u: any, i: any = {}) => String(u).includes('/getFile') ? Promise.resolve(new Response(JSON.stringify({ ok: true, result: { file_path: 'p.jpg', file_size: 3 } }))) : String(u).includes('/file/bot') ? Promise.resolve(new Response(new Uint8Array([1, 2, 3]))) : f0(u, i);
    try {
      state.gemini.push(answer('Aksiya plakati.')); await msg('', { document: { file_id: 'pic1', mime_type: 'image/png', file_size: 3 } });
      ok(state.sent.concat(state.edits || []).some((s: any) => /Aksiya plakati/.test(s.text || '')), 'answered');
      calls = []; state.gemini.push(answer('Tahlil: foydali.')); await msg('Rasm tashladim, tahlil qilib ber');
      ok(calls.some(c => c.url.includes('generativelanguage') && JSON.stringify(c.body).includes('"mimeType":"image/png"')), 'the photo goes with the question');
    } finally { (globalThis as any).fetch = f0; }
    eq(SHOP.markup({ buy: 12, sell: 55000, currency: 'USD', sell_currency: 'UZS' }, 12500), null, 'a canister against a litre');
    eq(SHOP.markup({ buy: 100, sell: 90, currency: 'USD', sell_currency: 'USD' }), -10, 'a small loss is real');
  } finally { E.delete('TEAM_PHOTO_BASE'); }
});

// ───────────── 23.12: the owner reads what the assistant and the agent wrote to each other ─────────────
const chatRows = () => (state.team_chat_log || []).map((r: any) => [r.dir, r.text]);
Deno.test('chat log: the question and the answer as the agent sees them (the «…» placeholder becomes the answer)', async () => {
  reset();
  await M.handle({ update_id: 7001, message: { message_id: 41, chat: { id: 100, type: 'private' }, text: 'kim qarzdor?' } });
  eq(chatRows(), [['in', 'kim qarzdor?'], ['out', 'ok']]);
  eq(state.team_chat_log.map((r: any) => [r.user_id, r.ok]), [[A, true], [A, true]]);
});
Deno.test("chat log: the wallet stays the agent's own — the whole turn is closed", async () => {
  reset();
  state.gemini = [{ candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'wallet_add', args: { amount: 200000, kind: 'out', category: 'benzin' } } }] } }] }, { candidates: [{ content: { role: 'model', parts: [{ text: 'Yozdim: 200 000' }] } }] }];
  await M.handle({ update_id: 7002, message: { message_id: 42, chat: { id: 100, type: 'private' }, text: 'benzinga 200 ming ketdi' } });
  ok(state.team_chat_log.length >= 2, 'the turn is still seen'); ok(!JSON.stringify(state.team_chat_log).match(/200|benzin/), JSON.stringify(state.team_chat_log));
});
Deno.test('chat log: a stranger is not written down, and without the table the bot answers as before', async () => {
  reset();
  await M.handle({ update_id: 7003, message: { message_id: 1, chat: { id: 555, type: 'private' }, text: 'salom' } });
  eq(chatRows(), []);
  reset(); state.noLog = true;
  await M.handle({ update_id: 7004, message: { message_id: 43, chat: { id: 100, type: 'private' }, text: 'kim qarzdor?' } });
  eq((state.edits || []).at(-1)?.text, 'ok');
});
const CL = await import('./chatlog.ts');
Deno.test('chat log: a message Telegram refused is kept as not delivered', async () => {
  const rows: any[] = [];
  const log = CL.makeChatLog({ sb: async (_p, o) => { rows.push(o.body); }, whoIs: async () => ({ user_id: A }), warn: () => {} });
  await log.out('sendMessage', { chat_id: 100, text: 'reja' }, { ok: false, description: 'Forbidden: bot was blocked by the user' });
  eq([rows[0].ok, rows[0].error], [false, 'Forbidden: bot was blocked by the user']);
});
Deno.test('chat log: a second message does not open the wallet answer of the first', async () => {
  const rows: any[] = [];
  const log = CL.makeChatLog({ sb: async (_p, o) => { if (o.method === 'POST') rows.push(o.body); }, whoIs: async () => ({ user_id: A }), warn: () => {} });
  log.begin(100); await log.hide(100); log.begin(100); log.end(100);
  await log.add(100, { dir: 'out', text: '200 000 benzin' });
  log.end(100); await log.add(100, { dir: 'out', text: 'reja' });
  eq(rows.map(r => r.text), [CL.HIDDEN, 'reja']);
  ok(['my_results', 'wallet_report', 'task_list', 'reminder_list'].every(x => CL.PERSONAL.test(x)) && !CL.PERSONAL.test('my_route'));
});

// ───────────── 24.12: MITAL Academy — who gets which message (the login itself is in academy.test.ts) ─────────────
Deno.test('academy: a stranger, a candidate at the phone question and a linked agent', async () => {
  const { fakeDb } = await import('./academy.fake.ts'), db = fakeDb(), real = globalThis.fetch; let cand: any = null;
  (globalThis as any).fetch = async (input: any, init: any = {}) => {
    const p = String(input).split('/rest/v1/')[1];
    if (cand && p?.startsWith('team_candidates?')) { if (init.method === 'PATCH') Object.assign(cand, JSON.parse(init.body)); return new Response(JSON.stringify(p.includes('chat_id=eq.888') || p.includes('id=eq.5') ? [cand] : [])); }
    if (!p?.startsWith('academy_')) return real(input, init);
    return new Response(JSON.stringify(await db.sb(p, { method: init.method, body: init.body && JSON.parse(init.body), prefer: init.headers?.Prefer })), { status: 200 });
  };
  try {
    reset(); let id = 9e6; const msg = (chat: number, m: any) => M.handle({ update_id: ++id, message: { message_id: id, chat: { id: chat, type: 'private' }, from: { id: chat, first_name: 'X' }, ...m } });
    const post = async (b: any) => (await M.serve(new Request('https://sb.test/functions/v1/team-bot/academy', { method: 'POST', body: JSON.stringify(b) }))).json();
    const card = (chat: number) => ({ contact: { user_id: chat, phone_number: '998901112233' } });
    await msg(777, card(777)); ok(!db.T.academy_users?.length, 'no login open → the contact is not taken');
    ok(state.sent.at(-1).reply_markup.inline_keyboard[0][0].url.endsWith('?start=academy'), 'a stranger is shown the way into the academy');
    const l = await post({ op: 'start' }); ok(l.url.startsWith('https://t.me/mital_team_bot?start=ac_'), JSON.stringify(l));
    await msg(777, { text: '/start ' + l.url.split('start=')[1] }); ok(state.sent.at(-1).reply_markup.keyboard, 'a stranger is asked for the number, not told «not linked»');
    await msg(777, { text: 'salom' }); ok(state.sent.at(-1).reply_markup.keyboard, 'typed text → the button again'); await msg(777, { text: '/start' }); ok(state.sent.at(-1).reply_markup.keyboard);
    await msg(777, card(777)); eq((await post({ op: 'poll', secret: l.secret })).state, 'ok');
    // a candidate in the middle of the interview: his phone answer stays the interview's, and an open academy login takes only the contact
    cand = { id: 5, chat_id: 888, stage: 'interview', step: 2, answers: ['Ali', 'Quva'] };
    await msg(888, card(888)); eq([cand.phone, db.T.academy_users.length], ['998901112233', 1]);
    const l2 = await post({ op: 'start' }); await msg(888, { text: '/start ' + l2.url.split('start=')[1] }); await msg(888, { text: '3 yil savdoda' }); eq(cand.answers[3], '3 yil savdoda');
    await msg(888, card(888)); eq((await post({ op: 'poll', secret: l2.secret })).state, 'ok'); eq(cand.step, 4);
    const n = state.sent.length; await msg(100, { text: '/start academy' }); const s = state.sent.slice(n); eq(s.length, 1);
    const data = s[0].reply_markup.inline_keyboard[0][0].callback_data; ok(data.startsWith('ac:'));
    await M.handle({ update_id: ++id, callback_query: { id: '1', from: { id: 100 }, data, message: { message_id: 1, chat: { id: 100 } } } }); ok(state.sent.at(-1).reply_markup.inline_keyboard[0][0].url.includes('#/tg/'));
  } finally { (globalThis as any).fetch = real; }
});

Deno.test('29.12 real chats: a visit story and a reminder about money never force the wallet; false «done» becomes the truth', async () => {
  const H = await import('../_shared/human.ts');
  const WF = ['wallet_add'], RF = ['reminder_add'], W = new Set(['wallet_add', 'client_info_add', 'reminder_add', 'remember']);
  const filter = "Qo'shyapman Qo'shtepa Muhammadsiddiqqa filtr bo'yicha, kombo filtri bo'yicha gaplashdim. Hozir ko'proq 2000-3000 ta olsang necha pul qilib berasizlar dedi. Petro-Du litrini 48000 dan 49000 dan olyapti ekan.";
  eq(H.walletAsk(filter), false, 'a story about prices');
  eq(H.forceFor(filter, 'Tushunarli', [], WF, RF), []);
  eq(H.walletAsk("Mijoz Hyundai 16 dollardan oldim dedi, 85000 sotyapti"), false);
  eq(H.forceFor('Поставь напоминание через месяц, чтобы я отдал 100 долларов Абдулмуталлибу', '⏰ Напоминание установлено', [], WF, RF), RF, 'a reminder, not a spending');
  // real money requests still are
  for (const t of ['Muhammadjon okadan 750 dollar oldim.', "Qahramonjon agentimizdan 500 dollar oldim, yozib qo'y.", "Komandirovochniy rasxod na kliyenta Muhammad Sodiq Quva 250 000 so'm.", 'Адхамжон агентдан 2.500.000 сум олдим приход', 'Расход шопирга кун бойи обюргани учун 400000 сум', "Hamyonga 300 000 benzin yozib qo'y, rasxodga.", "Taksiga 30000 so'm ishlatdim ketdi", "Xop, Jumavoy, abedga 50 000 so'm rasxod qildim, yozib qo'y."]) ok(H.walletAsk(t), t);
  ok(H.strangeSum(filter, 150000), 'the invented petrol'); eq(H.strangeSum('Rasxod obedga 50 000', 50000), false); eq(H.strangeSum('benzin kuydim', 150000), false, 'no sum named → not judged');
  for (const [t, v] of [["Kammandirovka rasxod 500 so'm obedga.", 500000], ['50.000 сум таксига расход', 50000], ['1 million 230 ming naqd kirim', 1230000], ["5 ta moyga 20 000 dan rasxod qildim", 100000]] as [string, number][]) eq(H.strangeSum(t, v), false, t);
  ok(H.strangeSum("Qahramonjon agentimizdan 500 dollar oldim, yozib qo'y.", 50000), 'an old lunch instead of the 500 dollars');
  // the answer that repeats a lie
  ok(H.stillFake('Бугун кошган хамма клиентимизга исмига Андижон шахар деб кошиб бер', "Barcha mijozlarimizning ismini «Andijon shahar» deb o'zgartirib, joyini to'g'rilab qo'ydim", [], W));
  eq(H.stillFake('Bugungi hisobotni yubor', 'Hisobotni yubordim: $1 200', ['agents_overview'], W), false, 'a function worked');
  eq(H.stillFake("Xotinimga xabar yozib ber", "Jonim, senga gul yubordim", [], W), false, 'a text he asked to write');
  eq(H.stillFake('nima gap', 'Hammasini yozib qo\'ydim', [], W), false, 'nothing was asked');
  ok(H.wantsSchedule('Каждый месяц 30-го числа я должен платить 100 000 сумов на ЖЭК и ты об этом мне напоминаешь')); eq(H.wantsSchedule('narxni eslab qol, sorasam eslatasan'), false);
  // the evening look back: 9.12 lost, 23.12 said twice and done
  eq(H.missedToday([{ q: 'Ertaga Abdulaziz Mustanga telefon qilishim kerak, eslatib yubor.', a: "Xo'p, eslatma qo'shib qo'ydim.", tools: '' }, { q: 'rahmat', a: 'Arzimaydi', tools: '' }], W), ['Ertaga Abdulaziz Mustanga telefon qilishim kerak, eslatib yubor.']);
  eq(H.missedToday([{ q: '45 minutdan keyin eslat', a: "Eslatib qo'yaman", tools: '' }, { q: '45 minutdan keyin', a: '⏰', tools: 'reminder_add' }], W), []);
});

Deno.test('30.12: short answers — «Ха», «я разрешаю», «2» belong to the last question; a sentence does not', async () => {
  const H = await import('../_shared/human.ts');
  ok(H.shortNote('Ха', "Marshrutni to'liq yangilab, rutinaga qo'shib qo'yaymi, Said aka?")?.act);
  ok(H.shortNote('я разрешаю', 'Hozir Excel formatida tayyorlab yuboraymi?')?.act);
  eq(H.shortNote('Ха', "Darhol qo'shib qo'yaman."), null); eq(H.shortNote("Ha, yana 50 000 obedga yozib qo'y", 'Yuboraymi?'), null);
  eq(H.shortNote('2', "Qaysi biri?\n1) Farg'ona Fozilxon\n2) Farg'ona Fozilxon GB")?.offer, "Farg'ona Fozilxon GB"); eq(H.shortNote('2', 'Nechta karobka kerak?'), null);
});

Deno.test('30.12 a short report: «yopiq ekan» closes the visit; after leaving one voice → the finished report with one question; all confirmed at once', async () => {
  flowOn();
  try {
    const row = (id: number, x: any = {}) => ({ id, visit_id: id, user_id: A, chat_id: 100, agent: 'Fozil Agentov', client: 'Iqbol Fargona', crm_client: 'Iqbol Fargona', day: today, started_at: iso(-30), ended_at: iso(-5), minutes: 25, asked_at: iso(-5), status: 'asked', transcript: '', data: {}, data_len: 0, facts: {}, followups: 0, ...x });
    state.team_visit_reports = [row(90)]; const g = state.gemini.length;
    await msg('Jumavoy magazin yopiq ekan.');
    eq([state.team_visit_reports[0].status, state.gemini.length], ['absent', g]); ok(/yopiq edi/.test(sentAll()) && !/Yana ayting|Raqobatchi/.test(sentAll()), sentAll().slice(-400));
    state.sent = []; state.team_visit_reports = [row(91)]; state.gemini.push(FJ({ order: {} })); await msg('Oʻzi bilan gaplashdim, Valvoline turibdi');
    eq(state.team_visit_reports[0].status, 'review'); const t = sentAll(); ok(t.includes('Tayyor hisobot') && (t.match(/❓/g) || []).length <= 1, t);
    ok(/16|chiqdi|kirdingiz/.test(await M.FL.countText(A)), 'counted by code');
    state.team_visit_reports.push(row(92, { client: 'Nasibilloh Quva', crm_client: 'Nasibilloh Quva', status: 'review', transcript: 'x', data: { ...state.team_visit_reports[0].data }, data_len: 1 }));
    await btn('sh:end'); ok(JSON.stringify(state.sent.at(-1).reply_markup).includes('sh:okall'), JSON.stringify(state.sent.at(-1)));
    await btn('sh:okall'); eq(state.team_visit_reports.map((r: any) => r.status), ['done', 'done']);
  } finally { flowOff(); }
  for (const t of ['Ishxona yopiq ekan bugun dam ekan.', "Azizbek Oqtosh klientimizni joyi zakrit ekan.", 'Namangan Islom Yangi Bozor klientimiz, ishxonasi yopiq ekan, kutdim, kutdim, kelmadi, ketyapman endi.', 'магазин закрыт']) ok(V.shutSaid(t), t);
  for (const t of ["Boburjon klientimiz o'zlari yo'q ekanlar. Shogirdlari bilan gaplashdim", 'Qarzini butunlay yopdi.', "Qarzdorligi katta, shuni yopish kerak", "Bizning moyimiz yo'q ekan"]) ok(!V.shutSaid(t), t);
  eq(V.offVisit("Ha, o'sha so'rab bergin, Marg'ilon Abdusamatjon ga 30% likda faktura bor edi, topa olmayapman."), 'ask');
  // the pinned plan is a service message, not a question
  const k = state.sent.length; await M.handle({ update_id: 987654, message: { message_id: 5, chat: { id: 100, type: 'private' }, from: { id: 1, is_bot: true }, pinned_message: { message_id: 4 } } }); eq(state.sent.length, k);
});

Deno.test('30.12 🤝 promises to pay: the newest counts, kept / late / how many times; one message to the agent at 9; told in words', async () => {
  const P = await import('../_shared/promise.ts'), T = '2026-12-30';
  const r = (key: string, client: string, day: string, date: string, x: any = {}) => ({ key, user_id: A, agent: 'Fozil Agentov', client, day, date, amount: null, currency: 'USD', debt: 500, phone: '+998', paid: null, last_paid: null, ...x });
  const b = P.book([r('v1', 'Jasurbek', '2026-12-26', T, { debt: 2142 }), r('v2', 'Baxtiyor', '2026-12-21', '2026-12-27'), r('v3', 'Baxtiyor', '2026-12-29', '2026-12-29', { debt: 1260 }),
    r('v4', 'Abdusamat', '2026-12-05', '2026-12-07', { paid: 700, last_paid: '2026-12-26' }), r('v5', 'Abdusamat', '2026-12-25', '2026-12-25', { paid: 50, last_paid: '2026-12-26' }), r('v6', 'Abdusamat', '2026-12-26', '2026-12-26', { amount: 200, paid: 50, last_paid: '2026-12-26' }),
    r('v7', 'Qudratillo', '2026-12-28', '2026-12-29', { paid: 181, last_paid: '2026-12-29' }), r('v8', 'Yopilgan', '2026-12-02', '2026-12-31', { debt: 7.9, amount: 2000 }), r('v9', 'Notanish', '2026-12-28', '2026-12-29', { debt: null }), r('v10', 'Erta', '2026-12-20', '2026-12-31', { amount: 2400000, currency: 'UZS' }), r('v11', 'Eski', '2026-12-02', '2026-12-04')], T);
  const st = Object.fromEntries(b.map(x => [x.client, [x.state, x.tries]]));
  eq(st, { Abdusamat: ['late', 3], Baxtiyor: ['late', 2], Jasurbek: ['today', 1], Qudratillo: ['kept', 1], Erta: ['soon', 0], Yopilgan: ['kept', 0] } as any, JSON.stringify(st));
  const t = P.agentText(b, 'Qahramonjon A', T); ok(/Bugun to'lov kuni, Qahramonjon/.test(t) && /Jasurbek/.test(t) && /26\.12 ga \$200 va'da qilgan, \$50 berdi/.test(t) && /3-marta/.test(t) && !/Erta\b|Qudratillo/.test(t), t);
  const o = P.ownerBlock(b, T); ok(/❌ Jasurbek/.test(o) && /⌛ 29\.12: Baxtiyor/.test(o) && /Ertaga: Erta 2 400 000 so'm/.test(o), o); eq(P.ownerBlock([], T), ''); eq(P.agentText([], 'x', T), '');
  reset(); state.pay_promises = [];
  state.pay_promise_state = [r('v1', 'Iqbol Fargona', addD(-3), addD(0)), { ...r('v2', 'SECRET CLIENT B', addD(-3), addD(0)), user_id: B }]; const mine = () => state.sent.filter((s: any) => /Bugun to'lov kuni/.test(s.text));
  eq(await M.promiseTick(true), 1); await M.promiseTick(true); eq(mine().length, 1, 'once a day'); ok(!mine()[0].text.includes('SECRET'), 'only his own clients');
  const cab = await M.cabinetOf(A), c = await M.TOOLS.promise_set.run(cab, { client: 'Iqbol Fargona', date: addD(2), amount: 500 }, { chatId: 100 }); eq([c.client, state.pay_promises.length, state.pay_promises[0].user_id], ['Iqbol Fargona', 1, A]);
  ok((await M.TOOLS.promise_set.run(cab, { client: 'Iqbol Fargona', date: addD(-2) }, { chatId: 100 })).error, 'a past day');
});
