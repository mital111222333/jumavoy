// 24.12: MITAL Academy (repo academy, a static site) — its login through this bot and its whole API, POST team-bot/academy.
// Login: the site asks {op:'start'} → a code (goes to Telegram: t.me/<bot>?start=ac_<code>) and a secret (stays in the browser).
// The person presses Start; a newcomer sends his own number, one who is known presses «✅ Kirish». The browser polls with the
// secret and gets a session token. The bot also gives a one-time button that opens the site already signed in: the page he came
// from may be closed by then. t.me/<bot>?start=academy does the same without the site. SQL: 20261224000001_academy.sql.
// Academy people are NOT CRM logins: they exist only in academy_users.
// deno-lint-ignore-file no-explicit-any
export const AC_START = /^(?:ac_([0-9a-f]{32})|academy|akademiya)$/;
const LOGIN_MIN = 10, SESSION_DAYS = 180, MAX_LOGINS = 500;
const KEYS = ['course', 'catalog', 'scripts', 'trainer', 'exam', 'company', 'home', 'settings'];
const LESSON = /^[\w-]{1,40}$/, TOKEN = /^[0-9a-f]{64}$/;

type Deps = {
  sb: (path: string, o?: { method?: string; body?: any; prefer?: string }) => Promise<any>;
  tg: (method: string, params: any) => Promise<any>;
  say: (chat: number, text: string, kb?: any, priv?: boolean) => Promise<any>;
  agentName: (chat: number) => Promise<string | null>; // a linked agent of the CRM: his name, else null
  botName: () => Promise<string>;
  upload: (path: string, bytes: Uint8Array, mime: string) => Promise<string>;
  siteUrl: () => string; cors: Record<string, string>; log: (msg: string) => void;
};
const q = encodeURIComponent;
const now = () => new Date().toISOString();
const later = (ms: number) => new Date(Date.now() + ms).toISOString();
const hex = (b: Uint8Array) => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const rnd = (n: number) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (s: string) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
const int = (v: any, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
const when = (v: any) => { const t = Date.parse(String(v || '')); return t && t <= Date.now() + 60e3 ? new Date(t).toISOString() : now(); };
export const cleanName = (s: any) => String(s ?? '').replace(/[<>\p{C}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80);
class Bad extends Error { constructor(msg: string, public status = 400) { super(msg); } }

export function makeAcademy(D: Deps) {
  const { sb } = D;
  const pub = (u: any) => ({ id: u.id, name: u.full_name, phone: u.phone, role: u.role, named: !!u.named });

  // ── Telegram ──
  const live = `user_id=is.null&expires_at=gt.`;
  const EXPIRED = 'Havola eskirgan ⏳ Akademiya saytida «Telegram orqali kirish» tugmasini yana bosing.\nСсылка устарела — нажмите кнопку на сайте ещё раз.';
  async function newLogin(row: any = {}) {
    const code = rnd(16), secret = rnd(32);
    await sb('academy_logins', { method: 'POST', body: { code, poll_hash: await sha(secret), expires_at: later(LOGIN_MIN * 60e3), ...row } });
    return { code, secret };
  }
  async function userOf(tgId: number) { return (await sb(`academy_users?tg_id=eq.${tgId}&select=*`))?.[0] || null; }

  const ask = (chatId: number, text: string) => D.say(chatId, text, { keyboard: [[{ text: '📱 Raqamni yuborish', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true });
  async function start(chatId: number, arg: string, from: any) {
    let code = arg.match(AC_START)?.[1];
    if (code) {
      const hit = await sb(`academy_logins?code=eq.${code}&${live}${q(now())}&or=(tg_id.is.null,tg_id.eq.${from.id})`, { method: 'PATCH', prefer: 'return=representation', body: { tg_id: from.id, expires_at: later(LOGIN_MIN * 60e3) } }); // the time counts from Start: the page may have been open for long
      if (!hit?.length) return D.say(chatId, EXPIRED);
    } else code = (await newLogin({ tg_id: from.id })).code;
    const u = await userOf(from.id), agent = await D.agentName(chatId);
    if (u?.phone || agent) return D.say(chatId, `🎓 MITAL Akademiya\n\nAkademiyaga ${cleanName(u?.full_name || agent)} sifatida kirasizmi?\nAgar kirishni oʻzingiz boshlamagan boʻlsangiz, tugmani bosmang.\n\nВойти в Академию? Если вход начали не вы — не нажимайте.`,
      { inline_keyboard: [[{ text: '✅ Kirish / Войти', callback_data: 'ac:' + code }]] });
    return ask(chatId, '🎓 MITAL Akademiya\n\nRoʻyxatdan oʻtish uchun pastdagi «📱 Raqamni yuborish» tugmasini bosing. Parol kerak emas.\nAgar kirishni oʻzingiz boshlamagan boʻlsangiz, hech narsa bosmang.\n\nЧтобы зарегистрироваться, нажмите кнопку «📱 Raqamni yuborish» внизу. Пароль не нужен.');
  }
  async function finish(chatId: number, code: string, u: any, clearKb: boolean) {
    const hit = await sb(`academy_logins?code=eq.${code}&tg_id=eq.${u.tg_id}&${live}${q(now())}`, { method: 'PATCH', prefer: 'return=representation', body: { user_id: u.id } });
    if (!hit?.length) return D.say(chatId, EXPIRED, clearKb ? { remove_keyboard: true } : undefined);
    const { secret } = await newLogin({ tg_id: u.tg_id, user_id: u.id });
    if (clearKb) await D.say(chatId, '✅ Raqam qabul qilindi.', { remove_keyboard: true });
    return D.say(chatId, 'Tayyor! Akademiya sahifasiga qayting — u oʻzi ochiladi. Yoki shu tugmani bosing (10 daqiqa ishlaydi, boshqalarga yubormang).\n\nГотово! Вернитесь на страницу Академии или нажмите кнопку.',
      { inline_keyboard: [[{ text: '🎓 Akademiyani ochish', url: `${D.siteUrl()}#/tg/${secret}` }]] }, true);
  }
  const openLogin = async (tgId: number) => ((await sb(`academy_logins?tg_id=eq.${tgId}&${live}${q(now())}&select=code&order=created_at.desc&limit=1`).catch(() => [])) || [])[0] || null;
  // nobody the bot knows wrote something: he is in the middle of the academy login → the button again; else false
  async function lost(m: any): Promise<boolean> {
    if (!m.from?.id || !await openLogin(m.from.id)) return false;
    await ask(m.chat.id, 'Yozish shart emas: pastdagi «📱 Raqamni yuborish» tugmasini bosing 👇\nПисать не нужно — нажмите кнопку внизу.'); return true;
  }
  // a contact is ours only while this person has an open academy login; otherwise false → the usual handling (hiring etc.)
  async function contact(m: any): Promise<boolean> {
    const c = m.contact, from = m.from; if (!c || !from?.id) return false;
    const l = await openLogin(from.id);
    if (!l) return false;
    if (Number(c.user_id) !== Number(from.id)) { await D.say(m.chat.id, 'Iltimos, oʻz raqamingizni tugma orqali yuboring.\nОтправьте свой номер кнопкой внизу.'); return true; }
    const phone = String(c.phone_number || '').replace(/\D/g, '').slice(0, 15), old = await userOf(from.id);
    const name = cleanName([from.first_name, from.last_name].filter(Boolean).join(' '));
    const [u] = await sb('academy_users?on_conflict=tg_id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=representation',
      body: { tg_id: from.id, phone, username: String(from.username || ''), ...(old?.full_name ? {} : { full_name: name }) } });
    await finish(m.chat.id, l.code, u, true); return true;
  }
  async function button(cq: any) {
    const chatId = cq.message?.chat?.id, from = cq.from, code = String(cq.data || '').slice(3);
    await D.tg('answerCallbackQuery', { callback_query_id: cq.id });
    if (!chatId || !from?.id || !/^[0-9a-f]{32}$/.test(code)) return;
    let u = await userOf(from.id);
    if (!u?.full_name) {
      const agent = await D.agentName(chatId); if (!u && !agent) return D.say(chatId, EXPIRED);
      [u] = await sb('academy_users?on_conflict=tg_id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=representation',
        body: { tg_id: from.id, username: String(from.username || ''), full_name: cleanName(agent || [from.first_name, from.last_name].filter(Boolean).join(' ')) } });
    }
    return finish(chatId, code, u, false);
  }

  // ── the site ──
  async function session(req: Request) {
    const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!TOKEN.test(tok)) return null;
    const [s] = await sb(`academy_sessions?token_hash=eq.${await sha(tok)}&expires_at=gt.${q(now())}&select=user_id`) || [];
    if (!s) return null;
    const [u] = await sb(`academy_users?id=eq.${s.user_id}&select=*`) || [];
    return u ? { u, tok } : null;
  }
  // PostgREST gives at most 1000 rows a call: the leader's table needs all of them
  async function all(path: string) {
    const out: any[] = [];
    for (let off = 0; off < 50000; off += 1000) { const p = await sb(`${path}&limit=1000&offset=${off}`) || []; out.push(...p); if (p.length < 1000) break; }
    return out;
  }
  const ops: Record<string, (b: any, u: any, tok: string) => Promise<any>> = {
    async start() {
      await sb(`academy_logins?expires_at=lt.${q(now())}`, { method: 'DELETE' });
      if (((await sb(`academy_logins?select=code&limit=${MAX_LOGINS}`)) || []).length >= MAX_LOGINS) throw new Bad('Hozir juda koʻp soʻrov. Bir necha daqiqadan keyin urinib koʻring.', 429);
      const bot = await D.botName(); if (!bot) throw new Bad('Telegram bot javob bermayapti. Birozdan keyin urinib koʻring.', 503);
      const { code, secret } = await newLogin();
      return { secret, url: `https://t.me/${bot}?start=ac_${code}`, ttl: LOGIN_MIN * 60 };
    },
    async poll(b) {
      if (!TOKEN.test(String(b.secret || ''))) return { state: 'gone' };
      const at = `academy_logins?poll_hash=eq.${await sha(b.secret)}&expires_at=gt.${q(now())}`;
      const [done] = await sb(`${at}&user_id=not.is.null`, { method: 'DELETE', prefer: 'return=representation' }) || []; // one use only
      if (!done) return { state: (await sb(`${at}&select=code`))?.length ? 'wait' : 'gone' };
      const [u] = await sb(`academy_users?id=eq.${done.user_id}&select=*`), token = rnd(32);
      await sb(`academy_sessions?expires_at=lt.${q(now())}`, { method: 'DELETE' });
      await sb('academy_sessions', { method: 'POST', body: { token_hash: await sha(token), user_id: u.id, expires_at: later(SESSION_DAYS * 864e5) } });
      return { state: 'ok', token, user: pub(u) };
    },
    async boot(_b, u) {
      const [content, videos, progress, exams] = await Promise.all([
        sb('academy_content?select=key,data,updated_at'), sb('academy_videos?select=lesson_id,url'),
        u ? sb(`academy_progress?user_id=eq.${u.id}&select=*`) : [], u ? sb(`academy_exams?user_id=eq.${u.id}&select=*&order=created_at.asc`) : [],
        u ? sb(`academy_users?id=eq.${u.id}`, { method: 'PATCH', body: { last_seen: now() } }) : null]);
      return { user: u ? pub(u) : null, content, videos, progress, exams };
    },
  };
  const mine: typeof ops = {
    async logout(_b, _u, tok) { await sb(`academy_sessions?token_hash=eq.${await sha(tok)}`, { method: 'DELETE' }); return {}; },
    async name(b, u) {
      const name = cleanName(b.name); if (name.length < 5 || !name.includes(' ')) throw new Bad('Ism va familiyani toʻliq kiriting.');
      const [r] = await sb(`academy_users?id=eq.${u.id}`, { method: 'PATCH', prefer: 'return=representation', body: { full_name: name, named: true } });
      return { user: pub(r) };
    },
    // a late or repeated send never takes away what is already passed
    async progress(b, u) {
      const r = b.row || {}; if (!LESSON.test(String(r.lesson_id || ''))) throw new Bad('lesson');
      const [old] = await sb(`academy_progress?user_id=eq.${u.id}&lesson_id=eq.${r.lesson_id}&select=*`) || [];
      const passed = !!(old?.passed || r.passed);
      const row = { user_id: u.id, lesson_id: r.lesson_id, score: r.score == null ? old?.score ?? null : int(r.score, 1000), total: r.total == null ? old?.total ?? null : int(r.total, 1000), passed, task_done: !!r.task_done,
        attempts: Math.max(old?.attempts || 0, int(r.attempts, 10000)), completed_at: old?.completed_at || (passed ? when(r.completed_at) : null), updated_at: when(r.updated_at) };
      if (row.score != null && row.total != null) row.score = Math.min(row.score, row.total);
      await sb('academy_progress?on_conflict=user_id,lesson_id', { method: 'POST', prefer: 'resolution=merge-duplicates', body: row }); return {};
    },
    async exam(b, u) {
      const e = b.exam || {}, total = int(e.total, 500), score = Math.min(int(e.score, 500), total), cid = String(e.cid || '');
      if (!total || !/^[\w-]{6,60}$/.test(cid)) throw new Bad('exam');
      if (JSON.stringify([e.by_module, e.wrong]).length > 200e3) throw new Bad('exam');
      const percent = Math.round(score / total * 100);
      await sb('academy_exams?on_conflict=user_id,cid', { method: 'POST', prefer: 'resolution=ignore-duplicates', body: { user_id: u.id, cid, score, total, percent, passed: !!e.passed, duration_sec: int(e.duration_sec, 1e6), by_module: e.by_module || {}, wrong: e.wrong || [], created_at: when(e.created_at) } });
      return {};
    },
  };
  const key = (k: any) => { if (!KEYS.includes(k)) throw new Bad('key'); return k; };
  const lead: typeof ops = {
    async agents() {
      const [users, prog, exams] = await Promise.all([all('academy_users?select=*&order=created_at.asc,id.asc'), all('academy_progress?select=*&order=user_id.asc,lesson_id.asc'), all('academy_exams?select=*&order=id.asc')]);
      const by = new Map<string, any>(users.map(u => [u.id, { ...pub(u), username: u.username, created_at: u.created_at, last_seen: u.last_seen, progress: {}, exams: [] }]));
      for (const p of prog) if (by.has(p.user_id)) by.get(p.user_id).progress[p.lesson_id] = p;
      for (const e of exams) by.get(e.user_id)?.exams.push(e);
      return { agents: [...by.values()] };
    },
    async video(b) {
      if (!LESSON.test(String(b.lesson_id || ''))) throw new Bad('lesson');
      const url = String(b.url || '').trim().slice(0, 500);
      if (url) await sb('academy_videos?on_conflict=lesson_id', { method: 'POST', prefer: 'resolution=merge-duplicates', body: { lesson_id: b.lesson_id, url, updated_at: now() } });
      else await sb(`academy_videos?lesson_id=eq.${b.lesson_id}`, { method: 'DELETE' });
      return {};
    },
    async saveContent(b, u) {
      key(b.key); if (!b.data || typeof b.data !== 'object') throw new Bad('data');
      const updated_at = now();
      await sb('academy_content_history', { method: 'POST', body: { key: b.key, data: b.data, note: String(b.note || '').slice(0, 200) || null, saved_by: u.id } });
      await sb('academy_content?on_conflict=key', { method: 'POST', prefer: 'resolution=merge-duplicates', body: { key: b.key, data: b.data, updated_at, updated_by: u.id } });
      return { updated_at };
    },
    async resetContent(b) { await sb(`academy_content?key=eq.${key(b.key)}`, { method: 'DELETE' }); return {}; },
    async history(b) { return { rows: await sb(`academy_content_history?select=id,key,saved_at,note${b.key ? `&key=eq.${key(b.key)}` : ''}&order=saved_at.desc&limit=60`) }; },
    async historyData(b) { return { row: (await sb(`academy_content_history?id=eq.${int(b.id, 1e15)}&select=*`))?.[0] || null }; },
    async upload(b) {
      const ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as any)[b.mime];
      if (!ext) throw new Bad('Faqat rasm fayli (JPG, PNG, WEBP).');
      if (String(b.data || '').length > 7e6) throw new Bad('Rasm juda katta (5 MB gacha).', 413);
      const bytes = Uint8Array.from(atob(String(b.data || '')), c => c.charCodeAt(0)); if (!bytes.length) throw new Bad('Rasm boʻsh.');
      return { url: await D.upload(`${now().slice(0, 7)}/${rnd(10)}.${ext}`, bytes, b.mime) };
    },
  };
  async function api(req: Request): Promise<Response> {
    const out = (v: any, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...D.cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
    if (req.method !== 'POST') return out({ error: 'POST' }, 405);
    try {
      const b = await req.json().catch(() => null) || {}, op = String(b.op || ''), has = (o: any) => Object.hasOwn(o, op);
      if (!has(ops) && !has(mine) && !has(lead)) return out({ error: 'op' }, 400);
      const s = op === 'start' || op === 'poll' ? null : await session(req);
      if (has(ops)) return out(await ops[op](b, s?.u, s?.tok || ''));
      if (!s) return out({ error: 'Qaytadan kiring.' }, 401);
      if (has(lead) && s.u.role !== 'admin') return out({ error: 'Faqat rahbar uchun.' }, 403);
      return out(await (has(mine) ? mine : lead)[op](b, s.u, s.tok));
    } catch (e) {
      if (e instanceof Bad) return out({ error: e.message }, e.status);
      D.log((e as Error).message); return out({ error: 'Serverda xatolik. Birozdan keyin urinib koʻring.' }, 500);
    }
  }
  return { start, contact, lost, button, api };
}
