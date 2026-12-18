// «Итоги» and «Память» (hub.html, Telegram Mini App) in headless Chrome: the periods, the comparison with the stretch before,
// money per currency, limits, the list of what was done, quick switching, no connection, the old server, the app, dark theme.
//   npm i puppeteer-core@23 && node tests/hub.e2e.mjs            (screenshots → OUT or tmp). API and Telegram stubbed.
import puppeteer from 'puppeteer-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const CHROME = process.env.CHROME || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome');
const OUT = process.env.OUT || os.tmpdir();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srv = http.createServer((q, r) => { const f = path.join(ROOT, new URL(q.url, 'http://x').pathname.slice(1)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(f).pipe(r); }).listen(8775);
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const T = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const add = (d, k) => new Date(Date.parse(d) + k * 864e5).toISOString().slice(0, 10), M0 = T.slice(0, 8) + '01', LAST = add(M0, -1);
const stub = scheme => `window.Telegram = { WebApp: { initData: 'user=%7B%22id%22%3A111%7D&hash=x', colorScheme: '${scheme}', ready() {}, expand() {}, setHeaderColor() {}, setBackgroundColor() {}, showConfirm: (t, cb) => cb(true),
  HapticFeedback: { impactOccurred() {}, notificationOccurred() {}, selectionChanged() {} } } };`;
const mock = o => `(() => { window.__ops = []; window.__errors = []; addEventListener('error', e => __errors.push(String(e.message))); addEventListener('unhandledrejection', e => __errors.push(String(e.reason)));
  const T = '${T}', add = (d, k) => new Date(Date.parse(d) + k * 864e5).toISOString().slice(0, 10); let mem = [{ id: 1, text: 'Eslatma: choy yashil', category: 'other', created_at: T }];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  window.fetch = async (url, req) => { const b = JSON.parse(req.body); __ops.push(b); const J = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json' } });
    if (window.__off) throw new TypeError('Failed to fetch');
    if (b.op === 'memory') return J({ items: mem }); if (b.op === 'memory_add') { mem.push({ id: 2, ...b }); return J({ ok: true }); } if (b.op === 'forget') { mem = mem.filter(m => m.id !== b.id); return J({ ok: true }); }
    if (window.__slow && b.from === T) await wait(400);
    const d = { tasks: { month_pct: 60, done_month: 12, open: 8, doing: 2, overdue: 1, urgent: 0, streak: 3, done_week: 4, done_total: 99, on_time_pct: 75, by_sphere: { work: 7, personal: 5 }, weeks: [0,1,2,3,4,5,6,7].map(i => ({ from: add(T, -7 * (7 - i)), done: i, added: 8 - i })) },
      focus: { overdue: [{ id: 5, title: 'Toshkentga qo\\'ng\\'iroq', due: add(T, -2) }], today: [{ id: 6, title: 'Bankka borish', status: 'todo' }] }, reminders: { week: 2, next: [{ at: '09:00', text: 'dori ichish' }] }, month: T.slice(0, 7), memory: { total: 1 },
      wallet: { UZS: { income: 6000000, expense: 305000, balance: 5695000, count: 5, top: [{ cat: 'Бензин', sum: 200000, icon: '⛽' }] } } };
    if (${!!o.old}) return J(d);
    const one = b.from === b.to, empty = b.to < T, by = {}; if (!empty) by[T] = 2; if (!one && !empty) by[add(T, -1)] = 3;
    d.period = { today: T, from: b.from, to: b.to, days_passed: 5,
      tasks: { done: empty ? 1 : one ? 2 : 5, left: 4, pct: one ? 33 : 55, added: 6, overdue: 1, open: 8, doing: 2, on_time_pct: 80, by_sphere: { work: 4, personal: 1 }, by_day: by },
      money: empty ? {} : { USD: { income: 500, expense: 0, balance: 600, by_cat: {}, per_day: 0, top: null }, UZS: { income: 6000000, expense: 305000, balance: 4495000, by_cat: { 'Бензин': 200000, 'Еда': 60000, 'Связь': 45000 }, per_day: 61000, top: { amount: 200000, note: 'benzin <b>', category: 'Бензин', day: T } } },
      spent: empty ? {} : { UZS: { [T]: 260000, [add(T, -1)]: 45000 } }, prev: { from: add(b.from, -10), to: add(b.from, -1), done: 8, money: { UZS: { income: 0, expense: 610000 } } },
      done_titles: Array.from({ length: empty ? 0 : 10 }, (_, i) => ({ id: i, title: 'Ish ' + i, day: T })), budgets: [{ category: 'Бензин', currency: 'UZS', limit: 250000, spent: 200000, left: 50000, pct: 80 }, { category: '', currency: 'UZS', limit: 300000, spent: 305000, left: -5000, pct: 102 }] };
    return J(d); }; })();`;
let n = 0, ok = 0; const check = (name, v, info = '') => { n++; if (v) ok++; console.log(`${v ? 'PASS' : 'FAIL'} ${name}${v ? '' : '  — ' + info}`); };
const wait = ms => new Promise(r => setTimeout(r, ms)), txt = (p, s = '#stats') => p.$eval(s, e => e.innerText.replace(/\s+/g, ' ').trim()), ops = p => p.evaluate(() => __ops.filter(o => o.op === 'dashboard'));
async function page(scheme, o = {}) {
  const ctx = await browser.createBrowserContext(), p = await ctx.newPage();
  await p.setViewport({ width: o.w || 390, height: 844, isMobile: !o.w, hasTouch: !o.w, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('  pageerror:', e.message)); await p.setRequestInterception(true);
  p.on('request', r => r.url().startsWith('https://telegram.org/') ? r.respond({ status: 200, contentType: 'text/javascript', body: stub(scheme) }) : r.continue());
  await p.evaluateOnNewDocument(mock(o));
  await p.goto('http://localhost:8775/hub.html?api=' + encodeURIComponent('https://abc.supabase.co/functions/v1/ai-bot') + (o.app ? '&app=1#c=111&k=' + 'a'.repeat(32) : o.hash || ''));
  await wait(400); return p;
}
const tap = async (p, s) => { await p.$eval(s, e => e.scrollIntoView({ block: 'center' })); await p.click(s); await wait(250); };
const wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

const p = await page('light'); let t = await txt(p), o = (await ops(p))[0];
check('the month is asked: from the 1st to its last day', o.from === M0 && o.to.slice(0, 7) === T.slice(0, 7) && add(o.to, 1).slice(8) === '01', JSON.stringify(o));
check('done, percent, the streak', /55%/.test(t) && /5 задач сделано/.test(t) && /3 дня подряд/.test(t), t);
check('compared with the stretch before', /на 3 меньше, чем/.test(t) && /Расход меньше на 50%/i.test(t), t);
check('so‘m first, dollars apart', t.indexOf('6 000 000 сум') > 0 && t.indexOf('6 000 000 сум') < t.indexOf('$500') && /4 495 000 сум/.test(t), t);
check('the biggest spending is escaped', /benzin <b>/.test(t), t);
check('limits: near and over', /80% из 250 000 сум/.test(t) && /превышен на 5 000 сум/.test(t), t);
check('today, reminders, weeks', /Bankka borish/.test(t) && /dori ichish/.test(t) && /Задачи по неделям/.test(t));
check('nothing wider than the phone', await wide(p) <= 0, String(await wide(p)));
check('a sum stays on one line', await p.$$eval('.m3 b', bs => bs.length === 6 && bs.every(b => b.getClientRects().length && b.offsetHeight < 30)));
check('no undefined / NaN', !/undefined|NaN|null/.test(t), t);
await p.screenshot({ path: OUT + '/hub-light.png', fullPage: true });
const li = () => p.$$eval('.list li', es => es.filter(e => /^.*Ish \d/.test(e.textContent) && e.offsetHeight).length);
const l0 = await li(); await tap(p, '#moreDone'); check('what was done: 7, then all 10', l0 === 7 && await li() === 10, `${l0} → ${await li()}`);
await tap(p, '.days:not(.out) button:not(.z)'); check('a bar says its day', /задач/.test(await txt(p, '#toast')), await txt(p, '#toast'));
await tap(p, '[data-per="day"]'); o = (await ops(p)).at(-1); t = await txt(p); check('today', o.from === T && o.to === T && /2 задачи сделано/.test(t), t);
await tap(p, '[data-per="week"]'); o = (await ops(p)).at(-1); check('the week: Monday to Sunday', new Date(o.from).getUTCDay() === 1 && add(o.from, 6) === o.to && o.from <= T && T <= o.to, JSON.stringify(o));
await tap(p, '[data-per="last"]'); o = (await ops(p)).at(-1); t = await txt(p); check('last month: whole, without today’s blocks', o.to === LAST && o.from === LAST.slice(0, 8) + '01' && /1 задача сделана/.test(t) && !/Bankka borish|подряд/.test(t) && /записей нет/.test(t), t);
await tap(p, '[data-per="own"]'); await p.$eval('#oa', (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, add(T, -100)); await wait(250);
o = (await ops(p)).at(-1); check('own dates; a long period by weeks', o.from === add(T, -100) && o.to === T && /за неделю/.test(await txt(p)), JSON.stringify(o));
// quick taps: the slow «Сегодня» arrives last and must not replace the month
await p.evaluate(() => { __slow = true; }); await p.click('[data-per="day"]'); await p.click('[data-per="month"]'); await wait(700);
check('quick switching: only the last one is drawn', /5 задач сделано/.test(await txt(p)) && await p.$eval('[data-per="month"]', b => b.getAttribute('aria-pressed')) === 'true', await txt(p));
// back from the wallet: counted anew
const k = (await ops(p)).length; await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await wait(200); check('asked again on coming back', (await ops(p)).length === k + 1);
await p.evaluate(() => { __off = true; document.dispatchEvent(new Event('visibilitychange')); }); await wait(250); t = await txt(p); check('no connection: the saved numbers and a word about it', /Нет связи/.test(t) && /5 задач сделано/.test(t), t);
await p.evaluate(() => { __off = false; });
await tap(p, '[data-tab="memory"]'); check('memory opens', /choy yashil/.test(await txt(p, '#memory')) && await txt(p, '#ttl') === 'Память' && await p.$eval('#stats', e => e.hidden));
await p.screenshot({ path: OUT + '/hub-memory.png' });
check('the menu keeps the api link', await p.$eval('#toWallet', a => /wallet\.html\?api=/.test(a.href)) && await p.$eval('#toBoard', a => /tasks\.html\?api=/.test(a.href)));
check('no page errors', !(await p.evaluate(() => __errors.length)), String(await p.evaluate(() => __errors)));

const d = await page('dark'); check('dark theme', await d.evaluate(() => document.documentElement.classList.contains('dark') && getComputedStyle(document.body).backgroundColor === 'rgb(18, 18, 17)')); await d.screenshot({ path: OUT + '/hub-dark.png', fullPage: true });
const g = await page('light', { old: true }); t = await txt(g); check('the old server: the month as before, no periods', /12 задач сделано/.test(t) && /60%/.test(t) && !(await g.$('[data-per]')) && !/undefined|NaN/.test(t) && !(await g.evaluate(() => __errors.length)), t);
const a = await page('light', { app: true }); check('the app signs with its own key', (await ops(a))[0]._app.chat === '111' && /‹ JUMAVOY/.test(await txt(a, '.top')) && /5 задач/.test(await txt(a)));
const m = await page('light', { hash: '#memory' }); check('#memory opens the memory at once', await m.$eval('#stats', e => e.hidden) && /choy yashil/.test(await txt(m, '#memory')));
const w = await page('light', { w: 1440 }); await w.screenshot({ path: OUT + '/hub-desktop.png' }); check('desktop: the menu on the left, nothing over it', await w.evaluate(() => document.querySelector('.nav').getBoundingClientRect().width === 84 && document.querySelector('.wrap').getBoundingClientRect().left >= 84) && await wide(w) <= 0);
console.log(`\n${ok}/${n} passed`); await browser.close(); srv.close(); process.exit(ok === n ? 0 : 1);
