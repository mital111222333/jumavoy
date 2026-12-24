// deno test -A academy.test.ts — MITAL Academy: login through the bot and the API of the site (no network, tables in memory)
// deno-lint-ignore-file no-explicit-any
import { makeAcademy, AC_START } from './academy.ts';
import { fakeDb } from './academy.fake.ts';
const eq = (a: any, b: any, msg = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}\n got ${JSON.stringify(a)}\nwant ${JSON.stringify(b)}`); };
const ok = (v: any, msg = 'expected true') => { if (!v) throw new Error(msg); };

function world(agents: Record<number, string> = {}) {
  const db = fakeDb(), sent: any[] = [], logs: string[] = [];
  const A = makeAcademy({ sb: db.sb, tg: async () => ({ ok: true }), say: async (chat, text, kb, priv) => { sent.push({ chat, text, kb, priv }); }, agentName: async c => agents[c] || null,
    botName: async () => 'test_bot', upload: async p => 'https://sb.test/' + p, siteUrl: () => 'https://site.test/academy/', cors: { 'Access-Control-Allow-Origin': '*' }, log: m => logs.push(m) });
  const call = async (op: string, b: any = {}, tok = '') => { const r = await A.api(new Request('https://x/team-bot/academy', { method: 'POST', headers: tok ? { authorization: 'Bearer ' + tok } : {}, body: JSON.stringify({ op, ...b }) })); return { s: r.status, ...(await r.json()) }; };
  const from = (id: number) => ({ id, first_name: 'Ali', last_name: 'V.', username: 'ali' });
  const press = (id: number, url: string) => A.start(id, url.split('start=')[1], from(id));
  const contact = (id: number, owner = id) => A.contact({ chat: { id }, from: from(id), contact: { user_id: owner, phone_number: '+998 90 123-45-67' } });
  const button = (id: number) => A.button({ id: '1', from: from(id), message: { chat: { id } }, data: sent.at(-1).kb.inline_keyboard[0][0].callback_data });
  const login = async (id: number) => { const l = await call('start'); await press(id, l.url); if (sent.at(-1).kb?.keyboard) await contact(id); else await button(id); return (await call('poll', { secret: l.secret })).token as string; };
  return { ...db, A, sent, logs, call, press, contact, button, login };
}

Deno.test('a newcomer: link → Start → his number → the site is signed in, once', async () => {
  const w = world(), l = await w.call('start');
  ok(/^https:\/\/t\.me\/test_bot\?start=ac_[0-9a-f]{32}$/.test(l.url)); ok(!l.url.includes(l.secret), 'the secret never goes to Telegram');
  ok(AC_START.test(l.url.split('start=')[1]));
  eq((await w.call('poll', { secret: l.secret })).state, 'wait');
  await w.press(1, l.url); ok(w.sent.at(-1).kb.keyboard[0][0].request_contact); eq((await w.call('poll', { secret: l.secret })).state, 'wait', 'Start alone is not a login');
  eq(await w.contact(1), true);
  const p = await w.call('poll', { secret: l.secret }); eq(p.state, 'ok'); eq([p.user.phone, p.user.role, p.user.named, p.user.name], ['998901234567', 'agent', false, 'Ali V.']);
  eq((await w.call('poll', { secret: l.secret })).state, 'gone', 'the secret works once');
  ok(!JSON.stringify(w.T.academy_sessions).includes(p.token) && !JSON.stringify(w.T.academy_logins).includes(l.secret), 'only hashes are stored');
  eq((await w.call('name', { name: 'Ali' }, p.token)).s, 400); eq((await w.call('name', { name: ' Ali  <b>Valiyev ' }, p.token)).user.name, 'Ali bValiyev');
  eq((await w.call('boot', {}, p.token)).user.named, true);
  await w.call('logout', {}, p.token); eq((await w.call('boot', {}, p.token)).user, null); eq((await w.call('progress', { row: { lesson_id: 'm1l1' } }, p.token)).s, 401);
});
Deno.test('the button in the bot opens the site signed in, once, and is hidden from the chat log', async () => {
  const w = world(), l = await w.call('start'); await w.press(1, l.url); await w.contact(1);
  const b = w.sent.at(-1); ok(b.priv); const secret = b.kb.inline_keyboard[0][0].url.match(/^https:\/\/site\.test\/academy\/#\/tg\/([0-9a-f]{64})$/)[1];
  eq((await w.call('poll', { secret })).state, 'ok'); eq((await w.call('poll', { secret })).state, 'gone'); eq((await w.call('poll', { secret: l.secret })).state, 'ok');
  eq(w.T.academy_users.length, 1);
});
Deno.test('t.me/bot?start=academy registers without the site', async () => {
  const w = world(); await w.A.start(5, 'academy', { id: 5 }); await w.contact(5); ok(w.sent.at(-1).kb.inline_keyboard[0][0].url);
});
Deno.test('someone else\'s contact, a stranger\'s contact, an expired code, another person\'s code', async () => {
  const w = world(); eq(await w.contact(1), false, 'no login open → not ours');
  const l = await w.call('start'); await w.press(1, l.url); eq(await w.contact(1, 999), true); eq(w.T.academy_users || [], []);
  await w.press(2, l.url); ok(/eskirgan/.test(w.sent.at(-1).text), 'the code belongs to the first one who opened it');
  w.T.academy_logins[0].expires_at = '2020-01-01T00:00:00.000Z';
  eq(await w.contact(1), false); eq((await w.call('poll', { secret: l.secret })).state, 'gone'); await w.press(1, l.url); ok(/eskirgan/.test(w.sent.at(-1).text));
});
Deno.test('the ten minutes count from Start, not from the opened page; a typed text brings the button back', async () => {
  const w = world(), l = await w.call('start'), m = { chat: { id: 1 }, from: { id: 1 }, text: 'salom' }; eq(await w.A.lost(m), false);
  w.T.academy_logins[0].expires_at = new Date(Date.now() + 5000).toISOString(); await w.press(1, l.url);
  ok(Date.parse(w.T.academy_logins[0].expires_at) > Date.now() + 9 * 60e3); eq(await w.A.lost(m), true); ok(w.sent.at(-1).kb.keyboard);
  await w.contact(1); eq(await w.A.lost(m), false); eq((await w.call('poll', { secret: l.secret })).state, 'ok');
});
Deno.test('second login = a button, the name he set stays; an agent of the CRM needs no number', async () => {
  const w = world({ 7: 'Fozil Agentov' }), t = await w.login(1); await w.call('name', { name: 'Ali Valiyev' }, t);
  const t2 = await w.login(1); eq((await w.call('boot', {}, t2)).user.name, 'Ali Valiyev'); eq(w.T.academy_users.length, 1);
  const f = await w.login(7); eq((await w.call('boot', {}, f)).user.name, 'Fozil Agentov'); ok(!w.sent.some(s => s.chat === 7 && s.kb?.keyboard), 'his own keyboard is not replaced');
});
Deno.test('progress: passed is never lost, a repeated exam is one attempt, everyone sees only his own', async () => {
  const w = world(), a = await w.login(1), b = await w.login(2);
  await w.call('progress', { row: { lesson_id: 'm1l1', score: 3, total: 3, passed: true, attempts: 1 } }, a); await w.call('progress', { row: { lesson_id: 'm1l1', score: 1, total: 3, passed: false, attempts: 2, task_done: true } }, a);
  const [r] = (await w.call('boot', {}, a)).progress; eq([r.passed, r.attempts, r.task_done], [true, 2, true]); ok(r.completed_at);
  const exam = { cid: 'abcdef1', score: 27, total: 30, passed: true, percent: 1, by_module: {}, wrong: [] };
  await w.call('exam', { exam }, a); await w.call('exam', { exam }, a); const e = (await w.call('boot', {}, a)).exams; eq([e.length, e[0].percent], [1, 90]);
  const x = await w.call('boot', {}, b); eq([x.progress, x.exams], [[], []]); eq((await w.call('progress', { row: { lesson_id: 'x&user_id=eq.1' } }, b)).s, 400);
});
Deno.test('only the leader edits and sees the others; the first one who came is not the leader', async () => {
  const w = world(); await w.sb('academy_users', { method: 'POST', body: { tg_id: 50, role: 'admin' } });
  const a = await w.login(1), L = await w.login(50);
  for (const op of ['agents', 'video', 'saveContent', 'resetContent', 'history', 'historyData', 'upload']) { eq((await w.call(op, {}, a)).s, 403, op); eq((await w.call(op)).s, 401, op); }
  eq((await w.call('agents', {}, L)).agents.map((u: any) => u.role), ['admin', 'agent']);
  await w.call('saveContent', { key: 'home', data: { x: 1 }, note: 'n' }, L); eq((await w.call('boot')).content.map((c: any) => [c.key, c.data]), [['home', { x: 1 }]]);
  const h = (await w.call('history', {}, L)).rows; eq((await w.call('historyData', { id: h[0].id }, L)).row.data, { x: 1 });
  await w.call('resetContent', { key: 'home' }, L); eq((await w.call('boot')).content, []); eq((await w.call('saveContent', { key: 'other', data: {} }, L)).s, 400);
  await w.call('video', { lesson_id: 'm1l1', url: 'https://youtu.be/x' }, L); eq((await w.call('boot')).videos.length, 1);
  ok((await w.call('upload', { mime: 'image/png', data: btoa('x') }, L)).url); eq((await w.call('upload', { mime: 'image/svg+xml', data: btoa('x') }, L)).s, 400);
  eq((await w.call('constructor')).s, 400); eq(w.logs, []);
});
