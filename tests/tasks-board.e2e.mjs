// The task board (tasks.html, Telegram Mini App) in headless Chrome: the five columns (Сегодня / Неделя / Месяц /
// В процессе / Готово), horizons by due date, tap-to-done, drag by mouse and by a finger (also onto the phone's tabs),
// quick add per column, the card sheet, filters, the archive by month and year, desktop grid, dark theme.
// telegram-web-app.js and the API are stubbed.
//   npm i puppeteer-core@23 && node tests/tasks-board.e2e.mjs          (CHROME=<path to chrome>, screenshots → OUT or tmp)
import puppeteer from 'puppeteer-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const CHROME = process.env.CHROME || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome');
const OUT = process.env.OUT || os.tmpdir();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srv = http.createServer((q, r) => { const f = path.join(ROOT, 'tasks.html'); r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(f).pipe(r); }).listen(8771);
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const stub = scheme => `window.Telegram = { WebApp: (() => { const log = window.__tg = []; const rec = n => (...a) => log.push([n, ...a]);
  return { initData: 'user=%7B%22id%22%3A111%7D&hash=x', colorScheme: '${scheme}', ready: rec('ready'), expand: rec('expand'), setHeaderColor: rec('h'), setBackgroundColor: rec('b'), disableVerticalSwipes: rec('ns'), onEvent: rec('on'),
    showConfirm: (t, cb) => cb(true), HapticFeedback: { impactOccurred: rec('hap'), notificationOccurred: rec('hap'), selectionChanged: rec('hap') } }; })() };`;
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const T = day(0), Y = day(-1), TOM = day(1);
const dow = new Date(T + 'T00:00:00Z').getUTCDay(), WE = day(dow === 0 ? 7 : 7 - dow); // the board's «until Sunday»
const MOCK = `(() => { window.__ops = []; window.__errors = []; addEventListener('error', e => __errors.push(String(e.message)));
  let id = 10, tasks = [
    { id: 1, title: 'Fozilxonga qo\\'ng\\'iroq qilish', status: 'todo', priority: 2, due: '${Y}', sphere: 'work', progress: 0, note: 'qarz $800' },
    { id: 2, title: 'Narxlar ro\\'yxatini yangilash', status: 'todo', priority: 1, due: '${T}', sphere: 'work', progress: 0 },
    { id: 3, title: 'Oilaga sovg\\'a olish', status: 'todo', priority: 0, sphere: 'family', progress: 0, remind: { at: new Date(Date.now() + 3600e3).toISOString() } },
    { id: 4, title: 'Haftalik hisobot', status: 'doing', priority: 0, sphere: 'work', progress: 60 },
    { id: 5, title: 'Agentlar bilan yig\\'ilish', status: 'done', priority: 0, sphere: 'work', progress: 100, done_at: '${T}T09:00:00Z' },
    { id: 6, title: 'Ombor inventarizatsiyasi', status: 'todo', priority: 0, due: '${TOM}', sphere: 'work', progress: 0 },
    { id: 7, title: 'Eski hisobotni topshirish', status: 'done', priority: 0, sphere: 'personal', progress: 100, done_at: '2025-11-15T10:00:00Z' },
    { id: 8, title: 'Yillik reja', status: 'todo', priority: 0, due: '2099-03-01', sphere: 'ideas', progress: 0 },
  ];
  const week = new Date(Date.now() - 7 * 864e5).toISOString();
  window.fetch = async (url, o = {}) => { const b = JSON.parse(o.body || '{}'); __ops.push(b);
    if (b.op === 'move' || b.op === 'edit') { const t = tasks.find(x => x.id === b.id); const { op, ...p } = b; Object.assign(t, p); if (Array.isArray(b.steps) && b.steps.length && b.progress == null) { const k = Math.round(b.steps.filter(x => x.d).length / b.steps.length * 100); t.progress = k; if (!b.status) { if (k >= 100) { t.status = 'done'; t.done_at = new Date().toISOString(); } else if (k > 0) t.status = 'doing'; } } if (b.status === 'done') { t.progress = 100; t.done_at = new Date().toISOString(); } if (b.status === 'todo') t.done_at = null; }
    if (b.op === 'add') tasks.push({ id: ++id, title: b.title, status: b.status || 'todo', priority: 0, sphere: b.sphere || 'work', progress: 0, due: b.due });
    if (b.op === 'del') tasks = tasks.filter(x => x.id !== b.id);
    await new Promise(r => setTimeout(r, 30));
    const body = b.op === 'history' ? { history: tasks.filter(t => t.status === 'done'), today: '${T}' } : { tasks: tasks.filter(t => t.status !== 'done' || t.done_at >= week), today: '${T}' };
    return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } }); };
})();`;
const results = []; const check = (n, ok, info = '') => { results.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (info ? '  — ' + info : '')); };
async function page(scheme, w = 390, h = 800, touch = true) {
  const p = await browser.newPage();
  await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('  pageerror:', e.message));
  await p.setRequestInterception(true);
  p.on('request', r => r.url().startsWith('https://telegram.org/') ? r.respond({ status: 200, contentType: 'text/javascript', body: stub(scheme) }) : r.continue());
  await p.evaluateOnNewDocument(MOCK);
  await p.goto('http://localhost:8771/tasks.html?api=' + encodeURIComponent('https://abc.supabase.co/functions/v1/ai-bot'));
  await p.waitForSelector('.card');
  await wait(300); // the archive (op: history) arrives right after the board; the font loads
  return p;
}
const ops = p => p.evaluate(() => __ops.filter(o => o.op !== 'list' && o.op !== 'history'));
const colOf = (p, id) => p.evaluate(i => document.querySelector(`.card[data-id="${i}"]`)?.closest('.col')?.dataset.col || null, id);
const center = (p, sel) => p.$eval(sel, e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 20) }; });
const wait = ms => new Promise(r => setTimeout(r, ms));
const shot = (p, n) => p.screenshot({ path: path.join(OUT, `board-${n}.png`) });

// 1) phone, light theme
const p = await page('light');
await shot(p, 'light');
const cols = await p.$$eval('.col h2', hs => hs.map(h => h.textContent.trim()));
check('five columns: Сегодня, Неделя, Месяц, В процессе, Готово', cols.join('|') === 'Сегодня|Неделя|Месяц|В процессе|Готово', cols.join(' | '));
const where = {}; for (const i of [1, 2, 3, 4, 5, 6, 7, 8]) where[i] = await colOf(p, i);
check('horizons by date: overdue+today → Сегодня, tomorrow → Неделя, none/far → Месяц', where[1] === 'today' && where[2] === 'today' && where[6] === 'week' && where[3] === 'month' && where[8] === 'month', JSON.stringify(where));
check('doing, done this month, an old month only in the archive', where[4] === 'doing' && where[5] === 'done' && where[7] === null);
check('a far date sits under «Позже» in Месяц', await p.$eval('.col[data-col="month"]', c => !!c.querySelector('.later') && c.querySelector('.later').nextElementSibling?.dataset.id === '8'));
const b1 = await p.$eval('.card[data-id="1"]', e => e.textContent);
check('labels: urgent, overdue, description', /Срочно/.test(b1) && /просрочено/.test(b1) && !!(await p.$('.card[data-id="1"] .pill.late')) && !!(await p.$('.card[data-id="1"] [title="Есть описание"]')), b1.replace(/\s+/g, ' '));
check('reminder badge', !!(await p.$('.card[data-id="3"] .m.rem')));
check('columns swipe sideways (phone: one column ~ the screen)', await p.$eval('.board', b => b.scrollWidth > b.clientWidth * 3));
check('the column tabs on top, with counts', (await p.$$eval('.strip .tab', ts => ts.map(t => t.textContent))).join('|') === '2Сегодня|1Неделя|2Месяц|1В процессе|1Готово');
check('all five tabs fit on the phone screen (each is a drop target)', await p.$$eval('.strip .tab', ts => ts.every(t => { const r = t.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && t.scrollWidth <= t.clientWidth + 1; })));
// tap the circle → done
await p.tap('.card[data-id="2"] [data-chk]'); await wait(150);
check('tap the circle → done', (await colOf(p, 2)) === 'done' && (await ops(p)).some(o => o.op === 'move' && o.id === 2 && o.status === 'done'));
// a finger: long press, then drop onto the «В процессе» tab at the top
const cdp = await p.createCDPSession();
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
const fingerTo = async (sel, to) => {
  const c = await center(p, sel);
  await touch('touchStart', c.x, c.y); await wait(400);
  const lifted = !!(await p.$('.ghost'));
  for (let i = 1; i <= 10; i++) { await touch('touchMove', c.x + (to.x - c.x) * i / 10, c.y + (to.y - c.y) * i / 10); await wait(25); }
  await wait(60); await touch('touchEnd'); await wait(200);
  return lifted;
};
const tabDoing = await center(p, '.tab[data-col="doing"]');
check('long press lifts the card', await fingerTo('.card[data-id="1"]', tabDoing));
check('finger drag onto the «В процессе» tab', (await colOf(p, 1)) === 'doing' && (await ops(p)).some(o => o.op === 'move' && o.id === 1 && o.status === 'doing'), 'now in ' + await colOf(p, 1));
check('no ghost left', !(await p.$('.ghost')) && !(await p.$('.ph')));
// Месяц → Сегодня sets the date to today: swipe to the month column, drag the card onto the «Сегодня» tab
await p.evaluate(() => { const b = document.querySelector('.board'); b.scrollLeft = document.querySelector('.col[data-col="month"]').offsetLeft - 16; }); await wait(250);
await fingerTo('.card[data-id="3"]', await center(p, '.tab[data-col="today"]'));
check('Месяц → Сегодня: the date becomes today', (await colOf(p, 3)) === 'today' && (await ops(p)).some(o => o.op === 'edit' && o.id === 3 && o.due === T && !o.status), JSON.stringify((await ops(p)).find(o => o.id === 3)));
// a short swipe is a scroll, not a drag
await p.evaluate(() => { document.querySelector('.board').scrollLeft = 0; }); await wait(150);
const n0 = (await ops(p)).length, c3 = await center(p, '.col[data-col="today"] .card');
await touch('touchStart', c3.x, c3.y); await touch('touchMove', c3.x - 60, c3.y); await touch('touchEnd'); await wait(150);
check('a quick swipe does not move a card', (await ops(p)).length === n0);
// quick add at the bottom of Сегодня
await p.evaluate(() => { document.querySelector('.board').scrollLeft = 0; });
await p.tap('.col[data-col="today"] [data-add]');
await p.type('.composer textarea', 'Yangi mijoz bilan uchrashuv'); await p.keyboard.press('Enter'); await wait(200);
check('quick add in Сегодня gets today\'s date', (await ops(p)).some(o => o.op === 'add' && o.title === 'Yangi mijoz bilan uchrashuv' && o.status === 'todo' && o.due === T) && await p.$$eval('.col[data-col="today"] .card', cs => cs.some(c => /Yangi mijoz/.test(c.textContent))));
check('the composer stays open for the next card', !!(await p.$('.composer textarea')));
await p.keyboard.press('Escape'); await wait(50);
// open a card → sheet → «В процессе» + urgent → save
await p.evaluate(() => { document.querySelector('.board').scrollLeft = document.querySelector('.col[data-col="week"]').offsetLeft - 16; }); await wait(250);
await p.tap('.card[data-id="6"] .t'); await wait(200);
await shot(p, 'sheet');
check('a tap opens the card', await p.$eval('#sheet', e => e.classList.contains('on')));
await p.click('#segSt [data-v="doing"]'); await p.click('#segPr [data-v="2"]');
await p.click('#edit .btn'); await wait(150);
const ed = (await ops(p)).find(o => o.op === 'edit' && o.id === 6);
check('sheet saves status and priority', ed && ed.status === 'doing' && ed.priority === 2 && (await colOf(p, 6)) === 'doing', JSON.stringify(ed));
// «Когда: Неделя» in the sheet sets the date to Sunday
await p.evaluate(() => { document.querySelector('.board').scrollLeft = document.querySelector('.col[data-col="month"]').offsetLeft - 16; }); await wait(250);
await p.tap('.card[data-id="8"] .t'); await wait(200);
await p.click('#segSt [data-v="week"]');
check('«Когда» sets the date', (await p.$eval('#edit [name=due]', e => e.value)) === WE);
await p.click('#edit .btn'); await wait(150);
check('…and the card moves to Неделя', (await colOf(p, 8)) === 'week' && (await ops(p)).some(o => o.op === 'edit' && o.id === 8 && o.due === WE && !o.status));
// filters
await p.tap('.chip[data-f="family"]'); await wait(80);
check('sphere filter', (await p.$$eval('.card', cs => cs.length)) === 1);
await p.tap('.chip[data-f=""]'); await wait(50);
// the archive
await p.tap('[data-view="archive"]'); await wait(120);
await shot(p, 'archive');
const months = await p.$$eval('#months .mo', ms => ms.map(m => m.textContent));
check('archive: «Весь год», then this month marked «идёт»', /Весь \d{4} год/.test(months[0]) && /идёт/.test(months[1]), months.join(' | '));
check('archive: two years', (await p.$$eval('#years .chip', ys => ys.map(y => y.textContent.trim().split(' ')[0]))).join(',') === `${T.slice(0, 4)},2025`);
await p.tap('#years [data-y="2025"]'); await wait(80);
check('2025 → ноябрь, with the old task', /Ноябрь 2025/.test(await p.$eval('#arcMain h2', e => e.textContent)) && /Eski hisobot/.test(await p.$eval('#arcMain', e => e.textContent)));
await p.tap('#arcMain [data-back="7"]'); await wait(150);
check('«Вернуть» puts it back on today', (await ops(p)).some(o => o.op === 'edit' && o.id === 7 && o.status === 'todo' && o.due === T));
await p.tap('#years [data-y="' + T.slice(0, 4) + '"]').catch(() => {}); await wait(80);
await p.type('#aq', 'agent'); await wait(80);
check('archive search', /Найдено: 1/.test(await p.$eval('#arcMain h2', e => e.textContent)), await p.$eval('#arcMain h2', e => e.textContent));
await p.tap('[data-view="board"]'); await wait(80);
check('the returned task is on the board, today', (await colOf(p, 7)) === 'today');
// the parts of a task (подзадачи): split into 4, tick one → 25 % done, 75 % left; all four → the task is done
await p.evaluate(() => { document.querySelector('.board').scrollLeft = document.querySelector('.col[data-col="doing"]').offsetLeft - 16; }); await wait(250);
await p.tap('.card[data-id="6"] .t'); await wait(200);
check('parts: «Разделить на» shown for a task without parts', await p.$eval('#split', e => !e.hidden));
await p.click('#split [data-n="4"]'); await wait(150);
check('split into 4 parts', (await p.$$eval('#steps .step', s => s.length)) === 4 && (await ops(p)).some(o => o.op === 'edit' && o.id === 6 && o.steps?.length === 4));
await p.click('#steps [data-tick="0"]'); await wait(150);
const sum = await p.$eval('#stSum', e => e.textContent.replace(/\s+/g, ' '));
check('one part of 4 → «Выполнено 25% · осталось 75%»', /Выполнено 25%/.test(sum) && /осталось 75%/.test(sum) && /1 из 4/.test(sum), sum);
check('the slider hides when the parts count the progress', await p.$eval('#pgRow', e => e.hidden));
await p.$eval('#steps [data-name="1"]', e => { e.value = 'Narxlarni kelishish'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await wait(150);
check('a part is renamed', (await ops(p)).some(o => o.id === 6 && o.steps?.[1]?.t === 'Narxlarni kelishish'));
await p.$eval('#steps [data-name="2"]', e => { e.value = 'Toshkentdagi barcha mijozlarga borib, yangi narxlar va aksiyalar haqida batafsil gapirib berish'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await wait(250);
const ta = await p.$eval('#steps [data-name="2"]', e => ({ h: e.clientHeight, sh: e.scrollHeight, lh: parseFloat(getComputedStyle(e).lineHeight) }));
check('a long part name wraps and is shown whole', ta.h >= ta.sh && ta.h > ta.lh * 1.8, JSON.stringify(ta));
await p.type('#stNew', 'Yakuniy tekshiruv'); await p.keyboard.press('Enter'); await wait(150);
check('a fifth part is added', (await p.$$eval('#steps .step', s => s.length)) === 5);
await shot(p, 'steps');
await p.click('#steps [data-rm="4"]'); await wait(150);
await p.click('#cancel'); await wait(100);
const c6 = await p.$eval('.card[data-id="6"]', e => e.textContent.replace(/\s+/g, ' '));
check('the card shows 1/4 · 25% and the next part', /1\/4 · 25%/.test(c6) && /Дальше: Narxlarni kelishish/.test(c6), c6);
await shot(p, 'steps-card');
await p.tap('.card[data-id="6"] .t'); await wait(200);
for (const i of [1, 2, 3]) { await p.click(`#steps [data-tick="${i}"]`); await wait(120); }
check('all parts ticked → 100%, the task goes to «Готово»', /Выполнено 100%/.test(await p.$eval('#stSum', e => e.textContent)) && (await colOf(p, 6)) === 'done');
await p.click('#cancel'); await wait(80);
check('no page errors', !(await p.evaluate(() => __errors.length)));

// 2) desktop with a mouse: all five columns at once, drag at once, the sheet from the side, full screen button
const d = await page('light', 1440, 860, false);
check('desktop: all five columns fit on the screen', await d.$$eval('.col', cs => cs.length === 5 && cs.every(c => c.getBoundingClientRect().right <= innerWidth)));
check('desktop: the full screen button', await d.$eval('#fs', b => !b.hidden));
const a = await center(d, '.card[data-id="4"]'), b = await d.$eval('.col[data-col="done"] .list', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 40 }; });
await d.mouse.move(a.x, a.y); await d.mouse.down();
for (let i = 1; i <= 10; i++) await d.mouse.move(a.x + (b.x - a.x) * i / 10, a.y + (b.y - a.y) * i / 10);
await d.mouse.up(); await wait(200);
check('mouse drag → «Готово»', (await colOf(d, 4)) === 'done');
check('the drop did not open the sheet', !(await d.$eval('#sheet', e => e.classList.contains('on'))));
await shot(d, 'desktop');
await d.click('.card[data-id="6"] .t'); await wait(450);
check('desktop: the sheet comes from the side', await d.$eval('#edit', f => { const r = f.getBoundingClientRect(); return r.right >= innerWidth - 1 && r.width < 500 && r.height >= innerHeight - 1; }));
await shot(d, 'desktop-sheet');
await d.keyboard.press('Escape');
await d.click('[data-view="archive"]'); await wait(100);
await shot(d, 'desktop-archive');

// 3) dark Telegram theme
const k = await page('dark');
check('dark theme', await k.evaluate(() => document.documentElement.classList.contains('dark')));
await shot(k, 'dark');
const kd = await page('dark', 1440, 860, false);
await shot(kd, 'desktop-dark');

await browser.close(); srv.close();
const bad = results.filter(x => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
