// deno test -A index.test.ts — no network: Supabase, Telegram and Gemini are replaced by a fake fetch. All people here are invented.
// deno-lint-ignore-file no-explicit-any
const E = (globalThis as any).Deno.env, test = (globalThis as any).Deno.test;
for (const [k, v] of Object.entries({ CLIENT_BOT_TEST: '1', SUPABASE_URL: 'https://sb.test', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_test', CLIENT_TG_TOKEN: '1:test', CLIENT_OWNER_CHAT: '900', CLIENT_GEMINI_KEY: '' })) E.set(k, v);
const M = await import('./index.ts');
const ok = (v: any, msg = '') => { if (!v) throw new Error(msg || 'expected true'); };
const eq = (a: any, b: any, msg = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}\n got ${JSON.stringify(a)}\nwant ${JSON.stringify(b)}`); };

const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222';
let now = new Date(), db: Record<string, any[]>, sent: any[], edits: any[], alerts: any[], ai: any[], aiBodies: string[], blocked: Set<number>, ids = 0;
M._setClock(() => now);
const day = (k: number) => new Date(Date.parse('2026-12-28T00:00:00Z') + k * 864e5).toISOString().slice(0, 10); // 28.12.2026 is a Monday

function reset() {
  now = new Date('2026-12-28T07:00:00Z'); // 12:00 in Tashkent
  sent = []; edits = []; alerts = []; ai = []; aiBodies = []; blocked = new Set(); ids = 0; M._reset();
  E.set('CLIENT_GEMINI_KEY', ''); E.set('CLIENT_REMIND_AUTO', ''); E.set('CLIENT_TG_TOKEN', '1:test');
  const cl = (name: string, phone: string, debt: number, o: any = {}) => ({ name, phone, debt, plan: 4321, pool: 8765, landmark: 'SECRET PLACE', lastPay: day(-9), promise: null, ...o });
  const part = (d: number, s: number) => ({ d: day(d), s, u: s, st: d < 0 ? 'late' : 'wait' });
  db = {
    agent_cabinets: [
      { agent_id: A, updated_at: '2026-12-28T06:30:00Z', data: { agent: 'Agent A', data_at: day(0),
        clients: [cl('Quva Ali', '+998901110001', 1300), cl('Quva Vali', '+998901110002', 0), cl('Pop Bir', '+998901110003', 10), cl('Pop Ikki', '+998901110003', 20)],
        cal: [{ d: day(-5), s: 100, st: 'late', kind: 'spec', client: 'Quva Ali', why: 'INTERNAL' }, { d: day(-5), s: 100, st: 'late', kind: 'prom', client: 'Quva Ali' }, { d: day(0), s: 200, st: 'wait', kind: 'spec', client: 'Quva Ali' }, { d: day(7), s: 1000, st: 'wait', kind: 'spec', client: 'Quva Ali' }],
        cards: { 'Quva Ali': { ord: [{ id: '77', d: day(-12), s: 1300, left: 1300, parts: [part(-5, 100), part(0, 200), part(7, 1000)] }], buy: [{ d: day(-12), p: 'Mitanol 5W-30', q: 4 }] } }, contracts: { long: [] } } },
      { agent_id: B, updated_at: '2026-12-28T06:30:00Z', data: { agent: 'Agent B', data_at: day(0), clients: [cl('Chust Sir', '+998901110009', 777)], cal: [], cards: {}, contracts: { long: [] } } },
    ],
    team_users: [{ chat_id: 501, user_id: A, profiles: { role: 'agent', is_active: true } }, { chat_id: 502, user_id: B, profiles: { role: 'agent', is_active: true } }],
    client_chats: [], client_links: [], client_requests: [], client_reminders: [], client_messages: [], client_usage: [],
  };
}
const DEF: Record<string, any> = { client_chats: { state: {}, unknown_told: false, lang: 'uz' }, client_links: { remind: false, muted: false, escalated_at: null }, client_requests: { status: 'new', escalated_at: null }, client_reminders: { status: 'wait', note: '' } };
const UNIQ: Record<string, string[]> = { client_chats: ['chat_id'], client_links: ['chat_id', 'client'], client_reminders: ['chat_id', 'client', 'day'] };
const at = (row: any, path: string) => path.split(/->>?/).reduce((v, k) => v?.[k], row);
// a small PostgREST: the filters the bot uses; an unknown one fails the test instead of being ignored
function rest(url: string, method: string, body: any) {
  const u = new URL(url), name = u.pathname.split('/').slice(3).join('/');
  if (name === 'rpc/client_usage_add') return ++ids;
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
  if (method === 'PATCH') for (const r of rows) Object.assign(r, structuredClone(body));
  const sel = u.searchParams.get('select') || '*';
  if (sel.includes(':')) rows = rows.map(r => Object.fromEntries(sel.split(',').map(p => { const [a, b] = p.includes(':') ? p.split(':') : [p, p]; return [a, at(r, b)]; })));
  return structuredClone(rows);
}
// deno-lint-ignore require-await
(globalThis as any).fetch = async (input: any, init: any = {}) => {
  const url = String(input), body = init.body ? JSON.parse(init.body) : undefined, J = (v: any, s = 200) => new Response(JSON.stringify(v), { status: s });
  if (url.startsWith('https://api.telegram.org/file/')) return new Response(new Uint8Array([1, 2, 3]));
  if (url.startsWith('https://api.telegram.org/')) {
    const m = url.split('/').pop();
    if (m === 'sendMessage') { if (blocked.has(body.chat_id)) return J({ ok: false, description: 'blocked' }, 403); sent.push(body); return J({ ok: true, result: { message_id: sent.length } }); }
    if (m === 'editMessageText') edits.push(body); if (m === 'answerCallbackQuery') alerts.push(body);
    return J({ ok: true, result: { file_path: 'x.oga' } });
  }
  if (url.includes('generativelanguage')) { aiBodies.push(init.body); return ai.length ? J({ candidates: [{ content: { parts: [{ text: JSON.stringify(ai.shift()) }] } }] }) : J({}, 429); }
  return J(rest(url, init.method || 'GET', body));
};

const from = (id: number) => ({ id, first_name: 'Test', language_code: 'uz' });
const msg = (id: number, o: any) => M.handle({ message: { chat: { id, type: 'private' }, from: from(id), ...o } });
const write = (id: number, text: string) => msg(id, { text });
const contact = (id: number, phone: string, owner = id) => msg(id, { contact: { phone_number: phone, user_id: owner } });
const press = (id: number, data: string) => M.handle({ callback_query: { id: '1', from: { id }, data, message: { message_id: 5, text: 'card', chat: { id } } } });
const to = (id: number) => sent.filter(m => m.chat_id === id).map(m => m.text).join('\n---\n');
const btn = (id: number, re: RegExp): string => { const b = sent.filter(m => m.chat_id === id).flatMap(m => (m.reply_markup?.inline_keyboard || []).flat()).filter((x: any) => re.test(x.callback_data)).pop(); if (!b) throw new Error(`no button ${re} for ${id}`); return b.callback_data; };
const link = async (id = 1, phone = '+998901110001') => { await contact(id, phone); sent = []; };
const T = (name: string, f: () => Promise<void>) => test(name, async () => { reset(); await f(); });

T('own number → linked; the debt is counted once, internal fields never go out', async () => {
  await write(1, '/start'); ok(sent[0].reply_markup.keyboard[0][0].request_contact);
  await contact(1, '998901110001'); ok(/Ulandi: Quva Ali/.test(to(1))); ok(/Подключился клиент: Quva Ali/.test(to(900)));
  sent = []; await write(1, '💰 Qarzim');
  const t = to(1); ok(t.includes('Umumiy qarz: $1 300'), t); ok(t.includes("o'tgan: $100"), t); ok(t.includes("Bugun to'lanadi: $200"), t); ok(t.includes('04.01.2027 — $1 000'), t); ok(t.includes("Ma'lumot: 28.12.2026. Bugungi to'lovlar") && !t.includes('11:30'), t);
  ok(!/INTERNAL|SECRET|4321|8765/.test(t));
  sent = []; await write(1, '📦 Buyurtmalarim'); ok(/№77 — \$1 300, qoldi \$1 300/.test(to(1)), to(1)); ok(to(1).includes('Mitanol 5W-30 × 4'));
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
T('a shared number shows nothing until the agent confirms; another agent can not', async () => {
  await contact(1, '+998901110003'); eq(db.client_links.map(l => l.status), ['pending', 'pending']); ok(!/Pop|\$/.test(to(1)), to(1));
  await write(1, 'qarzim qancha'); ok(!/Pop|\$/.test(to(1)));
  const yes = btn(501, /^la:/); await press(502, yes); eq(db.client_links.filter(l => l.status === 'active').length, 0); await press(1, yes); eq(db.client_links.filter(l => l.status === 'active').length, 0);
  await press(501, yes); eq(db.client_links.filter(l => l.status === 'active').map(l => l.client), ['Pop Ikki']);
  sent = []; await write(1, 'qarzim qancha'); ok(/Pop Ikki/.test(to(1)) && !/Pop Bir/.test(to(1)));
});
T('a renamed client, a changed number → the data closes at once', async () => {
  await link(); db.agent_cabinets[0].data.clients[0].phone = '+998909999999'; M._reset();
  await write(1, 'qarzim'); ok(!/\$/.test(to(1)), to(1)); ok(to(1).includes('topa olmadim'));
});
T('the number moved to another Telegram: the old chat loses the client', async () => { await link(1); await link(2); await write(1, 'qarzim'); ok(!/\$/.test(to(1))); });
T('asking about another client shows only the own debt', async () => { await link(); await write(1, 'Chust Sir qarzi qancha?'); ok(!/777|Chust/.test(to(1)), to(1)); });

T('order: one confirmation, a double tap sends it once, the agent answers, a stranger can not', async () => {
  await link(); await write(1, '🛒 Buyurtma berish'); await write(1, 'Mitanol 5W-30 4L 5 karobka'); eq(db.client_requests.length, 0);
  const y = btn(1, /^rq:[1-9]/); await press(1, y); await press(1, y); eq(db.client_requests.length, 1);
  ok(/Buyurtma/.test(to(501)) && /5 karobka/.test(to(501)));
  const rk = btn(501, /^rk:/); await press(502, rk); await press(1, rk); eq(db.client_requests[0].status, 'new');
  sent = []; await press(501, rk); await press(501, rk); eq(db.client_requests[0].status, 'accepted'); eq(sent.filter(m => m.chat_id === 1).length, 1);
});
T('the agent has not pressed Start → the owner gets the card and may answer', async () => {
  await link(); blocked.add(501); await write(1, "skidka bo'ladimi?"); await press(1, btn(1, /^rq:[1-9]/));
  ok(/не получил/.test(to(900))); await press(900, btn(900, /^rk:/)); eq(db.client_requests[0].status, 'accepted');
});
T('nobody is reachable → the client is not told «sent»', async () => { await link(); blocked.add(501); blocked.add(900); await write(1, '👤 Agentga yozish'); await write(1, 'salom'); await press(1, btn(1, /^rq:[1-9]/)); ok(!to(1).includes('yuborildi')); });
T('an hour without an answer → the owner is told once', async () => {
  await link(); await write(1, 'juma kuni tolayman'); await press(1, btn(1, /^rq:[1-9]/)); eq(db.client_requests[0].kind, 'promise');
  now = new Date(now.getTime() + 61 * 6e4); sent = []; await M.tick(); await M.tick(); eq(sent.filter(m => /больше часа/.test(m.text)).length, 1);
});
T('prices only from the price list; discounts and unknown texts go to the agent', async () => {
  await link(); await write(1, 'Golden Booster 5W-30 narxi qancha'); ok(to(1).includes('$31.98') && to(1).includes('Prays-list'), to(1));
  sent = []; await write(1, 'Mitanol narxiga skidka bormi'); ok(!/\$/.test(to(1))); btn(1, /^rq:/);
  sent = []; await write(1, 'qwerty zzz'); btn(1, /^rq:/);
});
T('AI: gets no client data; an answer with money or a promise is not shown', async () => {
  await link(); E.set('CLIENT_GEMINI_KEY', 'k');
  ai = [{ intent: 'advice', reply: 'Qishda 5W-30 sovuqda yengil aylanadi.' }]; await write(1, 'Qishda qaysi moy yaxshi'); ok(to(1).includes('yengil aylanadi'));
  ok(!/Quva|1300|90111/.test(aiBodies[0]));
  sent = []; ai = [{ intent: 'advice', reply: 'Sizga 20% chegirma qilamiz' }]; await write(1, 'Qaysi biri zoʻr moy'); ok(!to(1).includes('20%')); btn(1, /^rq:/);
  sent = []; ai = [{ intent: 'debt', heard: 'mening hisobim' }]; await msg(1, { voice: { file_id: 'f', duration: 3 } }); ok(to(1).includes('$1 300'));
  sent = []; ai = []; await msg(1, { voice: { file_id: 'f', duration: 3 } }); ok(to(1).includes('yozib yuboring'));
});

const plan = async () => { await link(); await press(900, `lr:${db.client_links[0].id}`); sent = []; await M.tick(); };
T('reminders are off by default; on → first the owner, then the client, once a day', async () => {
  await link(); await M.tick(); eq(db.client_reminders.length, 0);
  reset(); await plan(); eq(to(1), ''); eq(db.client_reminders.length, 1); await M.tick(); await Promise.all([M.tick(), M.tick()]); eq(db.client_reminders.length, 1);
  const ms = btn(900, /^ms:/); await press(1, ms); await press(501, ms); eq(to(1), '');
  await Promise.all([press(900, ms), press(900, ms)]); eq(sent.filter(m => m.chat_id === 1).length, 1);
  ok(to(1).includes("o'tgan: $100") && to(1).includes('Bugun') && to(1).includes('Umumiy qarz: $1 300'), to(1)); eq(db.client_reminders[0].status, 'sent');
});
T('paid, another sum, old data, evening, muted between the plan and ✅ → not sent', async () => {
  const c = () => db.agent_cabinets[0];
  for (const [f, why] of [
    [() => { c().data.clients[0].lastPay = day(0); }, 'сегодня была оплата'], [() => { c().data.clients[0].debt = 0; }, 'долга нет'],
    [() => { c().data.cards['Quva Ali'].ord[0].parts[0].u = 50; c().data.cal.splice(1, 1); }, 'суммы изменились'], 
    [() => { now = new Date('2026-12-28T15:00:00Z'); }, 'нерабочее'], [() => { db.client_links[0].muted = true; }, 'выключены'], [() => { now = new Date('2026-12-29T07:00:00Z'); }, 'другой день'],
  ] as [() => void, string][]) {
    reset(); await plan(); const b = btn(900, /^ms:/); f(); await press(900, b);
    eq(to(1), '', why); const e = edits.pop().text; ok(e.includes(why), why + ' / ' + e); eq(db.client_reminders[0].status, 'skipped');
  }
});
T('old data, Sunday, night → nothing is even proposed', async () => {
  for (const f of [() => { db.agent_cabinets[0].updated_at = '2026-12-28T02:00:00Z'; }, () => { now = new Date('2026-12-27T07:00:00Z'); }, () => { now = new Date('2026-12-28T00:00:00Z'); }]) { reset(); await link(); db.client_links[0].remind = true; f(); M._reset(); await M.tick(); eq(db.client_reminders.length, 0); }
});
T('an old debt is not repeated every day, nor after «I have paid»', async () => {
  const only = () => { const d = db.agent_cabinets[0].data; d.cards['Quva Ali'].ord[0].parts = [{ d: day(-5), s: 100, u: 100, st: 'late' }]; d.cal = d.cal.slice(0, 1); };
  only(); await plan(); await press(900, btn(900, /^ms:/)); eq(db.client_reminders[0].status, 'sent');
  const next = (k: number) => { now = new Date(Date.parse('2026-12-28T07:00:00Z') + k * 864e5); db.agent_cabinets[0].data.data_at = day(k); db.agent_cabinets[0].updated_at = now.toISOString(); M._reset(); };
  next(1); await M.tick(); eq(db.client_reminders.length, 1); next(3); await M.tick(); eq(db.client_reminders.length, 2);
  reset(); only(); await link(); await press(1, `pd:${db.client_links[0].id}`); await press(1, `pd:${db.client_links[0].id}`); eq(db.client_requests.length, 1);
  db.client_links[0].remind = true; await M.tick(); eq(db.client_reminders.length, 0);
});
T('the client’s buttons work only on the own link; mute and /eslat', async () => {
  await link(1); await link(2, '+998901110002'); const l = db.client_links[0];
  await press(2, `mu:${l.id}`); await press(2, `pd:${l.id}`); eq([l.muted, db.client_requests.length], [false, 0]);
  await press(1, `mu:${l.id}`); eq(l.muted, true); await write(1, '/eslat'); eq(l.muted, false);
  await press(1, `lr:${l.id}`); await press(501, `lx:${l.id}`); eq([l.remind, l.status], [false, 'active']);
});
T('Telegram did not deliver → failed, the owner sees it', async () => { await plan(); blocked.add(1); await press(900, btn(900, /^ms:/)); eq(db.client_reminders[0].status, 'failed'); ok(/не доставил/.test(edits.pop().text)); });
T('owner: /test shows the client’s view and sends the client nothing; /clients; «send all»', async () => {
  await write(900, '/test quva ali'); ok(to(900).includes('$1 300')); ok(/Напоминание:/.test(to(900)));
  await write(1, '/test quva ali'); ok(!/\$/.test(to(1)));
  await plan(); await write(900, '/clients'); await write(900, '/reminders'); await press(900, btn(900, /^ma:/)); eq(db.client_reminders[0].status, 'sent');
});
T('entry: wrong secret, wrong schedule password, no token', async () => {
  const post = (h: any, u = 'https://f.test/') => M.serve(new Request(u, { method: 'POST', headers: h, body: JSON.stringify({ update_id: 1, message: { chat: { id: 1, type: 'private' }, from: from(1), text: 'x' } }) }));
  eq((await post({ 'x-telegram-bot-api-secret-token': 'no' })).status, 403); eq((await post({}, 'https://f.test/?cron=1')).status, 403); eq((await post({ 'x-client-cron': 'good' }, 'https://f.test/?cron=1')).status, 200); eq(sent.length, 0);
  await post({ 'x-telegram-bot-api-secret-token': await M.webhookSecret() }); await post({ 'x-telegram-bot-api-secret-token': await M.webhookSecret() }); eq(sent.length, 1);
  E.set('CLIENT_TG_TOKEN', ''); eq(await (await post({ 'x-client-cron': 'good' }, 'https://f.test/?cron=1')).text(), 'no token');
});
T('the tables do not exist yet → a polite answer, no crash', async () => {
  for (const k of Object.keys(db)) if (k.startsWith('client_')) delete db[k];
  const r = await M.serve(new Request('https://f.test/', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': await M.webhookSecret() }, body: JSON.stringify({ update_id: 9, message: { chat: { id: 1, type: 'private' }, from: from(1), text: 'x' } }) }));
  eq(r.status, 200); ok(/Xatolik/.test(to(1)));
});

T('a client switched off comes back only through a person; the card is repeated once an hour, then the owner is asked', async () => {
  await link(); const l = db.client_links[0]; await press(900, `lx:${l.id}`); eq(l.status, 'off');
  sent = []; await contact(1, '+998901110001'); eq(l.status, 'off', 'within an hour'); now = new Date(now.getTime() + 61 * 6e4);
  await contact(1, '+998901110001'); eq(l.status, 'pending'); btn(501, /^la:/); ok(!/\$/.test(to(1)));
  sent = []; await contact(1, '+998901110001'); eq(to(501), ''); await write(1, 'salom'); ok(to(1).includes('tasdiqlashi kerak'));
  now = new Date(now.getTime() + 61 * 6e4); await M.tick(); await M.tick(); eq(sent.filter(m => /больше часа не подтвердил/.test(m.text)).length, 1);
  await press(900, btn(900, /^la:/)); eq(l.status, 'active');
});
T('«I have paid» in words goes to the agent; «how much / when» shows the debt', async () => {
  for (const t of ["qarzimni to'ladim", "to'lov qildim", "kecha to'lab qo'ydim", 'pul tashladim', 'я уже оплатил', 'Перевёл вчера']) eq(M.quick(t)?.intent, 'paid', t);
  for (const t of ["qancha to'layman?", "qachon to'lashim kerak", 'сколько мне платить', 'qarzim qancha']) eq(M.quick(t)?.intent, 'debt', t);
  for (const t of ["ertaga to'layman", 'juma kuni qarzimni beraman', 'завтра оплачу']) eq(M.quick(t)?.intent, 'promise', t);
  await link(); await write(1, "qarzimni to'ladim"); await press(1, btn(1, /^rq:[1-9]/)); eq(db.client_requests[0].kind, 'paid');
});
T('the answer to the bot’s question is kept, a new question is answered, an old question is forgotten', async () => {
  await link(); await write(1, "📅 Qachon to'layman"); await write(1, 'juma, qarzni yopaman'); await press(1, btn(1, /^rq:[1-9]/)); eq(db.client_requests[0].kind, 'promise');
  await write(1, '🛒 Buyurtma berish'); sent = []; await write(1, 'qarzim qancha?'); ok(to(1).includes('$1 300'));
  await write(1, '🛒 Buyurtma berish'); now = new Date(now.getTime() + 20 * 6e4); sent = []; await write(1, 'qarzim'); ok(to(1).includes('$1 300'));
});
T('the client answered after the card was made → the reminder is not sent', async () => {
  await plan(); const b = btn(900, /^ms:/); await write(1, "to'lov qildim"); await press(1, btn(1, /^rq:[1-9]/)); sent = []; await press(900, b);
  eq(to(1), ''); eq(db.client_reminders[0].status, 'skipped');
});
T('old data at ✅ → not sent, and the same card works after the CRM is refreshed', async () => {
  for (const f of [() => { db.agent_cabinets[0].updated_at = '2026-12-28T02:00:00Z'; }, () => { db.agent_cabinets[0].data.data_at = day(-1); }]) {
    reset(); await plan(); const b = btn(900, /^ms:/), keep = structuredClone(db.agent_cabinets); f(); await press(900, b); eq(to(1), ''); ok(/не свежие/.test(to(900))); eq([db.client_reminders[0].status, edits.length], ['wait', 0]);
    db.agent_cabinets = keep; await press(900, b); eq(db.client_reminders[0].status, 'sent');
  }
});
T('a group in the settings is not taken for the owner', async () => {
  E.set('CLIENT_OWNER_CHAT', ''); E.set('TEAM_REPORT_CHAT', '-100'); E.set('ALLOWED_USERS', '901, 902');
  try { await contact(1, '+998901110001'); ok(/Подключился/.test(to(901))); eq(to(-100), ''); } finally { E.set('CLIENT_OWNER_CHAT', '900'); }
});

T('owner: a client is found by any spelling; several → buttons with names; the client gets nothing', async () => {
  const N = ["Farg'ona Fozilxon", "Farg'ona Fozilxon GB", 'Quva Alisher', 'Quva Alisher Spets', 'Uychi Foziljon', 'Yozyovon Valisher'];
  eq(M.findNames('Fozilxon fargona', N), N.slice(0, 2)); eq(M.findNames('Фозилхон Фаргона', N), N.slice(0, 2)); eq(M.findNames("farg'ona fozilxon", N), [N[0]]);
  eq(M.findNames('Quva Alisher', N), ['Quva Alisher']); eq(M.findNames('quva alisher spets', N), ['Quva Alisher Spets']); eq(M.findNames('Quva Ali', N), N.slice(2, 4)); ok(M.findNames('Fazilxon', N).includes(N[0])); eq(M.findNames('zzzz', N), []);
  for (const q of ['test Quva Ali', 'Quva Ali', 'Али Кува', '/test quva ali']) { sent = []; await write(900, q); ok(to(900).includes('$1 300'), q + to(900)); }
  sent = []; await write(900, 'Quva'); eq(sent[0].reply_markup.keyboard.map((r: any) => r[0].text), ['Quva Ali', 'Quva Vali']); ok(!/\$/.test(to(900)));
  await write(1, 'Quva Ali'); ok(!/\$|Quva/.test(to(1))); eq(to(1).includes('raqam'), true);
});
