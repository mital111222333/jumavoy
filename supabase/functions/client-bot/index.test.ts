// deno test -A index.test.ts — no network: Supabase, Telegram and GitHub are replaced by a fake fetch. All people here are invented.
// deno-lint-ignore-file no-explicit-any
const E = (globalThis as any).Deno.env, test = (globalThis as any).Deno.test;
for (const [k, v] of Object.entries({ CLIENT_BOT_TEST: '1', SUPABASE_URL: 'https://sb.test', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_test', CLIENT_TG_TOKEN: '1:test', CLIENT_OWNER_CHAT: '900', GH_TOKEN: 'gh', TEAM_TG_TOKEN: '2:team' })) E.set(k, v);
const M = await import('./index.ts'), P = await import('./pays.ts'), K = await import('./linko.ts');
const ok = (v: any, msg = '') => { if (!v) throw new Error(msg || 'expected true'); };
const eq = (a: any, b: any, msg = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}\n got ${JSON.stringify(a)}\nwant ${JSON.stringify(b)}`); };

const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222';
let now = new Date(), db: Record<string, any[]>, sent: any[], edits: any[], alerts: any[], calls: any[], team: any[], files: Record<string, any>, blocked: Set<number>, ids = 0;
M._setClock(() => now);
const day = (k: number) => new Date(Date.parse('2026-12-28T00:00:00Z') + k * 864e5).toISOString().slice(0, 10); // 28.12.2026 is a Monday

function reset() {
  now = new Date('2026-12-28T07:00:00Z'); // 12:00 in Tashkent
  sent = []; edits = []; alerts = []; calls = []; team = []; blocked = new Set(); ids = 0; M._reset();
  E.set('CLIENT_TG_TOKEN', '1:test');
  const cl = (name: string, phone: string, debt: number, o: any = {}) => ({ name, phone, debt, plan: 4321, pool: 8765, landmark: 'SECRET PLACE', lastPay: day(-9), promise: null, ...o });
  const part = (d: number, s: number) => ({ d: day(d), s, u: s, st: d < 0 ? 'late' : 'wait' });
  db = {
    agent_cabinets: [
      { agent_id: A, updated_at: '2026-12-28T06:30:00Z', data: { agent: 'Agent A', data_at: day(0),
        clients: [cl('Quva Ali', '+998901110001', 1300), cl('Quva Vali', '+998901110002', 0), cl('Pop Bir', '+998901110003', 10), cl('Pop Ikki', '+998901110003', 20)],
        cal: [{ d: day(-5), s: 100, st: 'late', kind: 'spec', client: 'Quva Ali', why: 'INTERNAL' }],
        cards: { 'Quva Ali': { ord: [{ id: '77', d: day(-12), s: 1300, left: 1300, parts: [part(-5, 100), part(0, 200), part(7, 1000)] }], buy: [{ d: day(-12), p: 'Mitanol 5W-30', q: 4 }] } }, contracts: { long: [] } } },
      { agent_id: B, updated_at: '2026-12-28T06:30:00Z', data: { agent: 'Agent B', data_at: day(0), clients: [cl('Chust Sir', '+998901110009', 777)], cal: [], cards: {}, contracts: { long: [] } } },
    ],
    team_users: [{ chat_id: 501, user_id: A, profiles: { role: 'agent', is_active: true } }, { chat_id: 502, user_id: B, profiles: { role: 'agent', is_active: true } }],
    client_chats: [], client_links: [], client_requests: [], client_reminders: [], client_messages: [], client_receipts: [], client_pays: [], client_claims: [], client_invoices: [], client_talk: [], client_promos: [], client_casts: [], client_cast_to: [],
    client_settings: [{ key: 'remind_auto', value: true }, { key: 'bosses', value: ['boss'] }], profiles: [{ id: 'boss', is_active: true }, { id: 'rop', is_active: true }],
  };
  // LINKO: №77 with an agreed schedule (100 overdue, 200 today, 1000 in a week); №60 paid long ago
  files = {
    'linko-fast.json': { at: now.toISOString(), from: '2026-12-16', errors: {}, data: { bal: [{ name: 'Quva Ali', b: -1300 }, { name: 'Quva Vali', b: 0 }, { name: 'Pop Bir', b: -10 }, { name: 'Pop Ikki', b: -20 }, { name: 'Chust Sir', b: -777 }],
      orders: [{ id: 77, status: '3', created_date: '2026-12-16T10:00:00', total_price: '1300', total_return_price: '0', discount_price: '144.44', 'client.name': 'Quva Ali' }],
      items: [{ order_id: 77, product_name: 'Mitanol 5W-30', amount: '10', return_amount: '0', price: '130' }, { order_id: 77, product_name: 'OIL FILTER', amount: '5', return_amount: '0', price: '0' }], pays: [] } },
    'inst-orders.json': { orders: [{ id: 60, d: '2026-10-20', c: 'Quva Ali', s: 500 }, { id: 77, d: '2026-12-16', c: 'Quva Ali', s: 1300 }, { id: 80, d: '2026-12-20', c: 'Chust Sir', s: 777 }] },
    'inst-state.json': { clients: [{ name: 'Quva Ali', days: 30, orders: [{ id: 77, own: true, left: 1300, parts: [{ d: day(-5), s: 100 }, { d: day(0), s: 200 }, { d: day(7), s: 1000 }] }] }, { name: 'Chust Sir', days: 30, orders: [{ id: 80, own: false, left: 777, parts: [{ d: day(-1), s: 194 }] }] }], contracts: [] },
    'inst-rules.json': { orders: { 77: { ok: '2026-12-16', disc: 10, bonus: '5 filtr', cond: 'AKSIYA' }, 60: { bonus: 'INTERNAL DRAFT' } } },
  };
}
const DEF: Record<string, any> = { client_receipts: { status: 'wait', note: '', claimed: null, was: null, answered_by: null }, client_pays: { missed: null, gone: false }, client_claims: { status: 'new', late_told: false }, client_talk: { kind: 'msg', read_at: null }, client_promos: { active: true, until: null, image: '' }, client_cast_to: { status: 'wait' }, client_chats: { state: {}, unknown_told: false, lang: 'uz' }, client_links: { remind: true, muted: false, lost_at: null, escalated_at: null }, client_requests: { status: 'new', escalated_at: null }, client_reminders: { status: 'wait', note: '' } };
const UNIQ: Record<string, string[]> = { client_chats: ['chat_id'], client_links: ['chat_id', 'client'], client_reminders: ['chat_id', 'client', 'day'], client_pays: ['id'], client_invoices: ['order_id'] };
const at = (row: any, path: string) => path.split(/->>?/).reduce((v, k) => v?.[k], row);
// a small PostgREST: the filters the bot uses; an unknown one fails the test instead of being ignored
function rest(url: string, method: string, body: any) {
  const u = new URL(url), name = u.pathname.split('/').slice(3).join('/');
  if (name === 'rpc/client_cron_check') return body.p === 'good';
  const tab = db[name]; if (!tab) throw new Error('no table ' + name);
  if (method === 'POST') {
    const out: any[] = [];
    for (const x of Array.isArray(body) ? body : [body]) {
      if (UNIQ[name] && tab.some(r => UNIQ[name].every(k => r[k] === x[k]))) { if (!u.searchParams.has('on_conflict')) throw new Error('duplicate'); continue; }
      const row = { id: ++ids, created_at: now.toISOString(), ...structuredClone(DEF[name] || {}), ...x }; tab.push(row); out.push(row);
    }
    return structuredClone(out);
  }
  let rows = tab;
  for (const [k, f] of u.searchParams) {
    if (['select', 'order', 'limit', 'on_conflict'].includes(k)) continue;
    const m = f.match(/^(eq|neq|gte|lt|lte|is|in)\.(.*)$/s); if (!m) throw new Error('filter ' + k + '=' + f);
    rows = rows.filter(r => { const v = at(r, k) ?? null, s = String(v), x = m[2];
      return m[1] === 'eq' ? s === x : m[1] === 'neq' ? s !== x : m[1] === 'is' ? s === x : m[1] === 'in' ? x.slice(1, -1).split(',').includes(s) : k === 'id' ? +s <= +x : m[1] === 'gte' ? s >= x : m[1] === 'lt' ? s < x : s <= x; });
  }
  if (method === 'DELETE') { db[name] = tab.filter(r => !rows.includes(r)); return null; }
  if (method === 'PATCH') for (const r of rows) Object.assign(r, structuredClone(body));
  const sel = u.searchParams.get('select') || '*';
  if (sel.includes(':')) rows = rows.map(r => Object.fromEntries(sel.split(',').map(p => { const [a, b] = p.includes(':') ? p.split(':') : [p, p]; return [a, at(r, b)]; })));
  return structuredClone(rows);
}
// deno-lint-ignore require-await
(globalThis as any).fetch = async (input: any, init: any = {}) => {
  const url = String(input), body = init.body ? JSON.parse(init.body) : undefined, J = (v: any, s = 200) => new Response(JSON.stringify(v), { status: s });
  if (url.startsWith('https://api.github.com/')) { const f = files[url.split('/contents/')[1]]; return f ? J(f) : J({}, 404); }
  if (url.endsWith('/auth/v1/user')) { const id = String(init.headers.Authorization).slice(7); return ['boss', 'rop'].includes(id) ? J({ id }) : J({}, 401); }
  if (url.startsWith('https://api.telegram.org/bot2:team/')) { team.push(body); return J({ ok: true, result: {} }); }
  if (url.startsWith('https://api.telegram.org/')) {
    const m = url.split('/').pop(); calls.push([m, body]);
    if (['sendMessage', 'sendPhoto', 'copyMessage'].includes(m!)) { if (blocked.has(body.chat_id)) return J({ ok: false, description: 'blocked' }, 403); sent.push({ ...body, text: body.text ?? body.caption ?? '', m }); return J({ ok: true, result: { message_id: 1000 + sent.length } }); }
    if (m === 'editMessageText') edits.push(body); if (m === 'answerCallbackQuery') alerts.push(body);
    return J({ ok: true, result: {} });
  }
  return J(rest(url, init.method || 'GET', body));
};

const from = (id: number) => ({ id, first_name: 'Test', language_code: 'uz' });
const msg = (id: number, o: any) => M.handle({ message: { chat: { id, type: 'private' }, from: from(id), ...o } });
const write = (id: number, text: string) => msg(id, { text });
const contact = (id: number, phone: string, owner = id) => msg(id, { contact: { phone_number: phone, user_id: owner } });
const press = (id: number, data: string) => M.handle({ callback_query: { id: '1', from: { id }, data, message: { message_id: 5, text: 'card', chat: { id } } } });
const to = (id: number) => sent.filter(m => m.chat_id === id).map(m => m.text).join('\n---\n');
const btn = (id: number, re: RegExp): string => { const b = sent.filter(m => m.chat_id === id).flatMap(m => (m.reply_markup?.inline_keyboard || []).flat()).filter((x: any) => x.callback_data && re.test(x.callback_data)).pop(); if (!b) throw new Error(`no button ${re} for ${id}`); return b.callback_data; };
const link = async (id = 1, phone = '+998901110001') => { await contact(id, phone); sent = []; };
const at5 = (s: string) => { now = new Date(Date.parse(s + '+05:00')); files['linko-fast.json'].at = now.toISOString(); M._reset(); }; // a Tashkent time, fresh LINKO files
const pay = (id: number, when: string, usd: number, uzs = 0, client = 'Quva Ali') => files['linko-fast.json'].data.pays.push({ id, type: 1, amount: String(usd), real_amount: String(uzs || usd), created_date: when, 'client.name': client, 'user.first_name': 'Agent', 'user.second_name': 'A' });
const enc = new TextEncoder();
async function init(id: number, date = now.getTime() / 1000, tokenOf = '1:test') {
  const h = async (k: any, s: string) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(s)));
  const f: Record<string, string> = { auth_date: String(Math.floor(date)), query_id: 'q', user: JSON.stringify({ id }) }, s = Object.entries(f).map(([k, v]) => `${k}=${v}`).sort().join('\n');
  return new URLSearchParams({ ...f, hash: [...await h(await h(enc.encode('WebAppData'), tokenOf), s)].map(x => x.toString(16).padStart(2, '0')).join('') }).toString();
}
const call = async (api: string, body: any, auth = '') => { const r = await M.serve(new Request('https://f.test/?api=' + api, { method: 'POST', headers: auth ? { authorization: 'Bearer ' + auth } : {}, body: JSON.stringify(body) })); return { s: r.status, ...(await r.json()) }; };
const app = async (id: number, body: any) => call('app', { init: await init(id), ...body });
const crm = (body: any, who = 'boss') => call('crm', body, who);
const T = (name: string, f: () => Promise<void>) => test(name, async () => { reset(); await f(); });


T('own number → linked, the app button; the debt is counted from LINKO, internal fields never go out', async () => {
  await write(1, '/start'); ok(sent[0].reply_markup.keyboard[0][0].request_contact);
  await contact(1, '998901110001'); ok(/Ulandi: Quva Ali/.test(to(1))); ok(/Подключился клиент: Quva Ali/.test(to(900))); ok(sent.some(m => m.chat_id === 1 && /client\.html/.test(JSON.stringify(m.reply_markup))));
  sent = []; await write(1, 'qarzim qancha');
  const t = to(1); ok(t.includes('Umumiy qarz: $1 300'), t); ok(t.includes("o'tgan: $100"), t); ok(t.includes("Bugun to'lanadi: $200"), t); ok(t.includes('04.01.2027 — $1 000'), t);
  sent = []; await write(1, 'buyurtmalarim'); ok(/№77 — \$1 300, qoldi \$1 300/.test(to(1)), to(1)); ok(/№60 — \$500, to'langan/.test(to(1)), to(1));
  const b = await app(1, { act: 'boot' }), i = await app(1, { act: 'invoice', id: '77' });
  ok(!/INTERNAL|SECRET|4321|8765|Chust|777/.test(t + JSON.stringify(b) + JSON.stringify(i)));
});
T('an ordinary invoice without a term is due once, 30 days after it', async () => {
  await contact(2, '+998901110009'); const s = (await app(2, { act: 'boot' })).shops[0];
  eq([s.debt, s.late, s.next], [777, 0, [{ d: '2027-01-19', s: 777 }]]);
});
T('somebody else’s contact, a contact without an owner, a group → nothing', async () => {
  await contact(1, '+998901110001', 2); await msg(1, { contact: { phone_number: '+998901110001' } });
  await M.handle({ message: { chat: { id: -5, type: 'group' }, from: from(1), text: 'qarz' } });
  eq(db.client_links.length, 0); ok(!/Quva|\$/.test(to(1))); eq(to(-5), '');
});
T('unknown number: no data, the owner is told once', async () => {
  await contact(1, '+998907777777'); await contact(1, '+998907777777');
  eq(db.client_links.length, 0); eq(sent.filter(m => m.chat_id === 900).length, 1);
});
T('two accounts of one shop open together; different shops on one number wait for the OWNER, the agent can not confirm', async () => {
  db.agent_cabinets[0].data.clients.push({ name: 'Quva Ali Spets', phone: '+998901110001', debt: 5 }); await contact(3, '+998901110001'); eq(db.client_links.map(l => l.status), ['active', 'active']);
  await contact(1, '+998901110003'); eq(db.client_links.slice(2).map(l => l.status), ['pending', 'pending']); ok(!/Pop|\$/.test(to(1)), to(1)); eq(to(501), '');
  await write(1, 'qarzim qancha'); ok(!/Pop|\$/.test(to(1))); eq((await app(1, { act: 'boot' })).shops, []);
  const yes = btn(900, /^la:/); await press(501, yes); await press(1, yes); eq(db.client_links.filter(l => l.chat_id === 1 && l.status === 'active').length, 0);
  await press(900, yes); sent = []; await write(1, 'qarzim qancha'); ok(/Pop Ikki/.test(to(1)) && !/Pop Bir/.test(to(1)));
});
T('an agent can not be a client: refused, the owner is warned', async () => { await contact(501, '+998901110001'); eq(db.client_links.length, 0); ok(/Агент пытается войти/.test(to(900))); ok(!/\$/.test(to(501))); });
T('a changed number → the data closes at once, the owner is told once', async () => {
  await link(); db.agent_cabinets[0].data.clients[0].phone = '+998909999999'; at5('2026-12-28T12:02:00');
  await write(1, 'qarzim'); ok(!/\$/.test(to(1)), to(1)); await M.tick(); await M.tick(); eq(sent.filter(m => /изменили телефон/.test(m.text)).length, 1);
  eq((await app(1, { act: 'boot' })).shops, [{ link: db.client_links[0].id, client: 'Quva Ali', lost: true }]);
});
T('the number moved to another Telegram: the old chat loses the client', async () => { await link(1); await link(2); await write(1, 'qarzim'); ok(!/\$/.test(to(1))); });
T('a client switched off comes back only through the owner, asked at most once an hour', async () => {
  await link(); const l = db.client_links[0]; await press(900, `lx:${l.id}`); eq(l.status, 'off');
  sent = []; await contact(1, '+998901110001'); eq(l.status, 'off'); now = new Date(now.getTime() + 61 * 6e4);
  await contact(1, '+998901110001'); eq(l.status, 'pending'); ok(!/\$/.test(to(1))); await press(900, btn(900, /^la:/)); eq(l.status, 'active');
});

// ── payments
T('payment: dollars and sums of one visit are asked about together, once; «yes»', async () => {
  await link(); pay(1, '2026-12-28T11:00:00', 50); pay(2, '2026-12-28T12:10:00', 300); pay(3, '2026-12-28T12:11:00', 500, 6100000);
  at5('2026-12-28T12:12:00'); await P.syncPays(); eq(sent.length, 0, 'still typing'); at5('2026-12-28T12:18:00'); await Promise.all([P.syncPays(), P.syncPays()]); await P.syncPays();
  eq(sent.filter(m => m.chat_id === 1).length, 1); ok(to(1).includes("$800 ($300 + 6 100 000 so'm)"), to(1)); eq(db.client_receipts.length, 1); eq(to(900), ''); eq(to(501), '');
  await press(1, btn(1, /^vy:/)); eq(db.client_receipts[0].status, 'ok'); eq(to(900), '');
});
T('payment: the agent typed 400 instead of 500 → only the owner knows; the client gives the real sum; closed → he is told', async () => {
  await link(); pay(5, '2026-12-28T12:10:00', 400); at5('2026-12-28T12:18:00'); await M.tick(); 
  await press(2, btn(1, /^vn:/)); eq(db.client_receipts[0].status, 'wait', 'a stranger'); await press(1, btn(1, /^vn:/)); ok(/не сходится/.test(to(900)));
  await write(1, '500'); const r = db.client_receipts[0]; eq([r.status, r.claimed, r.claimed_cur], ['bad', 500, 'USD']); ok(/Клиент говорит: \$500/.test(to(900)) && /внесено: \$400/.test(to(900))); eq([to(501), team.length], ['', 0]);
  sent = []; await press(1, btn2(900)); eq(r.status, 'bad'); eq((await crm({ act: 'close', id: r.id, note: 'Hal qilindi' })).ok, true); eq(r.status, 'closed'); ok(/tekshiruv yakunlandi/.test(to(1)) && /Hal qilindi/.test(to(1)));
});
const btn2 = (_: number) => `vc:${db.client_receipts[0].id}`;
T('payment: «no», but the same sum in sums → settled, the owner sees it', async () => {
  await link(); pay(6, '2026-12-28T12:10:00', 500, 6100000); at5('2026-12-28T12:18:00'); await P.syncPays(); await press(1, btn(1, /^vn:/)); await write(1, "6 mln 100 ming so'm"); eq(db.client_receipts[0].status, 'ok'); ok(/исправился/.test(to(900)));
});
T('payment edited or deleted in LINKO after the client confirmed it → the owner knows; one bad download is not a deletion', async () => {
  await link(); pay(7, '2026-12-28T12:10:00', 500); pay(8, '2026-12-28T15:10:00', 90); at5('2026-12-28T15:18:00'); await P.syncPays(); await press(1, `vy:${db.client_receipts[0].id}`); sent = [];
  files['linko-fast.json'].data.pays[0].amount = '300'; at5('2026-12-28T15:21:00'); await P.syncPays(); await P.syncPays(); eq(sent.filter(m => /изменили/.test(m.text)).length, 1); ok(/Было: \$500/.test(to(900)) && /Стало: \$300/.test(to(900)) && /уже подтвердил/.test(to(900)));
  const all = files['linko-fast.json'].data.pays; sent = []; files['linko-fast.json'].data.pays = [all[0]]; at5('2026-12-28T15:24:00'); await P.syncPays(); await P.syncPays(); eq(sent.length, 0);
  files['linko-fast.json'].data.pays = all; at5('2026-12-28T15:27:00'); await P.syncPays(); files['linko-fast.json'].data.pays = [all[0]]; at5('2026-12-28T15:30:00'); await P.syncPays(); eq(sent.length, 0);
  at5('2026-12-28T15:33:00'); await P.syncPays(); ok(/удалили/.test(to(900)));
});
T('«I have paid»: the owner knows at once; LINKO gets another sum → alarm; the same → the client is told; nothing in a day → once more', async () => {
  await link(); const id = db.client_links[0].id; eq((await app(1, { act: 'paid', link: id, sum: 500, cur: 'USD', whom: 'agent' })).r, 'new'); ok(/говорит, что заплатил/.test(to(900)) && /\$500/.test(to(900))); eq(to(501), '');
  eq((await app(1, { act: 'paid', link: id, sum: 500, cur: 'USD' })).r, 'dup');
  pay(9, '2026-12-28T12:30:00', 400); at5('2026-12-28T12:39:00'); sent = []; await P.syncPays(); eq(db.client_receipts[0].status, 'bad'); ok(/не сходится/.test(to(900))); eq(db.client_claims[0].status, 'matched');
  reset(); await link(); await write(1, "500$ to'ladim"); eq(db.client_claims[0].amount, 500); pay(9, '2026-12-28T12:30:00', 500); at5('2026-12-28T12:39:00'); sent = []; await P.syncPays(); eq(db.client_receipts[0].status, 'ok'); ok(/bazaga tushdi/.test(to(1))); eq(to(900), '');
  reset(); await link(); await write(1, "qarzimni to'ladim"); await write(1, '6 100 000'); eq([db.client_claims[0].amount, db.client_claims[0].cur], [6100000, 'UZS']); at5('2026-12-29T13:00:00'); sent = []; await P.syncPays(); await P.syncPays(); eq(sent.filter(m => /Прошли сутки/.test(m.text)).length, 1);
  // LINKO was first
  reset(); await link(); pay(4, '2026-12-28T12:10:00', 200); at5('2026-12-28T12:18:00'); await P.syncPays(); sent = []; eq((await app(1, { act: 'paid', link: db.client_links[0].id, sum: 200, cur: 'USD' })).r, 'matched'); eq([db.client_receipts[0].status, db.client_claims.length, to(900)], ['ok', 0, '']);
});
T('sums are read as people write them', async () => {
  for (const [s, v, c] of [['500', 500, 'USD'], ['500$', 500, 'USD'], ['6 100 000', 6100000, 'UZS'], ['6.100.000 so‘m', 6100000, 'UZS'], ['1 200$', 1200, 'USD'], ['800.83', 800.83, 'USD'], ['6,1 mln', 6100000, 'UZS'], ['500 ming', 500000, 'UZS'], ['2 mln 500 ming', 2500000, 'UZS'], ['men 350 dollar berdim', 350, 'USD']] as any[]) eq(P.parseMoney(s), { v, cur: c }, s);
  eq(P.parseMoney('bilmayman'), null);
});
T('a new shipped invoice is shown to the client once; an unshipped one is not', async () => {
  await link(); const o = (id: number, status: string) => files['linko-fast.json'].data.orders.push({ id, status, created_date: '2026-12-28T13:00:00', total_price: '250', total_return_price: '0', 'client.name': 'Quva Ali' });
  o(90, '1'); o(91, '3'); o(92, '4'); at5('2026-12-28T13:10:00'); await P.syncInvoices(); await P.syncInvoices(); eq(sent.map(m => m.text.match(/№\d+/)[0]), ['№91']);
});

// ── the app
T('app: a forged, old or foreign signature opens nothing', async () => {
  await link(); const good = await init(1);
  for (const x of ['', good.replace('%22id%22%3A1', '%22id%22%3A2'), await init(1, now.getTime() / 1000 - 90000), await init(1, undefined, '9:other')]) eq((await call('app', { init: x, act: 'boot' })).s, 401, x);
  eq((await app(1, { act: 'boot' })).shops[0].debt, 1300); eq((await app(7, { act: 'boot' })).shops, []);
});
T('app: another client’s invoice, receipt and link are closed', async () => {
  await link(1); await link(2, '+998901110009'); eq((await app(2, { act: 'invoice', id: '77' })).s, 404); eq((await app(1, { act: 'invoice', id: '80' })).s, 404);
  pay(5, '2026-12-28T12:10:00', 400); at5('2026-12-28T12:18:00'); await P.syncPays(); eq((await app(2, { act: 'receipt', id: db.client_receipts[0].id, yes: true })).s, 404); eq((await app(2, { act: 'paid', link: db.client_links[0].id, sum: 5 })).s, 403);
  eq((await app(2, { act: 'boot', as: 'Quva Ali' })).shops[0].client, 'Chust Sir', 'only the owner may look at others');
});
T('app: invoice — goods, discount, conditions of a confirmed offer only, schedule', async () => {
  await link(); const i = await app(1, { act: 'invoice', id: '77' });
  eq([i.items.length, i.items[0].sum, i.items[1].gift, i.disc, i.saved, i.bonus, i.cond, i.parts.length], [2, 1300, true, 10, 144.44, '5 filtr', 'AKSIYA', 3]); eq((await app(1, { act: 'invoice', id: '60' })).bonus, '');
});
T('app: order → the agent AND the owner, prices from the list only; the agent has not pressed Start → his JUMAVOY', async () => {
  await link(); const l = db.client_links[0].id, p = (await app(1, { act: 'boot' })).price; ok(p.length > 40 && !p.some((x: any) => x.brand === 'DELPIN'));
  eq((await app(1, { act: 'order', link: l, items: [{ name: 'X', pack: '1', qty: 3, price: 0.01 }] })).s, 400);
  eq((await app(1, { act: 'order', link: l, items: [{ name: p[0].name, pack: p[0].pack, qty: 8 }] })).ok, true); ok(/8 dona \(2 karobka\)/.test(to(501)) && /8 dona/.test(to(900)));
  await press(502, btn(501, /^rk:/)); eq(db.client_requests[0].status, 'new'); await press(501, btn(501, /^rk:/)); eq(db.client_requests[0].status, 'accepted'); ok(/bog'lanadi/.test(to(1)));
  blocked.add(501); await app(1, { act: 'order', link: l, items: [{ name: p[0].name, pack: p[0].pack, qty: 1 }] }); eq(team.length, 1);
});
T('questions and complaints: the owner only; his reply in Telegram or in the CRM reaches the client', async () => {
  await link(); await write(1, 'Agent haqida shikoyatim bor'); eq(db.client_talk[0].kind, 'complaint'); ok(/Жалоба/.test(to(900))); eq([to(501), team.length], ['', 0]);
  const mid = db.client_talk[0].owner_msg; await msg(900, { text: 'Hal qilamiz', reply_to_message: { message_id: mid } }); ok(/rahbari:\nHal qilamiz/.test(to(1))); ok(db.client_talk[0].read_at);
  eq((await app(1, { act: 'talk', text: 'Rahmat' })).talk.length, 3); eq((await crm({ act: 'say', chat: 1, text: 'Arzimaydi' })).ok, true); ok(/Arzimaydi/.test(to(1)));
  await msg(1, { voice: { file_id: 'f' }, message_id: 44 }); ok(sent.some(m => m.m === 'copyMessage' && m.chat_id === 900 && m.message_id === 44));
});
T('the app button: in the owner’s /start and next to the message field for everyone', async () => {
  await write(900, '/start'); ok(/client\.html/.test(JSON.stringify(sent[0].reply_markup))); await M.tick(); ok(calls.some(([m, b]) => m === 'setChatMenuButton' && !b.chat_id && /client\.html/.test(b.menu_button.web_app.url)));
});
T('owner: looks at any client’s app, changes nothing', async () => {
  await link(); const b = await app(900, { act: 'boot' }); ok(b.all.includes('Chust Sir')); const v = await app(900, { act: 'boot', as: 'Quva Ali' }); eq([v.view, v.shops[0].debt], [true, 1300]);
  eq((await app(900, { act: 'invoice', as: 'Quva Ali', id: '77' })).items.length, 2); eq((await app(900, { act: 'talk', as: 'Quva Ali', text: 'x' })).s, 403);
  for (const x of ['Quva Ali', 'Али Кува', '/test quva ali']) { sent = []; await write(900, x); ok(to(900).includes('$1 300'), x + to(900)); } eq(to(1), '');
});

// ── the CRM and broadcasts
T('crm: only the people on the list', async () => { for (const w of ['rop', 'nobody', '']) eq((await crm({ act: 'home' }, w)).s, 403); const h = await crm({ act: 'home' }); eq([h.s, h.clients.length, h.auto], [200, 5, true]); });
T('broadcast: by group, each client once, a blocked one is counted', async () => {
  await link(1); await link(2, '+998901110009'); await link(3, '+998901110002'); blocked.add(3);
  eq((await crm({ act: 'audience', to: { kind: 'city', value: 'Quva' } })).n, 2); eq((await crm({ act: 'audience', to: { kind: 'agent', value: 'Agent B' } })).n, 1); eq((await crm({ act: 'audience', to: { kind: 'debt' } })).n, 1);
  sent = []; await crm({ act: 'cast', text: 'Yangi aksiya', to: { kind: 'all' } }); await M.tick(); eq(sent.filter(m => /Yangi aksiya/.test(m.text)).map(m => m.chat_id), [1, 2]);
  const c = (await crm({ act: 'home' })).casts[0]; eq([c.total, c.sent, c.failed], [3, 2, 1]);
});

// ── reminders
T('reminders go by themselves: once a day, not in the evening, on Sunday, with old data or when switched off', async () => {
  const at = '2026-12-28T12:05:00'; await link(); at5(at); await M.tick(); await Promise.all([M.tick(), M.tick()]); eq(sent.filter(m => m.chat_id === 1).length, 1); ok(to(1).includes("o'tgan: $100") && to(1).includes('Bugun') && to(1).includes('Umumiy qarz: $1 300'), to(1));
  for (const [f, name] of [[() => at5('2026-12-28T20:05:00'), 'evening'], [() => at5('2026-12-27T12:05:00'), 'Sunday'], [() => { at5(at); files['linko-fast.json'].at = '2026-12-28T04:00:00Z'; }, 'old data'], [() => { at5(at); db.client_settings[0].value = false; }, 'off'], [() => { at5(at); db.client_links[0].muted = true; }, 'muted'], [() => { at5(at); db.client_links[0].remind = false; }, 'client off'],
    [() => { at5(at); files['linko-fast.json'].data.bal[0].b = 0; }, 'no debt'], [() => { at5(at); pay(1, '2026-12-28T09:00:00', 5); }, 'paid today'], [() => { at5(at); db.client_claims.push({ id: 99, chat_id: 1, client: 'Quva Ali', status: 'new', created_at: now.toISOString() }); }, 'says he paid']] as [() => void, string][]) {
    reset(); await link(); f(); await M.tick(); eq(to(1), '', name);
  }
});
T('3 days and 1 day before; an old debt every 3 days', async () => {
  const only = (d: number) => { files['inst-state.json'].clients[0].orders[0].parts = [{ d: day(d), s: 1300 }]; };
  only(3); await link(); at5('2026-12-28T12:05:00'); await M.tick(); ok(/3 kundan keyin to'lanadi: \$1 300/.test(to(1)), to(1)); at5('2026-12-29T12:05:00'); sent = []; await M.tick(); eq(to(1), ''); at5('2026-12-30T12:05:00'); await M.tick(); ok(/Ertaga/.test(to(1)));
  reset(); only(-5); await link(); at5('2026-12-28T12:05:00'); await M.tick(); eq(db.client_reminders.length, 1); at5('2026-12-29T12:05:00'); await M.tick(); eq(db.client_reminders.length, 1); at5('2026-12-31T12:05:00'); await M.tick(); eq(db.client_reminders.length, 2);
});
T('promise → the agent; an hour without an answer → the owner once', async () => {
  await link(); await write(1, 'juma kuni tolayman'); const y = btn(1, /^rq:[1-9]/); await press(1, y); await press(1, y); eq(db.client_requests.map(r => r.kind), ['promise']); ok(/vaʼdasi/.test(to(501)));
  now = new Date(now.getTime() + 61 * 6e4); sent = []; await M.tick(); await M.tick(); eq(sent.filter(m => /больше часа/.test(m.text)).length, 1);
});
T('the client’s buttons work only on the own link; mute and /eslat', async () => {
  await link(1); await link(2, '+998901110002'); const l = db.client_links[0]; await press(2, `mu:${l.id}`); eq(l.muted, false); await press(1, `mu:${l.id}`); eq(l.muted, true); await write(1, '/eslat'); eq(l.muted, false);
  await press(1, `lx:${l.id}`); await press(501, `lx:${l.id}`); eq(l.status, 'active');
});
T('prices only from the price list', async () => { await link(); await write(1, 'Golden Booster 5W-30 narxi qancha'); ok(to(1).includes('$31.98') && !/DELPIN/.test(to(1)), to(1)); sent = []; await write(1, 'Mitanol narxiga skidka bormi'); ok(!/\$/.test(to(1))); ok(/skidka/.test(to(900))); });
T('what is meant: paid, debt, promise', async () => {
  for (const t of ["qarzimni to'ladim", "to'lov qildim", "kecha to'lab qo'ydim", 'pul tashladim', 'я уже оплатил', 'Перевёл вчера']) eq(M.quick(t)?.intent, 'paid', t);
  for (const t of ["qancha to'layman?", "qachon to'lashim kerak", 'сколько мне платить', 'qarzim qancha']) eq(M.quick(t)?.intent, 'debt', t);
  for (const t of ["ertaga to'layman", 'juma kuni qarzimni beraman', 'завтра оплачу']) eq(M.quick(t)?.intent, 'promise', t);
});
T('entry: wrong secret, wrong schedule password, no token', async () => {
  const post = (h: any, u = 'https://f.test/') => M.serve(new Request(u, { method: 'POST', headers: h, body: JSON.stringify({ update_id: 1, message: { chat: { id: 1, type: 'private' }, from: from(1), text: 'x' } }) }));
  eq((await post({ 'x-telegram-bot-api-secret-token': 'no' })).status, 403); eq((await post({}, 'https://f.test/?cron=1')).status, 403); eq((await post({ 'x-client-cron': 'good' }, 'https://f.test/?cron=1')).status, 200); eq(sent.length, 0);
  await post({ 'x-telegram-bot-api-secret-token': await M.webhookSecret() }); await post({ 'x-telegram-bot-api-secret-token': await M.webhookSecret() }); eq(sent.length, 1);
  E.set('CLIENT_TG_TOKEN', ''); eq(await (await post({ 'x-client-cron': 'good' }, 'https://f.test/?cron=1')).text(), 'no token'); eq((await app(1, { act: 'boot' })).s, 401);
});
T('the tables do not exist yet → a polite answer, no crash', async () => {
  for (const k of Object.keys(db)) if (k.startsWith('client_')) delete db[k];
  const r = await M.serve(new Request('https://f.test/', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': await M.webhookSecret() }, body: JSON.stringify({ update_id: 9, message: { chat: { id: 1, type: 'private' }, from: from(1), text: 'x' } }) }));
  eq(r.status, 200); ok(/Xatolik/.test(to(1)));
});
T('a group in the settings is not taken for the owner', async () => {
  E.set('CLIENT_OWNER_CHAT', ''); E.set('TEAM_REPORT_CHAT', '-100'); E.set('ALLOWED_USERS', '901, 902');
  try { await contact(1, '+998901110001'); ok(/Подключился/.test(to(901))); eq(to(-100), ''); } finally { E.set('CLIENT_OWNER_CHAT', '900'); }
});
T('a client is found by any spelling', async () => {
  const N = ["Farg'ona Fozilxon", "Farg'ona Fozilxon GB", 'Quva Alisher', 'Quva Alisher Spets', 'Uychi Foziljon', 'Yozyovon Valisher'];
  eq(M.findNames('Fozilxon fargona', N), N.slice(0, 2)); eq(M.findNames('Фозилхон Фаргона', N), N.slice(0, 2)); eq(M.findNames('Quva Alisher', N), ['Quva Alisher']); eq(M.findNames('zzzz', N), []);
  eq([M.shopKey('Quva Alisher Spets') === M.shopKey('Quva Alisher'), M.shopKey('Chimyon Zumda') === M.shopKey('Chimyon Nurmuhammad')], [true, false]); void K;
});
