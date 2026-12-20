// The task board (tasks.html, Telegram Mini App) in headless Chrome: the four columns (20.12: Сегодня нужно сделать /
// В процессе / Нужно сделать / Готово), horizons by due date, tap-to-done, drag by mouse and by a finger (also onto the phone's tabs),
// quick add per column, the card sheet, filters, the archive by month and year, desktop grid, dark theme.
// 18.12: the calendar, «+» with the date in words, search, «Отменить», the reminder in the card, overdue → today, the agents' bot.
// 19.12: the calendar is the home (year / month / week / day on one switch), «День» is «Мой день»; the board is a page of its own again («Доска»), swiped sideways.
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
    if (window.__fail && b.op !== 'list' && b.op !== 'history') return new Response(JSON.stringify({ error: 'нет связи' }), { status: 500 });
    if (b.op === 'move' || b.op === 'edit') { const t = tasks.find(x => x.id === b.id); const { op, ...p } = b; Object.assign(t, p); if (Array.isArray(b.steps) && b.steps.length && b.progress == null) { const k = Math.round(b.steps.filter(x => x.d).length / b.steps.length * 100); t.progress = k; if (!b.status) { if (k >= 100) { t.status = 'done'; t.done_at = new Date().toISOString(); } else if (k > 0) t.status = 'doing'; } } if (b.status === 'done') { t.progress = 100; t.done_at = new Date().toISOString(); } if (b.status === 'todo') t.done_at = null; }
    if (b.op === 'remind') tasks.find(x => x.id === b.id).remind = b.at ? { at: new Date(b.at + ':00+05:00').toISOString(), repeat: b.repeat === 'none' ? undefined : b.repeat } : undefined;
    if (b.op === 'reschedule') for (const t of tasks) if (b.ids.includes(t.id)) t.due = b.due;
    if (b.op === 'undo') tasks.push(__gone);
    if (b.op === 'add') tasks.push({ id: ++id, title: b.title, status: b.status || 'todo', priority: b.priority || 0, sphere: b.sphere || 'work', progress: 0, due: b.due });
    if (b.op === 'del') window.__gone = tasks.find(x => x.id === b.id);
    if (b.op === 'del') tasks = tasks.filter(x => x.id !== b.id);
    await new Promise(r => setTimeout(r, 30));
    const body = b.op === 'history' ? { history: tasks.filter(t => t.status === 'done'), today: '${T}' } : { tasks: tasks.filter(t => t.status !== 'done' || t.done_at >= week), today: '${T}', ...(/team-bot/.test(url) ? {} : { features: ['remind', 'undo', 'reschedule'] }), ...(b.op === 'del' ? { undo: 77 } : {}) };
    return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } }); };
})();`;
const results = []; const check = (n, ok, info = '') => { results.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (info ? '  — ' + info : '')); };
async function page(scheme, w = 390, h = 800, touch = true, fn = 'ai-bot', hash = '#board') {
  const p = await browser.newPage();
  await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('  pageerror:', e.message));
  await p.setRequestInterception(true);
  p.on('request', r => r.url().startsWith('https://telegram.org/') ? r.respond({ status: 200, contentType: 'text/javascript', body: stub(scheme) }) : r.continue());
  await p.evaluateOnNewDocument(MOCK);
  await p.goto('http://localhost:8771/tasks.html?api=' + encodeURIComponent('https://abc.supabase.co/functions/v1/' + fn) + hash);
  await p.waitForSelector('.card');
  await wait(300); // the archive (op: history) arrives right after the board; the font loads
  return p;
}
const ops = p => p.evaluate(() => __ops.filter(o => o.op !== 'list' && o.op !== 'history'));
const colOf = (p, id) => p.evaluate(i => document.querySelector(`.card[data-id="${i}"]`)?.closest('.col')?.dataset.col || null, id);
const center = (p, sel) => p.$eval(sel, e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 20) }; });
const wait = ms => new Promise(r => setTimeout(r, ms));
// the sideways scroll has come to rest
const still = p => p.evaluate(async () => { const b = document.querySelector('.board'); let x = -1, n = 0; while (n < 8) { await new Promise(r => requestAnimationFrame(r)); n = b.scrollLeft === x ? n + 1 : 0; x = b.scrollLeft; } });
const toCol = async (p, k) => { await p.evaluate(k => document.querySelector(`.col[data-col="${k}"]`).scrollIntoView({ inline: 'start' }), k); await wait(350); };
const go = async (p, m) => { await p.evaluate(m => document.querySelector(m === 'board' ? '.nav [data-view=board]' : `#views [data-cm="${m}"]`).click(), m); await wait(150); };
const menu = async (p, sel) => { await p.click('#menuBtn'); await wait(60); await p.click('#menu ' + sel); await wait(150); };
const shot = (p, n) => p.screenshot({ path: path.join(OUT, `board-${n}.png`) });

// 1) phone, light theme
const p = await page('light');
await shot(p, 'light');
const cols = await p.$$eval('.col h2', hs => hs.map(h => h.textContent.trim()));
check('four columns, like Trello: Сегодня нужно сделать, В процессе, Нужно сделать, Готово', cols.join('|') === 'Сегодня нужно сделать|В процессе|Нужно сделать|Готово', cols.join(' | '));
const where = {}; for (const i of [1, 2, 3, 4, 5, 6, 7, 8]) where[i] = await colOf(p, i);
check('by date: overdue+today → Сегодня нужно сделать, tomorrow / far / none → Нужно сделать', where[1] === 'today' && where[2] === 'today' && where[6] === 'todo' && where[3] === 'todo' && where[8] === 'todo', JSON.stringify(where));
check('doing, done this month, an old month only in the archive', where[4] === 'doing' && where[5] === 'done' && where[7] === null);
check('«Нужно сделать» in parts: this week, later, without a date', await p.$eval('.col[data-col="todo"]', c => { const L = [...c.querySelectorAll('.later')]; const at = w => L.find(x => x.textContent.startsWith(w))?.nextElementSibling?.dataset.id; return at('На этой неделе') === '6' && at('Позже') === '8' && at('Без срока') === '3'; }));
const b1 = await p.$eval('.card[data-id="1"]', e => e.textContent);
check('labels: urgent, overdue, description', /Срочно/.test(b1) && /просрочено/.test(b1) && !!(await p.$('.card[data-id="1"] .pill.late')) && !!(await p.$('.card[data-id="1"] [title="Есть описание"]')), b1.replace(/\s+/g, ' '));
check('reminder badge', !!(await p.$('.card[data-id="3"] .m.rem')));
check('phone: the columns stand side by side, the next one peeks in, the page itself does not move', await p.$eval('.board', b => b.scrollWidth > b.clientWidth * 3 && document.documentElement.scrollWidth <= innerWidth) && await p.$$eval('.col', c => c.every((x, i) => !i || x.offsetLeft > c[i - 1].offsetLeft) && c[1].getBoundingClientRect().left < innerWidth - 10));
check('the column tabs on top, with counts', (await p.$$eval('.strip .tab', ts => ts.map(t => t.textContent))).join('|') === '2Сегодня|1В процессе|3Нужно сделать|1Готово');
check('all four tabs fit on the phone screen (each is a drop target)', await p.$$eval('.strip .tab', ts => ts.every(t => { const r = t.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && t.scrollWidth <= t.clientWidth + 1; })));
await p.tap('.strip .tab[data-col="doing"]'); await p.waitForFunction(() => document.querySelector('.tab.on')?.dataset.col === 'doing' && Math.abs(document.querySelector('.col[data-col=doing]').getBoundingClientRect().left - 16) < 3, { timeout: 3000 }).catch(() => {});
check('a tap on a tab goes to its column', await p.$eval('.col[data-col="doing"]', c => Math.abs(c.getBoundingClientRect().left - 16) < 3)); await toCol(p, 'today');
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
// Нужно сделать → Сегодня sets the date to today: swipe to that column, drag the card onto the «Сегодня» tab
await toCol(p, 'todo');
await fingerTo('.card[data-id="3"]', await center(p, '.tab[data-col="today"]'));
check('Нужно сделать → Сегодня: the date becomes today', (await colOf(p, 3)) === 'today' && (await ops(p)).some(o => o.op === 'edit' && o.id === 3 && o.due === T && !o.status), JSON.stringify((await ops(p)).find(o => o.id === 3)));
// a short swipe is a scroll, not a drag
await p.evaluate(() => { document.querySelector('.board').scrollLeft = 0; }); await wait(150);
const n0 = (await ops(p)).length, c3 = await center(p, '.col[data-col="today"] .card');
await touch('touchStart', c3.x, c3.y); await touch('touchMove', c3.x - 60, c3.y); await touch('touchEnd'); await still(p);
check('a quick swipe does not move a card', (await ops(p)).length === n0);
// quick add at the bottom of Сегодня
await p.evaluate(() => { document.querySelector('.board').scrollLeft = 0; }); await wait(150);
await p.tap('.col[data-col="today"] [data-add]');
await p.type('.composer textarea', 'Yangi mijoz bilan uchrashuv'); await p.keyboard.press('Enter'); await wait(200);
check('quick add in Сегодня gets today\'s date', (await ops(p)).some(o => o.op === 'add' && o.title === 'Yangi mijoz bilan uchrashuv' && o.status === 'todo' && o.due === T) && await p.$$eval('.col[data-col="today"] .card', cs => cs.some(c => /Yangi mijoz/.test(c.textContent))));
check('the composer stays open for the next card', !!(await p.$('.composer textarea')));
await p.keyboard.press('Escape'); await wait(50);
// open a card → sheet → «В процессе» + urgent → save
await toCol(p, 'todo');
await p.tap('.card[data-id="6"] .t'); await wait(200);
await shot(p, 'sheet');
check('a tap opens the card', await p.$eval('#sheet', e => e.classList.contains('on')));
await p.click('#segSt [data-v="doing"]'); await p.click('#segPr [data-v="2"]');
await p.click('#edit .btn'); await wait(150);
const ed = (await ops(p)).find(o => o.op === 'edit' && o.id === 6);
check('sheet saves status and priority', ed && ed.status === 'doing' && ed.priority === 2 && (await colOf(p, 6)) === 'doing', JSON.stringify(ed));
// «Когда: Сегодня» in the sheet sets the date to today
await toCol(p, 'todo');
await p.tap('.card[data-id="8"] .t'); await wait(200);
check('«Когда» has the four columns', (await p.$$eval('#segSt button', b => b.map(x => x.textContent).join())) === 'Сегодня,В процессе,Нужно сделать,Готово');
await p.click('#segSt [data-v="today"]');
check('«Когда» sets the date', (await p.$eval('#edit [name=due]', e => e.value)) === T);
await p.click('#edit .btn'); await wait(150);
check('…and the card moves to Сегодня нужно сделать', (await colOf(p, 8)) === 'today' && (await ops(p)).some(o => o.op === 'edit' && o.id === 8 && o.due === T && !o.status));
// filters
await menu(p, '.chip[data-f="family"]');
check('sphere filter', (await p.$$eval('.card', cs => cs.length)) === 1);
check('the filter is named under the title', /Семья/.test(await p.$eval('#flt', e => e.textContent))); await p.tap('#flt .chip'); await wait(50);
// the archive
await menu(p, '[data-view="archive"]');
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
await go(p, 'board');
check('the returned task is on the board, today', (await colOf(p, 7)) === 'today');
// the parts of a task (подзадачи): split into 4, tick one → 25 % done, 75 % left; all four → the task is done
await toCol(p, 'doing');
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
check('the card itself shows the stage: «Этап 2 из 4», 25%, its name', /Этап 2 из 4\s*25%\s*Narxlarni kelishish/.test(c6) && (await p.$$('.card[data-id="6"] .segs i')).length === 4, c6);
check('…and so does the plate over the columns', /Этап 2 из 4: Narxlarni kelishish/.test(await p.$eval('#live [data-open="6"]', e => e.textContent)));
await shot(p, 'steps-card');
await p.tap('.card[data-id="6"] .t'); await wait(200);
for (const i of [1, 2, 3]) { await p.click(`#steps [data-tick="${i}"]`); await wait(120); }
check('all parts ticked → 100%, the task goes to «Готово»', /Выполнено 100%/.test(await p.$eval('#stSum', e => e.textContent)) && (await colOf(p, 6)) === 'done');
await p.click('#cancel'); await wait(80);
check('no page errors', !(await p.evaluate(() => __errors.length)));

// 1b) phone: what came on 18.12 (a fresh page; the cache of the first one is dropped)
await p.evaluate(() => localStorage.clear()); await p.close();
const n = await page('light');
const lastOp = async (p, op) => (await ops(p)).filter(o => o.op === op).at(-1);
const say = p => p.$eval('#toast', e => e.textContent);
const undoTap = async p => { await p.evaluate(() => document.querySelector('#toast button').click()); await wait(150); };
check('one menu below: Календарь, Доска, Кошелёк, Итоги, Память — all on the screen', await n.$$eval('.nav a,.nav button', as => as.length === 5 && as.every(a => { const r = a.getBoundingClientRect(); return r.width > 40 && r.right <= innerWidth && r.bottom <= innerHeight; })));
await n.tap('.card[data-id="2"] [data-chk]'); await wait(150);
check('«Отменить» after «готово» is offered', /Отменить/.test(await say(n)));
await undoTap(n);
const un = await lastOp(n, 'edit');
check('…and brings the card back to the same day and status', (await colOf(n, 2)) === 'today' && un.id === 2 && un.status === 'todo' && un.due === T, JSON.stringify(un));
// overdue → today
check('the overdue button counts', /1 просроченная/.test(await n.$eval('[data-late]', e => e.textContent)));
await n.tap('[data-late]'); await wait(150);
check('overdue → today in one tap', JSON.stringify((await lastOp(n, 'reschedule')).ids) === '[1]' && !(await n.$('[data-late]')) && !(await n.$('.pill.late')));
await undoTap(n);
check('…and back', !!(await n.$('[data-late]')) && (await lastOp(n, 'edit')).due === Y);
// «+»
const add = async text => { await n.tap('#fab'); await wait(120); await n.type('#qt', text); await wait(40); const h = await n.$eval('#qh', e => e.textContent); await n.click('#qa .foot .btn'); await wait(150); return { h, o: await lastOp(n, 'add') }; };
const nextDow = k => { const w = new Date(T + 'T00:00:00Z').getUTCDay(); return day((k - w + 7) % 7 || 7); };
let q = await add('позвонить Азизу завтра в 10:00 !');
check('«завтра в 10:00 !» → the day, the reminder, important', q.o.title === 'позвонить Азизу' && q.o.due === TOM && q.o.at === TOM + 'T10:00' && q.o.priority === 1 && /завтра, 10:00/.test(q.h), JSON.stringify(q));
q = await add('Срочно отправить прайс в пятницу'); check('«в пятницу», «срочно»', q.o.title === 'отправить прайс' && q.o.due === nextDow(5) && q.o.priority === 2, JSON.stringify(q.o));
q = await add('ertaga soat 15 da Fozilxon bilan uchrashuv'); check('Uzbek: «ertaga soat 15 da»', q.o.title === 'Fozilxon bilan uchrashuv' && q.o.at === TOM + 'T15:00', JSON.stringify(q.o));
q = await add('оплата 25 декабря 2000 $12.10 и 5.5 литров'); check('«25 декабря»; a price is not a date', /12-25$/.test(q.o.due) && q.o.title === 'оплата 2000 $12.10 и 5.5 литров' && !q.o.at, JSON.stringify(q.o));
q = await add('Jumavoy haqida oylash'); check('a name is not a weekday', q.o.title === 'Jumavoy haqida oylash' && q.o.due === T, JSON.stringify(q.o));
await n.tap('#fab'); await wait(100); await n.type('#qt', 'без даты'); await n.click('#qDay [data-d=""]'); await n.click('#qPr [data-p="2"]'); await n.click('#qSp [data-s="family"]'); await shot(n, 'new-quick'); await n.click('#qa .foot .btn'); await wait(150);
q = { o: await lastOp(n, 'add') }; check('the buttons win', q.o.due === null && q.o.priority === 2 && q.o.sphere === 'family', JSON.stringify(q.o));
// not added → the words come back
await n.evaluate(() => { __fail = true; }); await n.tap('#fab'); await wait(100); await n.type('#qt', 'yoqolmasin'); await n.click('#qa .foot .btn'); await wait(250);
check('no connection: the typed text is not lost', (await n.$eval('#qt', e => e.value)) === 'yoqolmasin' && await n.$eval('#qaSheet', e => e.classList.contains('on')));
await n.click('#qNo'); await n.tap('.card[data-id="2"] [data-chk]'); await wait(250);
check('no connection: the card returns to its place', (await colOf(n, 2)) === 'today' && /нет связи/.test(await say(n)));
await n.evaluate(() => { __fail = false; });
// search
await n.tap('#findBtn'); await n.type('#q', 'hisobot'); await wait(150);
check('search over the board', (await n.$$eval('.card:not(.done)', c => c.map(x => x.dataset.id))).join() === '4' && await n.$eval('.card[data-id="4"]', e => { const r = e.getBoundingClientRect(); return r.top > 100 && r.bottom < innerHeight - 50 && r.left >= 0 && r.right <= innerWidth; }));
await n.tap('#findBtn'); await wait(80); check('search off: everything is back', (await n.$$eval('.card', c => c.length)) > 6);
// the calendar
await n.tap('.nav [data-view="calendar"]'); await wait(200);
await shot(n, 'new-calendar');
const cnt = d => n.$eval(`.dc[data-date="${d}"] .cnt`, e => e.textContent).catch(() => '');
check('calendar: today is chosen, with its list', await n.$eval(`.dc[data-date="${T}"]`, e => e.classList.contains('sel') && e.classList.contains('today')) && (await n.$$('.cal-day > .card')).length > 1);
check('calendar: how many tasks tomorrow', +(await cnt(TOM)) >= 3, await cnt(TOM));
check('calendar: the overdue day is red', await n.$eval(`.dc[data-date="${Y}"]`, e => e.classList.contains('late')));
check('calendar: the whole month fits, nothing sticks out', await n.$$eval('.dc', d => d.every(x => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom < innerHeight; })));
// 20.12: how full a day is — the colour of the day, the legend, and the whole day on a tap
check('calendar: a fuller day is brighter (3+ tasks tomorrow → level 2+)', await n.$eval(`.dc[data-date="${TOM}"]`, e => /\bl[234]\b/.test(e.className)) && !!(await n.$('.cal-l .heat')), await n.$eval(`.dc[data-date="${TOM}"]`, e => e.className));
check('calendar: the summary names the busiest day', /самый загруженный/.test(await n.$eval('.cal-sum', e => e.textContent)));
await n.tap(`.dc[data-date="${TOM}"]`); await wait(200);
await shot(n, 'day-sheet');
const dsx = await n.$eval('#daySheet', e => e.textContent).catch(() => '');
check('a tap on a day opens the whole day: its load and its tasks by the clock', await n.$eval('#daySheet', e => e.classList.contains('on')) && /Ombor/.test(dsx) && /день · \d/.test(dsx), dsx.replace(/\s+/g, ' ').slice(0, 200));
await n.tap('#dsX'); await wait(120); check('…and closes', !(await n.$eval('#daySheet', e => e.classList.contains('on'))));
check('a tap on a day shows what to do', (await n.$$eval('.cal-day > .card', c => c.map(x => x.textContent))).some(x => /Ombor/.test(x)));
await n.$eval('.cal-day [data-add]', e => e.scrollIntoView({ block: 'center' })); await n.tap('.cal-day [data-add]'); await wait(80); await n.type('.composer textarea', 'Kalendardan'); await n.keyboard.press('Enter'); await wait(150);
check('adding on that day', (await lastOp(n, 'add')).due === TOM && (await lastOp(n, 'add')).title === 'Kalendardan');
await n.keyboard.press('Escape'); await wait(60);
// a finger drags a card without a date onto a day
const cd = await n.createCDPSession(), tch = (type, x, y) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
check('a task with only a reminder stands on the day of the reminder', !(await n.$('.tray .card[data-id="3"]')));
const free = await n.$$eval('.tray .card', c => +c.find(x => /без даты/.test(x.textContent)).dataset.id);
await n.$eval(`.tray .card[data-id="${free}"]`, e => e.scrollIntoView({ block: 'center' })); await wait(150);
const far = await n.$$eval('.dc:not(.past):not(.today)', d => d.at(-1).dataset.date);
const A = await center(n, `.tray .card[data-id="${free}"]`), B = await center(n, `.dc[data-date="${far}"]`);
await tch('touchStart', A.x, A.y); await wait(350); for (let i = 1; i <= 8; i++) { await tch('touchMove', A.x + (B.x - A.x) * i / 8, A.y + (B.y - A.y) * i / 8); await wait(20); } await wait(40); await tch('touchEnd'); await wait(200);
check('a card without a date is dragged onto a day', (await lastOp(n, 'edit')).id === free && (await lastOp(n, 'edit')).due === far, JSON.stringify(await lastOp(n, 'edit')));
const swipe = async (x, y, dx, dy) => { await tch('touchStart', x, y); for (let i = 1; i <= 4; i++) await tch('touchMove', x + dx * i / 4, y + dy * i / 4); await tch('touchEnd'); await wait(450); };
await swipe(300, 250, -160, 0); const h2 = await n.$eval('#ttl', e => e.textContent); await n.tap('#nowBtn'); await wait(100);
check('a swipe: next month, and back to today', h2 !== await n.$eval('#ttl', e => e.textContent) && await n.$eval(`.dc[data-date="${T}"]`, e => e.classList.contains('sel')), h2);
await swipe(200, 330, 0, -120); check('a swipe up: the month folds into the week, day by day', (await n.$$('.dc')).length === 7 && (await n.$$('.wkd')).length === 7); await shot(n, 'new-week');
await n.tap('[data-pull]'); await wait(100); check('…and the handle opens the month', (await n.$$('.dc')).length >= 28);
// the year
await n.tap('#views [data-cm="year"]'); await wait(150); await shot(n, 'new-year');
check('the year: twelve months fit in width, this one is marked, busy days coloured', (await n.$$('.ym span.l2,.ym span.l3,.ym span.l4,.ym span.l1')).length > 0 && (await n.$$('.ym')).length === 12 && await n.$$eval('.ym', m => m.every(x => x.getBoundingClientRect().right <= innerWidth && x.scrollWidth <= x.clientWidth + 1)) && await n.$eval('.ym.cur', (e, m) => e.dataset.ym === m, T.slice(0, 7)) && (await n.$$('.ym .td')).length === 1);
const other = T.slice(5, 7) === '02' ? ['03', 'Март'] : ['02', 'Февраль'];
await n.tap(`.ym[data-ym$="-${other[0]}"]`); await wait(150); check('a tap on a month opens it', (await n.$eval('#ttl', e => e.textContent)).startsWith(other[1])); await n.tap('#nowBtn'); await wait(100);
// «День» is «Мой день»: today, with the switch to go back
await n.tap(`.dc[data-date="${TOM}"]`); await wait(80); await n.tap('#dsX'); await wait(80); await n.tap('#views [data-cm="day"]'); await wait(150);
check('«День» opens «Мой день»', (await n.$eval('#ttl', e => e.textContent)) === 'Мой день' && !!(await n.$('.my .hero')) && (await n.$eval('#views [aria-pressed="true"]', e => e.textContent)) === 'День' && (await n.$eval('.nav [aria-pressed="true"]', e => e.textContent)) === 'Календарь');
await n.tap('#views [data-cm="month"]'); await wait(100);
// the reminder in the card
const openCal6 = async () => { await n.$eval('.cal-day > .card[data-id="6"]', e => e.scrollIntoView({ block: 'center' })); await wait(80); await n.tap('.cal-day > .card[data-id="6"] .t'); await wait(150); };
await n.tap(`.dc[data-date="${TOM}"]`); await wait(100); await n.tap('#dsX'); await wait(80); await openCal6();
await n.$eval('#edit [name=time]', e => { e.value = '09:30'; }); await n.click('#segRp [data-v="weekly"]'); await n.$eval('#remRow', e => e.scrollIntoView({ block: 'center' })); await shot(n, 'new-sheet'); await n.click('#edit .foot .btn'); await wait(250);
const rm = await lastOp(n, 'remind'); check('the reminder is set in the card', rm && rm.id === 6 && rm.at === TOM + 'T09:30' && rm.repeat === 'weekly', JSON.stringify(rm));
check('…and is seen on the card', !!(await n.$('.card[data-id="6"] .m.rem')));
// delete → undo
await openCal6(); await n.click('#del'); await wait(200);
check('deleted at once, with «Отменить»', !(await n.$('.card[data-id="6"]')) && /Отменить/.test(await say(n)));
await undoTap(n); await wait(100); check('…the card is back', (await lastOp(n, 'undo')).undo === 77 && !!(await n.$('.card[data-id="6"]')));
// the archive opens a card and has a chart
await menu(n, '[data-view="archive"]');
check('archive: the chart by days', (await n.$$('.abars button')).length >= 28 && await n.$eval(`[data-bar="${T}"]`, e => !e.classList.contains('z')));
await shot(n, 'new-archive'); await n.tap('#arcMain .arow .at'); await wait(150);
check('archive: a tap opens the card', await n.$eval('#sheet', e => e.classList.contains('on'))); await n.click('#cancel');
// «Мой день»
await go(n, 'day'); await wait(200); await shot(n, 'new-my');
check('my day: the count, the overdue, the tasks of today', /из/.test(await n.$eval('.hero', e => e.textContent)) && !!(await n.$('.my [data-late]')) && !!(await n.$('.my .card[data-id="2"]')) && !(await n.$('.my .card[data-id="8"]')));
await n.tap('.my .card[data-id="2"] [data-chk]'); await wait(200); check('my day: a tick', (await lastOp(n, 'move')).id === 2 && !(await n.$('.my .card[data-id="2"]')));
await n.tap('.my .card[data-id="1"] .t'); await wait(150); check('my day: a tap opens the card', await n.$eval('#sheet', e => e.classList.contains('on'))); await n.click('#cancel');
check('no page errors (new)', !(await n.evaluate(() => __errors.length)), (await n.evaluate(() => __errors.join('; '))));
// the agents' bot: no results / memory, nothing its server cannot do
const g = await page('light', 390, 800, true, 'team-bot');
check('agents: only their pages', (await g.$$eval('.nav a,.nav button', as => as.filter(a => a.offsetWidth).map(a => a.textContent.trim()))).join() === 'Календарь,Доска,Кошелёк' && !(await g.$('[data-late]')));
await g.tap('#fab'); await wait(100); await g.type('#qt', 'встреча завтра в 10:00'); await g.click('#qa .foot .btn'); await wait(150);
check('agents: the time stays in the words (no reminder there)', (await lastOp(g, 'add')).title === 'встреча в 10:00' && (await lastOp(g, 'add')).due === TOM && !(await lastOp(g, 'add')).at, JSON.stringify(await lastOp(g, 'add')));
await g.tap('.card[data-id="2"] .t'); await wait(150); check('agents: no reminder field', await g.$eval('#remRow', e => e.hidden));

// a full phone: a tap makes no date formatters by the hundred (it froze for 1–2 s), the same answer does not redraw
const f = await page('dark', 390, 800, true, 'ai-bot', '#calendar');
const made = await f.evaluate(async () => { const O = Intl.DateTimeFormat; let k = 0; Intl.DateTimeFormat = new Proxy(O, { construct(t, a) { k++; return new t(...a); } }); for (const m of ['year', 'week', 'month', 'day', 'month']) document.querySelector(`#views [data-cm="${m}"]`).click(); Intl.DateTimeFormat = O; return k; });
check('speed: dates are not formatted anew on every tap', made < 15, made + ' formatters in 5 taps');
const kept = await f.evaluate(async () => { const x = document.querySelector('.grid'), n = __ops.length; document.dispatchEvent(new Event('visibilitychange')); await new Promise(r => setTimeout(r, 300)); return __ops.length > n && x.isConnected; });
check('speed: nothing new from the server — nothing is redrawn', kept); await f.close();

// 19.12, evening: a swipe anywhere on the board, his own order of the columns, the salute
const s = await page('dark'), sc = await s.createCDPSession(), tt = (type, x, y) => sc.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
for (const [n, y] of [['head', (await center(s, '.col-h')).y], ['card', (await center(s, '.col[data-col="today"] .card .cb')).y], ['empty place below', 640]]) {
  await s.$eval('.board', b => { b.scrollLeft = 0; }); await still(s);
  await tt('touchStart', 300, y); for (let i = 1; i <= 12; i++) { await tt('touchMove', 300 - i * 20, y); await wait(12); } await tt('touchEnd'); await still(s);
  check('a swipe on the ' + n + ' turns the board', await s.$eval('.col[data-col="doing"]', c => Math.abs(c.getBoundingClientRect().left - 16) < 3));
}
await s.$eval('.board', b => { b.scrollLeft = 0; }); await still(s);
const names = p => p.$$eval('.col h2', h => h.map(x => x.textContent).join()), hd = await center(s, '.tab[data-col="doing"]');
await tt('touchStart', hd.x, hd.y); await s.waitForSelector('.cg', { timeout: 2000 }).catch(() => {}); for (let i = 1; i <= 10; i++) { await tt('touchMove', hd.x - i * 21.5, hd.y); await wait(15); } await shot(s, 'cols-drag'); await tt('touchEnd'); await still(s);
check('a tab is held and dragged: «В процессе» comes first', await names(s) === 'В процессе,Сегодня нужно сделать,Нужно сделать,Готово' && (await s.$$eval('.strip .tab', t => t.map(x => x.dataset.col).join())) === 'doing,today,todo,done' && !(await s.$('.cg,.lift')), await names(s));
check('dragging a column sends nothing to the server', !(await ops(s)).length);
await shot(s, 'cols-done');
await s.reload(); await s.waitForSelector('.card'); await wait(300); await still(s); check('…and it is remembered', (await names(s)).startsWith('В процессе,Сегодня'));
check('the board opens on «Сегодня», though another column stands first', await s.$eval('.tab.on', t => t.dataset.col) === 'today' && await s.$eval('.col[data-col="today"]', c => Math.abs(c.getBoundingClientRect().left - 16) < 3));
await s.tap('.card[data-id="2"] [data-chk]'); await wait(650); await shot(s, 'salute');
check('done: fireworks and praise', !!(await s.$('canvas.fx')) && /Сегодня сделано: 2/.test(await s.$eval('.yay', e => e.textContent)), await s.$eval('.yay', e => e.textContent));
await s.waitForFunction(() => !document.querySelector('.fx,.yay'), { timeout: 4000 }).catch(() => {}); check('…and they go away by themselves', !(await s.$('.fx,.yay')));
await s.tap('.card[data-id="1"] .t'); await wait(150); await s.click('#segSt [data-v="doing"]'); await s.click('#edit .foot .btn'); await s.waitForSelector('.yay.go', { timeout: 2000 }).catch(() => {}); await wait(250); await shot(s, 'start');
check('started: «Поехали!»', /Поехали/.test(await s.$eval('.yay.go', e => e.textContent).catch(() => '')));
await s.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await toCol(s, 'doing'); await still(s); await s.tap('.card[data-id="4"] [data-chk]'); await wait(80);
check('reduced motion: the words without fireworks', !!(await s.$('.yay:not(.go)')) && !(await s.$('canvas.fx'))); check('no page errors (evening)', !(await s.evaluate(() => __errors.length))); await s.evaluate(() => localStorage.clear()); await s.close();

// the bot's «Доска» button: no # in the link → the board, today
const bt = await page('dark', 390, 800, true, 'ai-bot', ''); check('the link of the bot opens the board on «Сегодня»', (await bt.$eval('#ttl', e => e.textContent)) === 'Доска' && await bt.$eval('.tab.on', t => t.dataset.col) === 'today'); await bt.close();
// a page kept by Telegram for 10 minutes finds the newer one by itself, once
let LM = new Date(Date.now() - 864e5), ver = 'old', gets = 0;
const us = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'last-modified': LM.toUTCString(), 'cache-control': 'max-age=600' }); if (q.method === 'HEAD') return r.end(); if (q.url.startsWith('/tasks')) gets++; r.end(fs.readFileSync(path.join(ROOT, 'tasks.html'), 'utf8').replace('<html', `<html data-ver="${ver}"`)); }).listen(8779);
const up = await browser.newPage(), url = 'http://localhost:8779/tasks.html?app=1', verOf = () => up.evaluate(() => document.documentElement.dataset.ver);
await up.goto(url); await wait(300); check('the same version: no reload', await verOf() === 'old' && gets === 1, gets + ' loads');
LM = new Date(Date.now() - 36e5); ver = 'new'; await up.goto('about:blank'); await up.goto(url).catch(() => {});
await up.waitForFunction(() => document.documentElement.dataset.ver === 'new', { timeout: 4000 }).catch(() => {}); await wait(500);
check('a newer version is taken by itself, once', await verOf() === 'new' && gets === 2, gets + ' loads'); await up.close(); us.closeAllConnections(); us.close();

// 2) desktop with a mouse: all five columns at once, drag at once, the sheet from the side, full screen button
const d = await page('light', 1440, 860, false);
check('desktop: all four columns fit on the screen', await d.$$eval('.col', cs => cs.length === 4 && cs.every(c => c.getBoundingClientRect().right <= innerWidth)));
await d.click('#menuBtn'); check('desktop: the full screen button', await d.$eval('#fs', b => !b.hidden && b.offsetHeight > 0)); await d.keyboard.press('Escape');
const a = await center(d, '.card[data-id="4"]'), b = await d.$eval('.col[data-col="done"] .list', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 40 }; });
await d.mouse.move(a.x, a.y); await d.mouse.down();
for (let i = 1; i <= 10; i++) await d.mouse.move(a.x + (b.x - a.x) * i / 10, a.y + (b.y - a.y) * i / 10);
await d.mouse.up(); await wait(200);
check('mouse drag → «Готово»', (await colOf(d, 4)) === 'done');
check('the drop did not open the sheet', !(await d.$eval('#sheet', e => e.classList.contains('on'))));
await shot(d, 'desktop');
const hA = await center(d, '.col[data-col="done"] .col-h'), hB = await center(d, '.col[data-col="today"] .col-h');
await d.mouse.move(hA.x, hA.y); await d.mouse.down(); for (let i = 1; i <= 10; i++) await d.mouse.move(hA.x + (hB.x - hA.x) * i / 10, hA.y); await d.mouse.up(); await wait(100);
check('desktop: a column is dragged by its head', (await d.$$eval('.col', c => c.map(x => x.dataset.col).join())) === 'done,today,doing,todo');
await d.click('.card[data-id="6"] .t'); await wait(450);
check('desktop: the sheet comes from the side', await d.$eval('#edit', f => { const r = f.getBoundingClientRect(); return r.right >= innerWidth - 1 && r.width < 500 && r.height >= innerHeight - 1; }));
await shot(d, 'desktop-sheet');
await d.keyboard.press('Escape');
await menu(d, '[data-view="archive"]');
await shot(d, 'desktop-archive');

await go(d, 'month');
await shot(d, 'new-desktop-calendar');
check('desktop calendar: titles inside the days, the list beside', (await d.$$('.ev[data-id]')).length >= 3 && await d.$eval('.cal-day', e => e.getBoundingClientRect().left > 900 && e.getBoundingClientRect().right <= innerWidth));
const ea = await center(d, '.ev[data-id="6"]'), eb = await center(d, `.dc[data-date="${T}"]`);
await d.mouse.move(ea.x, ea.y); await d.mouse.down(); for (let i = 1; i <= 8; i++) await d.mouse.move(ea.x + (eb.x - ea.x) * i / 8, ea.y + (eb.y - ea.y) * i / 8); await d.mouse.up(); await wait(200);
check('desktop: a task is dragged to another day', (await ops(d)).some(o => o.op === 'edit' && o.id === 6 && o.due === T) && !(await d.$eval('#sheet', e => e.classList.contains('on'))));
check('no page errors (desktop)', !(await d.evaluate(() => __errors.length)));

// 3) dark Telegram theme
const k = await page('dark');
check('dark theme', await k.evaluate(() => document.documentElement.classList.contains('dark')));
await shot(k, 'dark');
await k.close();
// the home is the month; the list under it is today's
const c = await page('dark', 390, 800, true, 'ai-bot', '#calendar'); check('#calendar opens on the month, today chosen', (await c.$$('.dc')).length >= 28 && await c.$eval('.dc.sel', (e, t) => e.dataset.date === t, T)); await shot(c, 'new-dark-calendar');
for (const m of ['year', 'week', 'day']) { await go(c, m); await shot(c, 'dark-' + m); }
await c.click('#menuBtn'); await shot(c, 'dark-menu'); await c.keyboard.press('Escape');
const my = await page('dark', 390, 800, true, 'ai-bot', '#my'); await shot(my, 'dark-my');
const nar = await page('dark', 320, 620, true, 'ai-bot', '#calendar'); check('a narrow phone: the switch and the menu fit', await nar.$$eval('#views button,.nav a,.nav button', b => b.every(x => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && x.scrollWidth <= x.clientWidth + 1; }))); await shot(nar, 'dark-narrow');
const kd = await page('dark', 1440, 860, false);
await shot(kd, 'desktop-dark'); for (const m of ['year', 'month', 'week', 'day']) { await go(kd, m); await shot(kd, 'desktop-dark-' + m); } 

await browser.close(); srv.close();
const bad = results.filter(x => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
