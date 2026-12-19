// The wallet (wallet.html, Telegram Mini App) in headless Chrome: month totals, categories, trips, history by day,
// add / edit / delete in the sheet, month switch, filters, the board ⇄ wallet tabs, dark theme. API and Telegram stubbed.
//   npm i puppeteer-core@23 && node tests/wallet.e2e.mjs            (screenshots → OUT or tmp)
// 18.12: «Записи / Анализ / Лимиты», an exchange is neither income nor spending, limits, undo, search over all time, the Android app, the agents' bot
import puppeteer from 'puppeteer-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const CHROME = process.env.CHROME || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome');
const OUT = process.env.OUT || os.tmpdir();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srv = http.createServer((q, r) => { const f = path.join(ROOT, new URL(q.url, 'http://x').pathname.slice(1) || 'wallet.html'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/html' }); fs.createReadStream(f).pipe(r); }).listen(8773);
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const stub = scheme => `window.Telegram = { WebApp: { initData: 'user=%7B%22id%22%3A111%7D&hash=x', colorScheme: '${scheme}', ready() {}, expand() {}, setHeaderColor() {}, showConfirm: (t, cb) => cb(true),
  HapticFeedback: { impactOccurred() {}, notificationOccurred() {}, selectionChanged() {} } } };`;
const T = new Date().toISOString().slice(0, 10), Y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
const MOCK = `(() => { window.__ops = []; window.__errors = []; addEventListener('error', e => __errors.push(String(e.message)));
  const CAT = { expense: ['Еда', 'Бензин', 'Транспорт', 'Командировка', 'Дом', 'Семья', 'Связь', 'Здоровье', 'Одежда', 'Подарки', 'Работа', 'Покупки', 'Развлечения', 'Обмен', 'Прочее'], income: ['Зарплата', 'Бонус', 'Бизнес', 'OilBook', 'Подарок', 'Возврат', 'Обмен', 'Прочее'] };
  const IC = { 'Еда': '🍽', 'Бензин': '⛽', 'Связь': '📱', 'Зарплата': '💵', 'Бонус': '🏆', 'Прочее': '📦' };
  let id = 10, rows = [
    { id: 1, kind: 'expense', amount: 200000, currency: 'UZS', category: 'Бензин', sphere: 'work', trip: 'Namangan', note: '', day: '${T}' },
    { id: 2, kind: 'expense', amount: 60000, currency: 'UZS', category: 'Еда', sphere: 'work', trip: 'Namangan', note: 'tushlik', day: '${T}' },
    { id: 3, kind: 'expense', amount: 45000, currency: 'UZS', category: 'Связь', sphere: 'personal', trip: null, note: 'Paynet', day: '${Y}' },
    { id: 4, kind: 'income', amount: 6000000, currency: 'UZS', category: 'Зарплата', sphere: 'work', trip: null, note: '', day: '${Y}' },
    { id: 5, kind: 'income', amount: 500, currency: 'USD', category: 'Бонус', sphere: 'work', trip: null, note: '', day: '${Y}' },
    ...(window.__fx ? [{ id: 6, kind: 'expense', amount: 1200000, currency: 'UZS', category: 'Обмен', sphere: 'personal', trip: null, note: '', day: '${Y}' }, { id: 7, kind: 'income', amount: 100, currency: 'USD', category: 'Обмен', sphere: 'personal', trip: null, note: '', day: '${Y}' },
      { id: 8, kind: 'expense', amount: 90000, currency: 'UZS', category: 'Еда', sphere: 'personal', trip: null, note: 'eski osh', day: '2025-03-04' }] : []),
  ], limits = [];
  const tot = rs => { const t = {}; for (const r of rs) { const c = t[r.currency] ||= { income: 0, expense: 0, balance: 0 }; if (r.category !== 'Обмен') c[r.kind] += r.amount; c.balance += r.kind === 'income' ? r.amount : -r.amount; } return t; };
  window.fetch = async (url, o = {}) => { const b = JSON.parse(o.body || '{}'); __ops.push(b);
    if (b.op === 'add') rows.unshift({ id: ++id, ...b, op: undefined });
    if (b.op === 'edit') Object.assign(rows.find(r => r.id === b.id), b);
    if (b.op === 'del') window.__gone = rows.find(r => r.id === b.id);
    if (b.op === 'undo') rows.push(__gone);
    if (b.op === 'budget') { limits = limits.filter(x => x.category !== b.category); if (b.amount) limits.push({ category: b.category, currency: b.currency, limit: b.amount }); }
    if (b.op === 'del') rows = rows.filter(r => r.id !== b.id);
    const m = b.month || '${T.slice(0, 7)}', list = rows.filter(r => r.day.startsWith(m));
    const sp = c => list.filter(r => r.kind === 'expense' && r.currency === 'UZS' && r.category !== 'Обмен' && (!c || r.category === c)).reduce((s, r) => s + r.amount, 0);
    const more = /team-bot/.test(url) ? {} : { features: ['budget', 'undo'], ...(b.op === 'del' ? { undo: 5 } : {}), budgets: limits.map(x => ({ ...x, spent: sp(x.category), left: x.limit - sp(x.category), pct: Math.round(sp(x.category) / x.limit * 100) })),
      prev: { from: '2026-11-01', to: '2026-11-18', totals: { UZS: { income: 1, expense: 610000, balance: 0 } } }, per_day: { UZS: 17000 }, forecast: { UZS: 525400 },
      months: [5, 4, 3, 2, 1, 0].map(k => { const d = new Date('${T.slice(0, 7)}-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - k); return { month: d.toISOString().slice(0, 7), totals: k ? { UZS: { income: 4e6 + k * 1e5, expense: 3e6 - k * 2e5, balance: 1e6 } } : tot(list) }; }) };
    if (b.all) return new Response(JSON.stringify({ rows, from: null, to: null, today: '${T}', totals: tot(rows), all_time: tot(rows), trips: [], categories: CAT, icons: IC, ...more }), { headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ ...more, rows: list, from: m + '-01', to: m + '-30', today: '${T}', totals: tot(list), all_time: tot(rows), trips: ['Namangan'], categories: CAT, icons: IC }), { headers: { 'content-type': 'application/json' } }); };
})();`;
const results = []; const check = (n, ok, info = '') => { results.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (info ? '  — ' + info : '')); };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function page(scheme, file = 'wallet.html', o = {}) {
  const p = await browser.newPage();
  await p.setViewport({ width: o.w || 390, height: 844, isMobile: !o.w, hasTouch: !o.w, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('  pageerror:', e.message));
  await p.setRequestInterception(true);
  p.on('request', r => r.url().startsWith('https://telegram.org/') ? r.respond({ status: 200, contentType: 'text/javascript', body: stub(scheme) }) : r.continue());
  if (o.clean) await p.evaluateOnNewDocument(() => { if (!window.__c) { window.__c = 1; try { localStorage.clear(); sessionStorage.clear(); } catch { /* no page yet */ } } });
  if (o.fx) await p.evaluateOnNewDocument(() => { window.__fx = true; });
  await p.evaluateOnNewDocument(MOCK);
  await p.goto(`http://localhost:8773/${file}?api=` + encodeURIComponent('https://abc.supabase.co/functions/v1/' + (o.fn || 'ai-bot')) + (o.app ? '&app=1#c=111&k=' + 'a'.repeat(32) : ''));
  return p;
}
const ops = p => p.evaluate(() => __ops.filter(o => o.op !== 'list'));
const txt = (p, s) => p.$eval(s, e => e.textContent.replace(/\s+/g, ' ').trim());

const p = await page('light');
await p.waitForSelector('.it');
await p.screenshot({ path: OUT + '/wallet-light.png' });
const bal = await txt(p, '#bal');
check('month result: income − expense in so‘m', /\+5 695 000 сум/.test(bal) && /Приход ?\+6 000 000 сум/.test(bal) && /Расход ?−305 000 сум/.test(bal), bal);
check('dollars apart, never mixed', /USD: приход \+\$500/.test(bal), bal);
check('compared with the same days of the month before', /тратите меньше на 50%/.test(bal) && /В среднем в день ?17 000 сум/.test(bal) && /потратите около ?525 000 сум/.test(bal));
const tabTo = async (p, t) => { await p.tap(`#tabs [data-t="${t}"]`); await wait(80); };
await tabTo(p, 'an'); await p.screenshot({ path: OUT + '/wallet-analysis.png' });
check('categories by size', (await p.$$eval('#cats .cat .nm', es => es.map(e => e.firstChild.textContent))).join() === 'Бензин,Еда,Связь');
check('business trip block', /Namangan.*260 000 сум/.test(await txt(p, '#trips')));
check('spending by day: yesterday has its sum', Y.slice(0, 7) !== T.slice(0, 7) || /45т/.test(await txt(p, `[data-day="${Y}"]`)));
await p.$eval('#months', e => e.scrollIntoView()); await p.tap('.mos button:nth-child(5)'); await wait(80);
check('six months; a tap shows the numbers', (await p.$$('.mos button')).length === 6 && /4 100 000 сум/.test(await txt(p, '#months')) && /Открыть/.test(await txt(p, '#months')));
await tabTo(p, 'hist');
check('history by day: Сегодня / Вчера', (await p.$$eval('.day span:first-child', es => es.map(e => e.textContent))).join() === 'Сегодня,Вчера');
// add an expense in the sheet
await p.tap('#fab'); await wait(300);
await p.type('#amount', '150000');
check('amount gets spaces', (await p.$eval('#amount', e => e.value)) === '150 000');
await p.tap('#catGrid [data-c="Еда"]'); await p.type('#trip', 'Namangan'); await p.type('#note', 'kechki ovqat');
await p.screenshot({ path: OUT + '/wallet-sheet.png' });
await p.click('#f .btn'); await wait(200);
const add = (await ops(p)).find(o => o.op === 'add');
check('add: expense, so‘m, category, trip → work', add && add.kind === 'expense' && add.amount === 150000 && add.currency === 'UZS' && add.category === 'Еда' && add.trip === 'Namangan' && add.sphere === 'work' && add.day === T, JSON.stringify(add));
check('new row on top of today', /kechki ovqat/.test(await txt(p, '.it')));
// income in dollars
await p.tap('#fab'); await wait(250);
await p.tap('#kind [data-v="income"]'); await p.tap('#cur [data-v="USD"]'); await p.type('#amount', '120.5');
check('income categories shown', (await p.$$eval('#catGrid button', b => b.map(x => x.dataset.c))).includes('Зарплата'));
await p.click('#f .btn'); await wait(200);
const inc = (await ops(p)).filter(o => o.op === 'add')[1];
check('add income $120.5', inc && inc.kind === 'income' && inc.currency === 'USD' && inc.amount === 120.5 && inc.category === 'Зарплата', JSON.stringify(inc));
// edit: tap a row → change the amount
await p.tap('.it[data-id="3"]'); await wait(250);
check('the sheet opens with the record', (await p.$eval('#amount', e => e.value)) === '45 000' && (await p.$eval('#note', e => e.value)) === 'Paynet');
await p.$eval('#amount', e => { e.value = ''; }); await p.type('#amount', '50000');
await p.click('#f .btn'); await wait(200);
const ed = (await ops(p)).find(o => o.op === 'edit');
check('edit saves', ed && ed.id === 3 && ed.amount === 50000, JSON.stringify(ed));
// delete
await p.tap('.it[data-id="2"]'); await wait(250); await p.tap('#del'); await wait(200);
check('delete', (await ops(p)).some(o => o.op === 'del' && o.id === 2) && !(await p.$('.it[data-id="2"]')));
// «Отменить» brings the record back
await p.evaluate(() => document.querySelector('#toast button').click()); await wait(200);
check('undo after delete', !!(await p.$('.it[data-id="2"]')) && (await ops(p)).some(o => o.op === 'undo' && o.undo === 5));
await p.tap('.it[data-id="2"]'); await wait(250); await p.tap('#del'); await wait(200); await p.evaluate(() => document.querySelector('#toast').classList.remove('on'));
// the same once more, today
const nAdd = (await ops(p)).filter(o => o.op === 'add').length; await p.$eval('.it[data-id="3"]', e => e.scrollIntoView({ block: 'center' })); await p.tap('.it[data-id="3"]'); await wait(250); await p.tap('#again'); await wait(250);
const rpt = (await ops(p)).filter(o => o.op === 'add'); check('«Повторить сегодня»', rpt.length === nAdd + 1 && rpt.at(-1).note === 'Paynet' && rpt.at(-1).day === T && rpt.at(-1).amount === 50000, JSON.stringify(rpt.at(-1)));
// a limit: set it, spend, be warned
await tabTo(p, 'lim'); await p.tap('[data-newlim]'); await wait(250); await p.select('#limCat', 'Бензин'); await p.type('#limAmt', '250000'); await p.screenshot({ path: OUT + '/wallet-limit-sheet.png' }); await p.click('#lf .foot .btn'); await wait(200);
check('a limit with what is left', /Бензин 80%/.test(await txt(p, '#lim')) && /осталось 50 000 сум/.test(await txt(p, '#lim')), await txt(p, '#lim'));
check('…and a warning under the result', /Бензин: 80% лимита/.test(await txt(p, '#bal'))); await p.screenshot({ path: OUT + '/wallet-limits.png' });
await p.tap('#fab'); await wait(250); await p.type('#amount', '100000'); await p.tap('#catGrid [data-c="Бензин"]'); await p.click('#f .foot .btn'); await wait(250);
check('over the limit: said at once', /лимит превышен на 50 000 сум/.test(await txt(p, '#toast')), await txt(p, '#toast'));
await p.tap('#lim [data-b="0"]'); await wait(200); await p.click('#limDel'); await wait(200); check('the limit is taken away', !(await p.$('#lim [data-b]')) && (await ops(p)).at(-1).amount === 0);
await tabTo(p, 'hist'); const extra = (await p.$$eval('.it', es => es.filter(e => /Бензин/.test(e.textContent)).map(e => +e.dataset.id))).find(i => i !== 1); await p.tap(`.it[data-id="${extra}"]`); await wait(250); await p.click('#del'); await wait(200); await p.evaluate(() => document.querySelector('#toast').classList.remove('on'));
// filters: a category from the chart, a trip
await tabTo(p, 'an'); await p.tap('#cats .cat[data-cat="Бензин"]'); await wait(100);
check('tap a category → only it', (await p.$$eval('.it', es => es.length)) === 1 && /Итог по фильтру/.test(await txt(p, '#bal')));
await p.tap('.chip[data-f=""]');
await p.tap('.chip[data-f="income"]'); await wait(80);
check('income filter', (await p.$$eval('.it .am', es => es.every(e => e.classList.contains('in')))));
await p.tap('.chip[data-f=""]');
// month switch
await p.tap('#prev'); await wait(200);
const last = (await p.evaluate(() => __ops.at(-1)));
check('previous month asked', last.op === 'list' && last.month < T.slice(0, 7), last.month);
check('empty month says how to add', /Записей нет/.test(await txt(p, '#hist')));
check('tab to the board keeps the api link', /tasks\.html\?api=/.test(await p.$eval('#toBoard', a => a.getAttribute('href'))));
check('no page errors', !(await p.evaluate(() => __errors.length)));

const k = await page('dark'); await k.waitForSelector('.it');
check('dark theme', await k.evaluate(() => document.documentElement.classList.contains('dark')));
await k.screenshot({ path: OUT + '/wallet-dark.png' });

// the board has the wallet tab too
const b = await page('light', 'tasks.html');
await wait(400);
check('board → wallet tab', /wallet\.html\?api=/.test(await b.$eval('#toWallet', a => a.getAttribute('href'))));

// an exchange of currency only moves the balance; search over all the years
const x = await page('light', 'wallet.html', { fx: true, clean: true }); await x.waitForSelector('.it');
const xb = await txt(x, '#bal');
check('exchange: not income, not spending; in the balance', /Приход ?\+6 000 000/.test(xb) && /Расход ?−305 000/.test(xb) && /\+4 495 000 сум/.test(xb) && /USD: приход \+\$500 · итог \+\$600/.test(xb), xb);
await x.tap('#findBtn'); await wait(150); await x.type('#q', 'eski osh'); await wait(150);
check('search finds an old record with its year', (await x.$$('.it')).length === 1 && /4 марта 2025/.test(await txt(x, '#hist')), await txt(x, '#hist'));
// the Android app signs with its own key (no Telegram there): both pages open
for (const f of ['wallet.html', 'tasks.html']) { const a = await page('light', f, { app: true, clean: true }); await wait(400); const t = await a.evaluate(() => document.body.innerText), o = await a.evaluate(() => __ops[0]); check(`the app opens ${f}`, !/Откройте/.test(t) && o && o._app && o._app.chat === '111', JSON.stringify(o)); await a.close(); }
// the agents' bot
const g = await page('light', 'wallet.html', { fn: 'team-bot', clean: true }); await g.waitForSelector('.it');
check('agents: no limits, no results / memory', (await g.$$eval('#tabs button', bs => bs.filter(b => b.offsetWidth).map(b => b.textContent))).join() === 'Записи,Анализ' && (await g.$$eval('.nav a', as => as.filter(a => a.offsetWidth).map(a => a.textContent.trim()).join())) === 'Календарь,Мой день,Кошелёк');
check('no page errors (new)', !(await x.evaluate(() => __errors.length)) && !(await g.evaluate(() => __errors.length)));
// a computer: the analysis and the history side by side
const w = await page('light', 'wallet.html', { w: 1440, clean: true }); await w.waitForSelector('.it'); await wait(200); await w.screenshot({ path: OUT + '/wallet-desktop.png' });
check('desktop: both halves at once', await w.evaluate(() => { const a = document.querySelector('#cats').getBoundingClientRect(), h = document.querySelector('#hist').getBoundingClientRect(); return a.width > 300 && h.left > a.right && h.right <= innerWidth; }));

await browser.close(); srv.close();
const bad = results.filter(x => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
