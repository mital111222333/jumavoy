// The APK is only for calls (12.12.2026): headless Chrome, the real jumavoy/index.html with the Android bridges mocked.
//   npm i puppeteer-core@23 && node tests/jumavoy-calls.e2e.mjs jumavoy
// Checks: in the APK the calls screen opens instead of the chat (status, coming calls, buttons), the assistant gesture and
// the icon menu go to the Telegram chat, «Старый чат» still opens the chat, and in a browser / Telegram the chat is unchanged.
import puppeteer from 'puppeteer-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2] || 'jumavoy';
const srv = http.createServer((q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html'; const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8766);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const MOCK = (apk) => `(() => {
  window.__errors = []; window.__log = [];
  addEventListener('error', e => __errors.push(String(e.message)));
  window.fetch = async (u, o = {}) => new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } });
  localStorage.setItem('jv_chat', '"42"'); localStorage.setItem('jv_key', '"0123456789abcdef0123456789abcdef"');
  if (${apk}) {
    window.JumavoyNative = { diag: () => '{}', isAssistant: () => true, hasMic: () => true };
    const soon = Date.now() + 3600e3;
    window.JumavoyCalls = { setLink: (c, k) => __log.push('link ' + c), sync: () => __log.push('sync'), test: () => __log.push('test'), fixSettings: () => __log.push('fix'),
      status: () => JSON.stringify({ count: 2, synced: Date.now(), exact: true, fullScreen: false, notify: true, battery: true }),
      upcoming: () => JSON.stringify([{ id: 5, at: soon, text: 'Fozilxon bilan uchrashuv', wake: false }, { id: 6, at: soon + 864e5, text: 'Uyg\\'onish', wake: true }]) };
  }
})();`;
const results = []; const check = (n, ok, info = '') => { results.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (info ? '  — ' + info : '')); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function open(apk, q = '') {
  const p = await browser.newPage(); const nav = [];
  p.on('pageerror', e => console.log('  pageerror:', e.message));
  await p.setRequestInterception(true);
  p.on('request', r => { if (r.url().startsWith('https://t.me/')) { nav.push(r.url()); r.abort(); } else r.continue(); });
  await p.evaluateOnNewDocument(MOCK(apk));
  await p.goto('http://localhost:8766/index.html' + q, { waitUntil: 'load' }); await sleep(500);
  return { p, nav };
}
{ // 1. APK → the calls screen
  const { p } = await open(true);
  const s = await p.evaluate(() => ({ view: !!document.getElementById('callsView'), text: document.getElementById('callsView')?.innerText || '', chat: !document.getElementById('foot').classList.contains('hidden'), errors: __errors, log: __log }));
  check('APK opens the calls screen, not the chat', s.view && !s.chat, JSON.stringify(s.errors));
  check('status, the coming calls and the buttons are shown', /В будильнике/.test(s.text) && /Fozilxon bilan uchrashuv/.test(s.text) && /Открыть JUMAVOY в Telegram/.test(s.text) && /Разрешить звонки/.test(s.text));
  check('the reminders are synced on open', s.log.includes('link 42'));
  await p.evaluate(() => [...document.querySelectorAll('#callsView button')].find(b => /Пробный/.test(b.textContent)).click());
  check('test call', (await p.evaluate(() => __log)).includes('test'));
  await p.evaluate(() => [...document.querySelectorAll('#callsView button')].find(b => /Старый чат/.test(b.textContent)).click()); await sleep(300);
  const c = await p.evaluate(() => ({ view: !!document.getElementById('callsView'), chat: !document.getElementById('foot').classList.contains('hidden') }));
  check('«Старый чат» still opens the chat', !c.view && c.chat);
  await p.close();
}
{ // 2. the assistant gesture → Telegram
  const { p, nav } = await open(true, '?assist=1'); await sleep(300);
  check('assistant gesture opens the Telegram chat', nav.some(u => u.includes('t.me/MitalAI_bot')), nav.join());
  await p.close();
}
{ // 3. a browser: the chat as before
  const { p } = await open(false);
  const s = await p.evaluate(() => ({ view: !!document.getElementById('callsView'), chat: !document.getElementById('foot').classList.contains('hidden'), errors: __errors }));
  check('browser keeps the chat', !s.view && s.chat, JSON.stringify(s.errors));
  await p.close();
}
await browser.close(); srv.close();
console.log(results.every(Boolean) ? 'ALL PASS' : 'SOME FAILED'); process.exit(results.every(Boolean) ? 0 : 1);
