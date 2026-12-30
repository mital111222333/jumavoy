// 19.12.2026 (owner): the agent's working day in JUMAVOY — the moving part (tables, Telegram, AI). The texts, the buttons and the
// rules are in shift.ts / shop.ts (pure, tested). Everything here is reached only through the linked login: every query carries the
// agent's own user_id, no operation takes an agent's name or id.
//   team_shifts          — the day: route, where he is now, when it ended, the total, the two confirmations
//   team_visit_reports   — one visit: asked → open (voices come in) → review (the finished report is shown to him) → done (he
//                          confirmed; owner_state new → ok / back)
//   client_prices        — the prices in the client's shop from confirmed reports («new» until the owner's OK)
// Migration 20261219000001_agent_day.sql. Without it, or with TEAM_DAY_FLOW=off, the bot works as before (index.ts asks on()).
// deno-lint-ignore-file no-explicit-any
import * as R from './report.ts';
import * as V from './visit.ts';
import * as DY from './day.ts';
import * as PL from './plan.ts';
import * as RT from './routes.ts';
import * as S from './shop.ts';
import * as SH from './shift.ts';

export type Deps = {
  env: (k: string, d?: string) => string; sb: (path: string, o?: any) => Promise<any>; tg: (m: string, p: any) => Promise<any>; say: (chat: number, text: string, kb?: any) => Promise<void>;
  fetchT: (u: string, i?: RequestInit, ms?: number) => Promise<Response>; localParts: (d?: Date) => any; redact: (s: any) => string; fnUrl: () => string; crmBase: () => string;
  whoIs: (chat: number) => Promise<any>; cabinetOf: (uid: string) => Promise<any>; clientsOf: (cab: any) => any[]; findClient: (cab: any, q: string) => { x: string; s: number }[];
  setting: (chat: number, k: string) => Promise<string>; setSetting: (chat: number, k: string, v: string) => Promise<void>;
  extract: (chat: number, row: any, transcript: string, latest?: string) => Promise<any>; finishVisit: (row: any, cab: any, o: any) => Promise<false | { wants: number | null }>;
  baseOf: (uid: string) => Promise<{ owner: string | null; region: string }>; ownerSay: (text: string, o?: { kb?: any; quiet?: boolean }) => Promise<boolean>; planExtra: (uid: string, cab: any) => Promise<any>;
  clientReports: (uid: string, crm: string | null, place: string | null) => Promise<any[]>; clientAliases: (crm: string | null, place: string | null) => Promise<string[]>; dossierRows: (names: string[]) => Promise<any[] | null>;
  linkoVisits: (day: string) => Promise<any>; linkoMoney: (day: string, agent: string) => Promise<any>; orEq: (col: string, names: string[]) => string; VSEL: string;
};

const n = (v: any) => Number(v) || 0;
const q = encodeURIComponent;
const FSEL_ADD = ',voices,review_at,agent_ok_at,owner_state,owner_note';
const LIVE = ['asked', 'open', 'review'];

export function makeFlow(D: Deps) {
  const { sb, tg, say } = D;
  const nowIso = () => new Date().toISOString(), today = () => D.localParts().date as string;
  const hm = (iso: any) => (iso ? D.localParts(new Date(iso)).time as string : '');
  const warn = (w: string) => (e: any) => { console.warn('day flow:', w, D.redact(e?.message || e)); return null; };
  const FSEL = D.VSEL + FSEL_ADD;
  const hasData = (r: any) => !!r?.data && typeof r.data.is_report === 'boolean';
  const url = (extra = '') => `${D.env('TEAM_AGENT_URL', 'https://mital111222333.github.io/jumavoy/agent.html')}?api=${q(D.fnUrl())}${extra}`;
  const crmUrl = (x = '') => `${D.crmBase()}#/agentday${x}`;

  // ── is the new day on: the switch and the tables of the migration (asked rarely; a missing table is looked for again in a minute) ──
  let GATE = { at: 0, v: false };
  async function on() {
    if (D.env('TEAM_DAY_FLOW', 'on') === 'off') { GATE = { at: 0, v: false }; return false; }
    if (Date.now() - GATE.at < (GATE.v ? 30 : 1) * 60e3) return GATE.v;
    const v = await Promise.all([sb('team_shifts?select=id,owner_state&limit=1'), sb('client_prices?select=id,pkey,vs&limit=1'), sb('team_visit_reports?select=id,owner_state,owner_told&limit=1'), sb('kb_pending?select=id,report_id&limit=1')]).then(() => true, () => false);
    GATE = { at: Date.now(), v }; return v;
  }
  // so'm for $1 by the Central Bank: only for comparing prices, shown as «≈»
  let RATE = { at: 0, v: null as number | null };
  async function rate() {
    if (Date.now() - RATE.at < (RATE.v ? 6 * 60 : 10) * 60e3) return RATE.v;
    let v: number | null = null;
    try { const r = await D.fetchT('https://cbu.uz/ru/arkhiv-kursov-valyut/json/', {}, 6000), j = await r.json(), x = Number((Array.isArray(j) ? j : []).find((c: any) => c?.Ccy === 'USD')?.Rate); if (x > 1000) v = x; } catch (e) { warn('rate')(e); }
    RATE = { at: Date.now(), v: v ?? RATE.v }; return RATE.v;
  }

  // ── the day's row ──
  const shiftOf = async (uid: string, day = today()) => ((await sb(`team_shifts?user_id=eq.${uid}&day=eq.${day}&select=*`)) || [])[0] || null;
  const setShift = async (id: number, body: any, cond = '') => ((await sb(`team_shifts?id=eq.${id}${cond}`, { method: 'PATCH', prefer: 'return=representation', body })) || [])[0] || null;
  // 21.12: the owner changed the route while the day is on → the day goes on by the new one
  async function sameRoute(s: any, cab: any) {
    const r = s.status === 'active' ? RT.plannedOf(cab, s.user_id, s.day) : null;
    return r?.length && JSON.stringify(r) !== JSON.stringify(s.route || []) ? await setShift(s.id, { route: r }, '&status=eq.active') || s : s;
  }
  // the cards sent before the day has its row (the first client's one, with the morning route)
  async function morningCards(chatId: number): Promise<string[]> {
    try { const j = JSON.parse((await D.setting(chatId, 'ahead')) || '{}'); return j.d === today() && Array.isArray(j.c) ? j.c : []; } catch { return []; }
  }
  async function ensureShift(who: any, chatId: number, cab: any, by: 'button' | 'gps'): Promise<{ s: any; fresh: boolean }> {
    const uid = who.user_id, day = today(), have = await shiftOf(uid, day);
    if (have) return { s: await sameRoute(have, cab), fresh: false };
    const x = await D.planExtra(uid, cab).catch(e => { warn('route')(e); return {}; }), b = await D.baseOf(uid), seen = await morningCards(chatId);
    const ins = await sb('team_shifts?on_conflict=user_id,day', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=representation',
      body: { user_id: uid, supervisor_id: who.supervisor_id || null, owner_id: b.owner, agent: cab?.agent || who.name || '', chat_id: chatId, day, start_by: by, route: PL.routeOf(cab, x, day), data: seen.length ? { cards: seen } : {} } });
    return ins?.[0] ? { s: ins[0], fresh: true } : { s: await shiftOf(uid, day), fresh: false };
  }
  const dayRows = async (uid: string, day = today()) => (await sb(`team_visit_reports?user_id=eq.${uid}&day=eq.${day}&select=${FSEL}&order=started_at.desc`)) || [];
  const rowOf = async (uid: string, id: number) => ((await sb(`team_visit_reports?id=eq.${id}&user_id=eq.${uid}&select=${FSEL}`)) || [])[0] || null;
  const seenKeys = (rows: any[]) => new Set(rows.filter(r => r.status !== 'skipped').flatMap(r => [DY.nkey(r.crm_client), DY.nkey(r.client)]).filter(Boolean));
  function routeState(s: any, rows: any[]) {
    const keys = [...seenKeys(rows)], route: string[] = Array.isArray(s?.route) ? s.route : [], skip: string[] = s?.data?.skip || [];
    // «Chust Akmal» of the route = «Chust Akmal Moychi» of the GPS zone: every word of the shorter name is in the longer one
    const within = (a: string, b: string) => { const [x, y] = [a.split(' '), b.split(' ')].sort((p, q) => p.length - q.length); return x.length >= 2 && x.every(w => y.includes(w)); };
    const been = (c: string) => { const k = DY.nkey(c); return keys.some(x => x === k || within(x, k)); };
    // the next one = the first not visited AFTER the client he was at last; those left behind come at the end
    let at = -1;
    for (const r of rows) if (r.status !== 'skipped') { const ks = [DY.nkey(r.crm_client), DY.nkey(r.client)].filter(Boolean); at = route.findIndex(c => { const k = DY.nkey(c); return ks.some(x => x === k || within(x, k)); }); if (at >= 0) break; }
    return { route, done: route.filter(been).length, next: [...route.slice(at + 1), ...route.slice(0, at + 1)].find(c => !been(c) && !skip.includes(c)) || null };
  }

  // ── the prices known at this client: approved ones + his own that still wait ──
  async function known(uid: string, names: string[]) {
    if (!names.length) return [];
    const b = await D.baseOf(uid); if (!b.owner) return [];
    const rows = await sb(`client_prices?owner_id=eq.${b.owner}&${D.orEq('client', names)}&status=neq.no&select=*&order=day.desc&limit=400`).catch(warn('prices'));
    return S.currentPrices((rows || []).filter((r: any) => r.status === 'ok' || r.user_id === uid));
  }
  // ── the card of one client: everything to know before going in, and the goal ──
  async function cardOf(uid: string, cab: any, client: string, s: any): Promise<SH.Card> {
    const day = today(), names = await D.clientAliases(client, null).catch(() => [client]);
    const [reports, dos, prices] = await Promise.all([D.clientReports(uid, client, client).catch(() => []), D.dossierRows(names).catch(() => null), known(uid, names)]);
    const info = DY.infoOf(reports.map((r: any) => ({ ...r, crm_client: client })), [], [client], day)[client] || {};
    const row = D.clientsOf(cab).find(c => c.name === client) || null, mine = (x: any) => x?.client === client;
    const rivals = prices.filter(p => !p.ours).map(p => ({ client, brand: p.brand, product: [p.product, p.pack].filter(Boolean).join(' '), price: p.buy, currency: p.currency, day: p.day }));
    const line = PL.clientLine(client, cab, { rivals }, day), route: string[] = s?.route || [], i = route.indexOf(client);
    const fx = RT.routeOfUser(uid), stop = fx ? (RT.dayOf(fx, day)?.stops || []).find((x: any) => (RT.crmName(x[0], D.clientsOf(cab).map(c => c.name)) || x[0]) === client) : null;
    return { client, place: i >= 0 ? `${i + 1}/${route.length}` : '', arrive: stop?.[3] as string | undefined, row, card: cab?.cards?.[client] || {}, cal: (cab?.cal || []).filter(mine),
      once: (cab?.contracts?.once || []).filter(mine), long: (cab?.contracts?.long || []).filter(mine), stock: info.stock, ask: line.ask, offer: line.offer, agreed: info.agreed || [],
      last: info.last || null, dossier: (dos || []).map((d: any) => d.notes).filter(Boolean)[0] || '', prices, today: day };
  }
  const panelKb = (extra = '') => ({ inline_keyboard: [[{ text: SH.BTN.panel, web_app: { url: url(extra) } }]] });
  async function sendCard(chatId: number, uid: string, cab: any, client: string, s: any, head = '') {
    const c = await cardOf(uid, cab, client, s);
    await say(chatId, (head ? head + '\n\n' : '') + SH.cardText(c, await rate()), panelKb(`&c=${q(client)}`));
    const cards = [...new Set([...(s?.data?.cards || []), client])].slice(-60);
    if (s?.id) await setShift(s.id, { data: { ...(s.data || {}), cards } }).catch(warn('cards'));
  }
  // 21.12 (owner): the information about the clients comes along the route, before he is there — the first client's card with the
  // morning route, the next one's as soon as he leaves a client. Once a day per client; where he goes is still his own choice.
  async function first(uid: string, chatId: number, route: string[]) {
    if (!route.length || !await on() || await shiftOf(uid)) return;
    const cab = await D.cabinetOf(uid); if (!cab || (await morningCards(chatId)).includes(route[0])) return;
    await D.setSetting(chatId, 'ahead', JSON.stringify({ d: today(), c: [route[0]] })); // marked first: never twice
    await sendCard(chatId, uid, cab, route[0], { route }, SH.HEAD.first);
  }
  async function ahead(uid: string) {
    const s0 = await shiftOf(uid); if (s0?.status !== 'active' || !s0.chat_id || !(await D.whoIs(s0.chat_id))) return;
    const cab = await D.cabinetOf(uid); if (!cab) return;
    const s = await sameRoute(s0, cab), next = routeState(s, await dayRows(uid)).next;
    if (next && !(s.data?.cards || []).includes(next)) await sendCard(s.chat_id, uid, cab, next, s, SH.HEAD.next);
  }
  // 30.12: the next client in short, inside the message about the visit he has just left ('' — none, or he has seen him today)
  async function aheadShort(uid: string): Promise<string> {
    const s0 = await shiftOf(uid); if (s0?.status !== 'active') return '';
    const cab = await D.cabinetOf(uid); if (!cab) return '';
    const s = await sameRoute(s0, cab), next = routeState(s, await dayRows(uid)).next; if (!next || (s.data?.cards || []).includes(next)) return '';
    const c = await cardOf(uid, cab, next, s);
    await setShift(s.id, { data: { ...(s.data || {}), cards: [...new Set([...(s.data?.cards || []), next])].slice(-60) } }).catch(warn('cards'));
    return `➡️ KEYINGI:\n${SH.shortCard(c, await rate())}`;
  }
  async function goTo(chatId: number, uid: string, cab: any, s: any, client: string) {
    const up = await setShift(s.id, { cur_client: client, cur_route: (s.route || []).includes(client) });
    await sendCard(chatId, uid, cab, client, up || s);
  }

  // ── «▶️ Kunni boshlash» ──
  async function start(chatId: number, who: any, cab: any) {
    const { s, fresh } = await ensureShift(who, chatId, cab, 'button');
    if (!s) return say(chatId, "Bo'lmadi, birozdan keyin qayta bosing.");
    if (s.status === 'done') return say(chatId, 'Bugungi kun yakunlangan ✅ Ertaga davom etamiz.');
    const rows = await dayRows(who.user_id), st = routeState(s, rows);
    await say(chatId, fresh ? `☀️ Ish kuni boshlandi — ${hm(s.started_at)}. Marshrutda ${st.route.length} ta mijoz.\nHar bir mijozdan chiqqach pastdagi «${SH.BTN.next}» ni bosing.` : `Ish kuni ${hm(s.started_at)} da boshlangan ✅`, SH.dayKeyboard);
    if (s.status === 'review') await setShift(s.id, { status: 'active', ended_at: null });
    if (fresh && st.next && !(s.data?.cards || []).includes(st.next)) return goTo(chatId, who.user_id, cab, s, st.next); // (his card may be here since the morning)
    return askRoute(chatId, s, rows);
  }
  async function askRoute(chatId: number, s: any, rows?: any[], head = '') {
    const r = rows || await dayRows(s.user_id), st = routeState(s, r);
    return say(chatId, (head ? head + '\n\n' : '') + SH.nextText(st.done, st.route.length, st.next), SH.nextKb(st.next, url('&t=clients')));
  }

  // ── the finished report shown to the agent ──
  const voicesOf = (r: any) => (Array.isArray(r.voices) && r.voices.length) || (String(r.transcript || '').match(/🎤/g) || []).length;
  const reviewOut = async (r: any, later = false) => {
    const kb = SH.reviewKb(r.id, url(`&r=${r.id}`));
    if (later) kb.inline_keyboard.push([{ text: '🕒 Keyinroq tasdiqlayman', callback_data: 'sh:later' } as any]);
    return { text: SH.reviewText({ client: r.crm_client || r.client, time: `${hm(r.started_at)}${r.ended_at ? '–' + hm(r.ended_at) : ''}`, minutes: n(r.minutes), voices: voicesOf(r), note: r.owner_state === 'back' ? r.owner_note || 'qayta tekshiring' : '', facts: r.facts }, hasData(r) ? r.data : {}, await rate()), kb };
  };
  // every voice is read: if one came in while another was being read, all of them are read again
  async function freshData(chatId: number, r: any) {
    const full = String(r.transcript || '');
    if (hasData(r) && n(r.data_len) >= full.length) return r;
    const d = await D.extract(chatId, r, full).catch(warn('extract'));
    if (!d) return r;
    const data = SH.mergeFlow(hasData(r) ? r.data : null, { ...d, is_report: true });
    const up = await sb(`team_visit_reports?id=eq.${r.id}&data_len=lte.${full.length}`, { method: 'PATCH', prefer: 'return=representation', body: { data, data_len: full.length } }).catch(warn('save'));
    return up?.[0] ? { ...r, data, data_len: full.length } : r;
  }
  async function toReview(chatId: number, r0: any, later = false) {
    const r = await freshData(chatId, r0);
    if (r.status !== 'review') await sb(`team_visit_reports?id=eq.${r.id}&status=in.(asked,open,missed)`, { method: 'PATCH', body: { status: 'review', review_at: nowIso() } });
    return reviewOut({ ...r, status: 'review' }, later);
  }
  async function sendReview(r: any) {
    if (!r.chat_id) return;
    const o = await toReview(r.chat_id, r);
    await say(r.chat_id, o.text, o.kb);
  }

  // ── «➡️ Keyingi mijoz» ──
  async function next(chatId: number, who: any, cab: any) {
    const { s } = await ensureShift(who, chatId, cab, 'button');
    if (!s) return say(chatId, "Bo'lmadi, birozdan keyin qayta bosing.");
    if (s.status === 'done') return say(chatId, 'Bugungi kun yakunlangan ✅ Ertaga davom etamiz.');
    const rows = await dayRows(who.user_id), later: number[] = s.data?.later || [];
    const wait = rows.find((r: any) => (r.status === 'review' || (r.status === 'open' && r.transcript)) && !later.includes(r.id));
    if (wait) { const o = await toReview(chatId, wait, true); return say(chatId, o.text, o.kb); }
    const lastRow = rows[0];
    if (lastRow && ['asked', 'missed'].includes(lastRow.status) && !later.includes(lastRow.id)) return say(chatId, `🔕 «${lastRow.crm_client || lastRow.client}» bo'yicha hisobot yo'q. Hozir ovozda ayting — narxlar va kelishuv esdan chiqmasin.`, SH.silentKb(lastRow.id));
    return askRoute(chatId, s, rows);
  }

  // ── one voice / text about the visit ──
  const fixMode = async (chatId: number, id: number) => { const p = (await D.setting(chatId, 'act')).split(':'); return p[0] === 'vr' && n(p[1]) === id && p[3] === 'fix'; };
  async function step(chatId: number, row: any, said: string): Promise<{ text: string; kb?: any } | null> {
    const fixing = await fixMode(chatId, row.id), before = String(row.transcript || '');
    // «yopiq ekan» — the visit is finished, no questions
    if (!before && !fixing && V.shutSaid(said)) {
      const c = await sb(`team_visit_reports?id=eq.${row.id}&status=in.(asked,open,missed)`, { method: 'PATCH', prefer: 'return=representation', body: { status: 'absent', done_at: nowIso(), transcript: said.slice(0, 1000) } }).catch(warn('shut'));
      if (c?.length) {
        const s = await shiftOf(row.user_id), st = s?.status === 'active' ? routeState(s, await dayRows(row.user_id)) : null, name = row.crm_client || row.client;
        return { text: `🚪 Yozib qo'ydim: «${name}» yopiq edi. Hisobot kerak emas.${st?.next ? `\n\n➡️ Keyingi: ${st.next}` : ''}`, ...(st ? { kb: SH.nextKb(st.next, url('&t=clients')) } : {}) };
      }
    }
    if (fixing) said = said.replace(/^\[([^\]]*)\]/, '[$1 TUZATISH]');
    said = said.slice(0, 14000);
    const draft = before ? `${before}\n${said}` : said;
    // a failed AI never loses the words: they are written down and read again with the next voice or at «Keyingi mijoz»
    let d = await D.extract(chatId, row, draft, before && !fixing ? said : undefined).catch(warn('extract'));
    if (d && !d.is_report && !fixing) return null;
    const full = String((await sb('rpc/team_visit_append', { method: 'POST', body: { p_id: row.id, p_text: said } })) || draft);
    if (full !== draft) d = await D.extract(chatId, row, full).catch(warn('extract')) || null; // another voice came in meanwhile
    if (fixing) await D.setSetting(chatId, 'act', `vr:${row.id}:${Date.now()}`);
    // (a button may have been pressed, a field edited while the AI was reading)
    const cur = ((await sb(`team_visit_reports?id=eq.${row.id}&select=${FSEL}`)) || [])[0] || row;
    if (!d) return { text: "✅ Yozib oldim. Hisobotni tuzish biroz cho'ziladi — davom etavering, hech narsa yo'qolmaydi.", kb: SH.stepKb(row.id, hasData(cur) ? cur.data : {}) };
    const data = SH.mergeFlow(hasData(cur) ? cur.data : null, { ...d, is_report: true });
    const saved = await sb(`team_visit_reports?id=eq.${row.id}&data_len=lt.${full.length}`, { method: 'PATCH', prefer: 'return=representation', body: { data, data_len: full.length } }).catch(warn('save'));
    const r = saved?.[0] ? { ...cur, data, data_len: full.length, transcript: full } : cur;
    if (r.status === 'review') return reviewOut(r);
    // he has already left → the finished report at once, not «yozib oldim» and the report later
    if (r.ended_at) return toReview(chatId, r);
    return { text: SH.stepText(r.data, (full.match(/🎤|✍️/g) || []).length, await rate(), r.facts), kb: SH.stepKb(row.id, r.data) };
  }
  // which visit the next message is for: the one he replied to → the one he pressed a button for → the newest live one
  async function target(chatId: number, uid: string, m: any) {
    const get = async (f: string, st: string[], hours: number) => ((await sb(`team_visit_reports?user_id=eq.${uid}&status=in.(${st.join(',')})&asked_at=gte.${q(new Date(Date.now() - hours * 3600e3).toISOString())}&${f}&select=${FSEL}&order=asked_at.desc&limit=1`).catch(warn('target'))) || [])[0] || null;
    const reply = n(m?.reply_to_message?.message_id);
    if (reply) { const r = await get(`asked_msg=eq.${reply}`, LIVE, 36); if (r) return r; }
    const [kind, id] = (await D.setting(chatId, 'act')).split(':');
    if (kind === 'vr' && n(id)) { const r = await get(`id=eq.${n(id)}`, [...LIVE, 'missed'], 72); if (r) return r; }
    return get('id=gt.0', LIVE, V.VISIT.OPEN_HOURS);
  }

  // ── «✅ To'g'ri»: the report is finished — the base, the prices, the owner ──
  async function confirm(chatId: number, who: any, r0: any, cab: any): Promise<{ ok: boolean; text: string }> {
    const r = await freshData(chatId, r0), client = r.crm_client || r.client;
    if (!hasData(r)) return { ok: false, text: "Hisobot hali tayyor emas — bir daqiqadan keyin qayta bosing." };
    const again = r.owner_state === 'back', b = await D.baseOf(who.user_id);
    const fin = await D.finishVisit(r, cab, { flow: true, again });
    if (!fin) return { ok: false, text: 'Hisobot allaqachon yuborilgan ✅' };
    const d = r.data;
    if (b.owner) {
      const rows = S.priceRows(d.prices || [], { owner_id: b.owner, user_id: who.user_id, supervisor_id: who.supervisor_id || null, agent: r.agent || who.name || '', report_id: r.id, day: r.day, client, region: b.region }, await rate());
      await sb(`client_prices?report_id=eq.${r.id}&status=eq.new`, { method: 'DELETE' }).catch(warn('prices clear'));
      if (rows.length) await sb('client_prices', { method: 'POST', body: rows }).catch(async e => { warn('prices save')(e); await sb('client_prices', { method: 'POST', body: rows }).catch(warn('prices save 2')); });
    }
    // one quiet message per visit (the total of the day comes with a sound)
    await D.ownerSay(SH.ownerText({ agent: r.agent || '', client, day: r.day, time: `${hm(r.started_at)}${r.ended_at ? '–' + hm(r.ended_at) : ''}`, minutes: n(r.minutes), debt: r.facts?.debt }, d, await rate()), { kb: SH.ownerKb(r.id, crmUrl(`?v=${r.id}`)), quiet: true }).catch(warn('owner'));
    const pr = d.prices || [];
    return { ok: true, text: `✅ «${client}» — tasdiqlandi, rahbarga yuborildi.${pr.length ? `\n💰 ${pr.length} ta narx yozildi.` : ''}${fin.wants != null ? '\n' + V.wantsDayLine(fin.wants) : ''}${d.tip ? `\n💡 ${d.tip}` : ''}` };
  }

  // ── buttons under the visit messages (vr:…) ──
  async function visitButton(cq: any, chatId: number, who: any, data: string) {
    const answer = (text = '') => tg('answerCallbackQuery', { callback_query_id: cq.id, text: text.slice(0, 190) });
    const unbutton = () => tg('editMessageReplyMarkup', { chat_id: chatId, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } });
    const [, act, idS] = data.split(':'), id = n(idS), r = await rowOf(who.user_id, id);
    if (!r || ![...LIVE, 'missed'].includes(r.status)) return answer(r?.status === 'done' ? 'Bu hisobot tasdiqlangan ✅' : 'Bu hisobot yopilgan');
    const client = r.crm_client || r.client;
    if (act === 'go') { await D.setSetting(chatId, 'act', `vr:${id}:${Date.now()}`); await answer('🎤'); return say(chatId, `🎤 Tayyor — «${client}» haqida ovozli yuboring. Xohlasangiz 5–10 ta bo'lib ayting: narxlar, suhbat, kelishuv.`); }
    if (act === 'fix') { await D.setSetting(chatId, 'act', `vr:${id}:${Date.now()}:fix`); await answer('✏️'); return say(chatId, SH.FIX_ASK(client)); }
    if (act === 'absent' || act === 'skip') {
      if (r.transcript) return answer('Hisobot boshlangan — «👀 Hisobotni ko\'rish» ni bosing');
      await sb(`team_visit_reports?id=eq.${id}&status=in.(asked,open,missed)`, { method: 'PATCH', body: { status: act === 'absent' ? 'absent' : 'skipped', done_at: nowIso() } });
      await unbutton(); await answer(act === 'absent' ? "Yozib qo'ydim: mijoz yo'q edi" : "Yozib qo'ydim: bu mijoz emas");
      const s = await shiftOf(who.user_id); return s?.status === 'active' && r.ended_at ? askRoute(chatId, s) : undefined;
    }
    if (SH.MANUAL[act]) {
      const m = SH.MANUAL[act], full = String((await sb('rpc/team_visit_append', { method: 'POST', body: { p_id: id, p_text: `[${D.localParts().time} 👆] ${m.line}` } })) || r.transcript || '');
      await unbutton(); await answer('✅');
      const base = hasData(r) ? r.data : { is_report: true, order: {}, payment: {}, prices: [], points: {} };
      const d2 = SH.finishData(V.mergeVisit(base, { ...base, manual: { ...(base.manual || {}), ...m.set } }));
      // the length is moved only when everything before the button was already read
      const read = n(r.data_len) >= String(r.transcript || '').length;
      await sb(`team_visit_reports?id=eq.${id}`, { method: 'PATCH', body: { data: d2, ...(read ? { data_len: full.length } : {}) } });
      const r2 = { ...r, data: d2, transcript: full, status: r.status === 'review' ? 'review' : 'open' };
      if (r2.status === 'review') { const o = await reviewOut(r2); return say(chatId, o.text, o.kb); }
      return say(chatId, SH.stepText(d2, 1, await rate()), SH.stepKb(id, d2));
    }
    if (act === 'see' || act === 'done' || act === 'force') {
      if (!r.transcript) return answer('Avval ovozli xabar yuboring');
      await answer('👀'); const o = await toReview(chatId, r); return say(chatId, o.text, o.kb);
    }
    if (act === 'ok') {
      if (!r.transcript) return answer('Avval ovozli xabar yuboring');
      // words that came after the shown report are never confirmed unseen
      if (n(r.data_len) < String(r.transcript).length) { await answer("Yangi gaplar qo'shildi — qayta o'qing"); const o = await toReview(chatId, r); return say(chatId, o.text, o.kb); }
      await unbutton(); await answer('Yuborilyapti…');
      const c = await confirm(chatId, who, r, await D.cabinetOf(who.user_id));
      const s = await shiftOf(who.user_id);
      return c.ok && s?.status === 'active' && r.day === s.day ? askRoute(chatId, s, undefined, c.text) : say(chatId, c.text);
    }
    return answer();
  }

  // ── buttons of the day (sh:…) ──
  async function dayButton(cq: any, chatId: number, who: any, data: string) {
    const answer = (text = '') => tg('answerCallbackQuery', { callback_query_id: cq.id, text: text.slice(0, 190) });
    const [, act, idS] = data.split(':'), uid = who.user_id, cab = await D.cabinetOf(uid);
    if (!cab) return answer('Kabinet hali tayyor emas');
    if (act === 'start') { await answer('▶️'); return start(chatId, who, cab); }
    if (act === 'next') { await answer('➡️'); return next(chatId, who, cab); }
    if (act === 'end' || act === 'endf') { await answer('🏁'); return end(chatId, who, cab, act === 'endf'); }
    // 30.12: the reports waiting in the evening — all at once (each was shown to him when he told it)
    if (act === 'okall') {
      await answer('Yuborilyapti…'); let k = 0;
      for (const r of (await dayRows(uid)).filter((r: any) => (r.status === 'review' || (r.status === 'open' && r.transcript)) && !(r.owner_state === 'back')).slice(0, 15)) if ((await confirm(chatId, who, r, cab).catch(e => { warn('confirm all')(e); return { ok: false }; })).ok) k++;
      if (k) await say(chatId, `✅ ${k} ta hisobot tasdiqlandi, rahbarga yuborildi.`);
      return end(chatId, who, cab);
    }
    if (act === 'ok') { await answer('Yuborilyapti…'); return confirmDay(chatId, who, cab, n(idS), cq.message?.message_id); }
    const s = (await ensureShift(who, chatId, cab, 'button')).s;
    if (!s) return answer('Qayta bosing');
    if (act === 'back') {
      await answer('🚗');
      await setShift(s.id, { status: 'active', ended_at: null, ask_after: new Date(Date.now() + SH.DAY.AGAIN_MIN * 60e3).toISOString(), data: { ...(s.data || {}), asks: 0 } }, '&status=in.(active,review)');
      return say(chatId, "Mayli, davom etamiz 💪 Tugatganingizda «🏁 Kunni tugatish» ni bosing.", SH.dayKeyboard);
    }
    if (s.status === 'done') return answer('Bugungi kun yakunlangan ✅');
    const rows = await dayRows(uid), st = routeState(s, rows);
    if (act === 'route') { if (!st.next) { await answer(); return askRoute(chatId, s, rows); } await answer('🗺'); return goTo(chatId, uid, cab, s, st.next); }
    if (act === 'skip') { await answer('⏭'); const up = st.next ? await setShift(s.id, { data: { ...(s.data || {}), skip: [...(s.data?.skip || []), st.next] } }) : s; return askRoute(chatId, up || s, rows); }
    if (act === 'off') { await answer('↪️'); await setShift(s.id, { cur_client: null, cur_route: false }); return say(chatId, "Mayli. Mijozga kirganingizda GPS o'zi aniqlaydi va ma'lumotini yuboraman. Oldindan ko'rish uchun — ro'yxatdan tanlang:", panelKb('&t=clients')); }
    if (act === 'later') {
      const w = rows.filter((r: any) => ['review', 'asked', 'missed'].includes(r.status)).map((r: any) => r.id); await answer('🕒');
      const up = await setShift(s.id, { data: { ...(s.data || {}), later: [...new Set([...(s.data?.later || []), ...w])] } }); return askRoute(chatId, up || s, rows);
    }
    return answer();
  }

  // ── the total of the day ──
  async function buildDay(uid: string, cab: any, s: any) {
    const day = s.day, agent = cab?.agent || s.agent;
    const [rows, file, money] = await Promise.all([dayRows(uid, day), D.linkoVisits(day).catch(() => null), D.linkoMoney(day, agent).catch(() => undefined)]);
    const rep: any = DY.dayReport({ day, agent, cab, money, visits: rows, linko: file ? R.visitedOf(file, agent) : null, planned: Array.isArray(s.route) ? s.route : null, hm });
    for (const e of rep.clients) {
      const mine = rows.filter((r: any) => hasData(r) && [DY.nkey(r.crm_client), DY.nkey(r.client)].includes(DY.nkey(e.client))).reverse(); // oldest first: the newer words win
      if (!mine.length) continue;
      e.prices = S.mergePrices(mine.flatMap((r: any) => r.data.prices || []));
      e.agreed_uz = mine.map((r: any) => r.data.answer_uz).filter(Boolean).pop() || '';
      e.terms = mine.map((r: any) => r.data.terms).filter(Boolean).pop() || '';
      e.report_ids = mine.map((r: any) => r.id);
    }
    rep.from = hm(s.started_at); rep.to = hm(s.ended_at || nowIso()); rep.rate = await rate();
    return rep;
  }
  async function end(chatId: number, who: any, cab: any, forced = false) {
    const { s } = await ensureShift(who, chatId, cab, 'button'); if (!s) return say(chatId, 'Qayta bosing.');
    if (s.status === 'done') return say(chatId, 'Bugungi kun allaqachon yakunlangan ✅');
    const rows = await dayRows(who.user_id);
    const wait = rows.filter((r: any) => r.status === 'review' || (r.status === 'open' && r.transcript)), silent = rows.filter((r: any) => ['asked', 'missed'].includes(r.status) && !r.transcript);
    if (!forced && (wait.length || silent.length)) {
      const nm = (r: any) => String(r.crm_client || r.client).slice(0, 34);
      return say(chatId, [wait.length ? `⚠️ ${wait.length} ta hisobot hali tasdiqlanmagan — rahbarga ketmagan. Ochib tasdiqlang:` : '', silent.length ? `🔕 ${silent.length} ta tashrif bo'yicha hisobot yo'q. Hozir ham ovozda aytsangiz bo'ladi:` : ''].filter(Boolean).join('\n'),
        { inline_keyboard: [...(wait.length > 1 ? [[{ text: `✅ Hammasi to'g'ri, tasdiqlayman (${wait.length})`, callback_data: 'sh:okall' }]] : []), ...wait.slice(0, 6).map((r: any) => [{ text: `👀 ${nm(r)}`, callback_data: `vr:see:${r.id}` }]), ...silent.slice(0, 6).map((r: any) => [{ text: `🎤 ${nm(r)}`, callback_data: `vr:go:${r.id}` }]), [{ text: '🏁 Baribir yakunlash', callback_data: 'sh:endf' }]] });
    }
    const up = await setShift(s.id, { status: 'review', ended_at: nowIso() }), report = await buildDay(who.user_id, cab, up || s);
    await setShift(s.id, { data: { ...(s.data || {}), report } });
    const t = SH.dayBlocks(report, 'uz', report.rate), msgs = DY.chunks(t.head, t.blocks);
    for (const m of msgs.slice(0, -1)) await say(chatId, m);
    return say(chatId, `${msgs[msgs.length - 1] || t.head}\n\nHammasi to'g'rimi? Tasdiqlasangiz, rahbarga yuboraman.`, SH.dayKb(s.id, url('&t=day')));
  }
  async function dayToOwner(s: any, report: any, note: string, quiet: boolean) {
    const t = SH.dayBlocks(report, 'ru', report.rate), msgs = DY.chunks(`${t.head}\n${note}`, t.blocks);
    if (!msgs.length) msgs.push(`${t.head}\n${note}`);
    for (let i = 0; i < msgs.length; i++) await D.ownerSay(msgs[i], { quiet: quiet || i > 0, ...(i === msgs.length - 1 ? { kb: { inline_keyboard: [[{ text: '✅ Принял', callback_data: `ts:ok:${s.id}` }, { text: 'Открыть в CRM', url: crmUrl(`?d=${s.id}`) }]] } } : {}) });
  }
  async function confirmDay(chatId: number, who: any, cab: any, id: number, msg = 0) {
    const s = ((await sb(`team_shifts?id=eq.${id}&user_id=eq.${who.user_id}&select=*`)) || [])[0];
    if (!s) return say(chatId, 'Topilmadi.');
    if (s.status === 'done') return say(chatId, 'Bu kun allaqachon tasdiqlangan ✅');
    const late = s.status === 'auto', report = await buildDay(who.user_id, cab, s);
    const up = await setShift(id, { status: 'done', confirmed_at: nowIso(), ended_at: s.ended_at || nowIso(), owner_state: 'new', data: { ...(s.data || {}), report } }, '&status=neq.done');
    if (!up) return say(chatId, 'Bu kun allaqachon tasdiqlangan ✅');
    if (msg) await tg('editMessageReplyMarkup', { chat_id: chatId, message_id: msg, reply_markup: { inline_keyboard: [] } });
    await say(chatId, `✅ Rahmat, ${String(s.agent || '').split(/\s+/)[0]} aka! Kun yakuni rahbarga yuborildi. Yaxshi dam oling! 🌙`, { remove_keyboard: true });
    await dayToOwner(up, report, late ? '✅ Агент подтвердил (с опозданием)' : '✅ Агент подтвердил', late).catch(warn('owner day'));
  }

  // ── GPS ──
  // he is at a client (2 min): the day starts by itself if he forgot the button; a client whose card he has not seen today → the card
  async function arrived(fv: any, chatId: number, cab: any, crm: string | null) {
    const who = await D.whoIs(chatId); if (!who) return;
    const { s } = await ensureShift(who, chatId, cab, 'gps'); if (!s || s.status === 'done') return;
    const client = crm || fv.place_name, up = await setShift(s.id, { cur_client: client, cur_route: (s.route || []).includes(client), ...(s.status === 'review' ? { status: 'active', ended_at: null } : {}) }) || s;
    if (!(s.data?.cards || []).includes(client) && !fv.ended_at) { // 30.12: in short — the whole card is one tap away
      const c = await cardOf(who.user_id, cab, client, up);
      await say(chatId, SH.shortCard(c, await rate()), panelKb(`&c=${q(client)}`));
      await setShift(s.id, { data: { ...(up.data || {}), cards: [...new Set([...(up.data?.cards || []), client])].slice(-60) } }).catch(warn('cards'));
    }
  }
  async function questions(v: any, facts: any, names: (string | null)[], uid: string, extra: string[]) {
    const list = await D.clientAliases(names[0], names[1]).catch(() => names.filter(Boolean) as string[]);
    return SH.flowQuestions({ ...v, started: hm(v.started_at), ended: v.ended_at ? hm(v.ended_at) : null }, facts, await known(uid, list), extra);
  }
  // he left: what he told is laid out and sent to him; nothing told → one reminder
  async function left(id: number) {
    const r = ((await sb(`team_visit_reports?id=eq.${id}&select=${FSEL}`)) || [])[0]; if (!r?.chat_id || !(await D.whoIs(r.chat_id))) return;
    if (r.status === 'open' && r.transcript) return sendReview(r);
    if (r.status === 'asked') await askLeft(r);
  }
  // ONE message about the visit he has left: what to say + the next client in short
  async function askLeft(r: any, extra: string[] = []) {
    const mem = r.facts?.memory, pr = mem?.promise, ex = extra.length ? extra : pr && ['broken', 'due'].includes(pr.state) ? [`Va'da qilgan to'lovni so'radingizmi${pr.amount ? ` (${R.money(pr.amount, pr.currency || 'USD').replace('сум', "so'm")})` : ''}?`] : [];
    const text = SH.leftText({ client: r.crm_client || r.client, minutes: n(r.minutes) }, r.facts, ex), next = await aheadShort(r.user_id).catch(e => { warn('next')(e); return ''; });
    const m = await tg('sendMessage', { chat_id: r.chat_id, text: next ? `${text}\n\n${next}` : text, reply_markup: SH.silentKb(r.id), disable_web_page_preview: true });
    if (m?.result?.message_id) await sb(`team_visit_reports?id=eq.${r.id}`, { method: 'PATCH', body: { asked_msg: m.result.message_id } }).catch(warn('asked msg'));
  }

  // ── every minute ──
  async function tick() {
    if (!await on()) return 0;
    let k = 0;
    // the owner sent a report back → the agent sees his words and the report again
    for (const r of (await sb(`team_visit_reports?owner_state=eq.back&owner_told=is.null&select=${FSEL}&limit=10`).catch(warn('back'))) || []) {
      const c = await sb(`team_visit_reports?id=eq.${r.id}&owner_told=is.null`, { method: 'PATCH', prefer: 'return=representation', body: { owner_told: nowIso() } }).catch(warn('back'));
      if (!c?.length || !r.chat_id || !(await D.whoIs(r.chat_id))) continue;
      const o = await reviewOut(r); await say(r.chat_id, o.text, o.kb); k++;
    }
    const p = D.localParts(), open = (await sb(`team_shifts?status=in.(active,review)&day=gte.${R.addDays(p.date, -7)}&select=*`).catch(warn('shifts'))) || [];
    for (const s of open) {
      try {
        if (s.day < p.date || p.time >= SH.DAY.CLOSE_AT) { await autoClose(s); k++; continue; }
        if (s.status !== 'active' || p.time < SH.DAY.ASK_FROM || !s.chat_id) continue;
        const gps = (await sb(`field_visits?day=eq.${s.day}&agent_user=eq.${s.user_id}&select=id,place_name,started_at,ended_at&order=started_at.desc&limit=20`).catch(() => [])) || [];
        const real = gps.filter((g: any) => g.place_name && !V.SELF.test(g.place_name)), ends = real.filter((g: any) => g.ended_at).map((g: any) => Date.parse(g.ended_at));
        const inside = real.some((g: any) => !g.ended_at && Date.now() - Date.parse(g.started_at) < 5 * 3600e3);
        if (!SH.shouldAskEnd(s, { time: p.time, now: Date.now(), lastEnd: ends.length ? Math.max(...ends) : null, inside })) continue;
        const c = await setShift(s.id, { asked_at: nowIso(), ask_after: new Date(Date.now() + SH.DAY.AGAIN_MIN * 60e3).toISOString(), data: { ...(s.data || {}), asks: n(s.data?.asks) + 1 } }, `&status=eq.active${s.ask_after ? `&ask_after=eq.${q(s.ask_after)}` : '&ask_after=is.null'}`);
        if (!c || !(await D.whoIs(s.chat_id))) continue;
        await say(s.chat_id, SH.askEndText((await dayRows(s.user_id, s.day)).filter((r: any) => r.status !== 'skipped').length), SH.askEndKb); k++;
      } catch (e) { warn('shift')(e); }
    }
    return k;
  }
  // 23:30: the day closes by itself — what is there goes to the owner with the mark; the agent may still confirm in the morning
  async function autoClose(s: any) {
    const c = await setShift(s.id, { status: 'auto', ended_at: s.ended_at || nowIso() }, '&status=in.(active,review)'); if (!c) return;
    const cab = await D.cabinetOf(s.user_id); if (!cab) return;
    const report = await buildDay(s.user_id, cab, c), seen = report.clients.filter((e: any) => e.status !== 'crm' && e.status !== 'skipped').length;
    await setShift(s.id, { data: { ...(s.data || {}), report }, ...(seen ? { owner_state: 'new' } : {}) });
    if (!seen) return;
    await dayToOwner(c, report, '⚠️ Агент не подтвердил — день закрыт автоматически', true).catch(warn('owner day'));
    if (s.chat_id && await D.whoIs(s.chat_id)) await tg('sendMessage', { chat_id: s.chat_id, disable_notification: true, text: `🌙 Ish kuni (${SH.dm(s.day)}) o'zi yopildi: siz tasdiqlamadingiz, rahbarga «tasdiqlanmagan» deb ketdi. Ko'rib chiqib, hozir ham tasdiqlashingiz mumkin.`, reply_markup: { inline_keyboard: [[{ text: '✅ Kunni tasdiqlayman', callback_data: `sh:ok:${s.id}` }], [{ text: "📱 Panelda ko'rish", web_app: { url: url(`&t=day&d=${s.day}`) } }]] } });
  }

  // ───────────── the panel (agent.html): the same day, his clients, the prices; signed by Telegram, only his own rows ─────────────
  const ownName = (cab: any, name: any) => { const s = String(name || ''); return D.clientsOf(cab).some(c => c.name === s) || !!cab?.cards?.[s] ? s : null; };
  const visitShort = (r: any) => ({ id: r.id, client: r.crm_client || r.client, day: r.day, from: hm(r.started_at), to: hm(r.ended_at), minutes: n(r.minutes), status: r.status, owner: r.owner_state || null, note: r.owner_note || '', voices: voicesOf(r), miss: hasData(r) ? SH.missList(r.data).all.length : null, prices: hasData(r) ? (r.data.prices || []).length : 0 });
  async function api(uid: string, b: any): Promise<{ status: number; body: any }> {
    const ok = (body: any) => ({ status: 200, body }), bad = (error: string, status = 400) => ({ status, body: { error } });
    if (!await on()) return bad("Panel hali yoqilmagan. / Панель ещё не включена.", 503);
    const cab = await D.cabinetOf(uid); if (!cab) return bad('Kabinetingiz hali tayyor emas', 404);
    const chatId = n((await sb(`team_users?user_id=eq.${uid}&select=chat_id`))?.[0]?.chat_id), who = chatId ? await D.whoIs(chatId) : null;
    if (!who || who.user_id !== uid) return bad('Ruxsat yoʻq', 403);
    const op = String(b?.op || 'home');
    const home = async () => {
      const [s, rows] = await Promise.all([shiftOf(uid), dayRows(uid)]), debt = new Map(D.clientsOf(cab).map(c => [c.name, n(c.debt)]));
      let route: string[] = s?.route || [];
      if (!s) { const x = await D.planExtra(uid, cab).catch(() => ({})); route = PL.routeOf(cab, x, today()); }
      const seen = new Map<string, any>(); for (const r of rows) for (const k of [DY.nkey(r.crm_client), DY.nkey(r.client)]) if (k && !seen.has(k)) seen.set(k, r);
      const fx = RT.routeOfUser(uid), names = D.clientsOf(cab).map(c => c.name), times = new Map((fx ? RT.dayOf(fx, today())?.stops || [] : []).map((x: any) => [RT.crmName(x[0], names) || x[0], x[3]]));
      const back = (await sb(`team_visit_reports?user_id=eq.${uid}&day=lt.${today()}&day=gte.${R.addDays(today(), -14)}&status=in.(open,review)&select=${FSEL}&order=day.desc&limit=20`).catch(() => [])) || [];
      return ok({ agent: cab.agent || who.name, today: today(), rate: await rate(), kpi: cab.kpi || null, target: cab.day || null,
        shift: s ? { id: s.id, status: s.status, from: hm(s.started_at), cur: s.cur_client, cur_route: s.cur_route, skip: s.data?.skip || [] } : null,
        route: route.map(c => ({ client: c, time: times.get(c) || '', debt: debt.get(c) ?? null, status: seen.get(DY.nkey(c))?.status || null })),
        visits: rows.map(visitShort), old: back.filter((r: any) => r.transcript).map(visitShort), wants: rows.reduce((k: number, r: any) => k + (r.data?.wants?.length ? 1 : 0), 0) });
    };
    if (op === 'home') return home();
    if (op === 'start') { await start(chatId, who, cab); return home(); }
    if (op === 'goto') {
      const client = ownName(cab, b.client) || ((await shiftOf(uid))?.route || []).find((c: string) => c === b.client); if (!client) return bad('Bunday mijozingiz yoʻq', 404);
      const { s } = await ensureShift(who, chatId, cab, 'button'); if (!s) return bad('Qayta urinib koʻring', 500);
      if (s.status === 'done') return bad('Bugungi kun yakunlangan');
      await goTo(chatId, uid, cab, s, client); return home();
    }
    if (op === 'clients') {
      const b0 = await D.baseOf(uid), rows = b0.owner ? (await sb(`client_prices?owner_id=eq.${b0.owner}&status=neq.no&select=client,pkey,status,user_id,ours&limit=5000`).catch(() => [])) || [] : [], cnt = new Map<string, Set<string>>();
      for (const r of rows) if (r.status === 'ok' || r.user_id === uid) { const k = DY.nkey(r.client); (cnt.get(k) || cnt.set(k, new Set()).get(k)!).add(r.pkey); }
      return ok({ clients: D.clientsOf(cab).map(c => ({ name: c.name, debt: c.debt ?? null, last: c.lastBuy || null, place: c.landmark || '', prices: cnt.get(DY.nkey(c.name))?.size || 0 })) });
    }
    if (op === 'client') {
      const client = ownName(cab, b.client) || ((await shiftOf(uid))?.route || []).find((c: string) => c === b.client) || null; if (!client) return bad('Bunday mijozingiz yoʻq', 404);
      const names = await D.clientAliases(client, null).catch(() => [client]), b0 = await D.baseOf(uid);
      const [c, facts, visits] = await Promise.all([cardOf(uid, cab, client, await shiftOf(uid)),
        b0.owner ? sb(`ai_client_info?owner_id=eq.${b0.owner}&replaced_by=is.null&${D.orEq('client', names)}&select=category,subject,party,side,detail,price,currency,unit,valid_from&order=valid_from.desc&limit=60`).catch(() => []) : [],
        sb(`team_visit_reports?user_id=eq.${uid}&${D.orEq('crm_client', [client])}&status=in.(open,review,done,absent)&select=${FSEL}&order=started_at.desc&limit=12`).catch(() => [])]);
      const rt = await rate();
      return ok({ card: { ...c, card: { ord: (c.card?.ord || []).slice(-8), pay: (c.card?.pay || []).slice(-8) } }, rate: rt,
        prices: c.prices.map(p => ({ ...p, versus: S.versus(p, rt), markup: S.markup(p, rt), list: p.ours ? S.ownListPrice(p) : null })),
        // the prices have their own block above — here is everything else the owner has approved
        facts: (facts || []).filter((f: any) => f.category !== 'price'),
        visits: (visits || []).map((r: any) => ({ ...visitShort(r), summary: r.data?.summary || '', next: r.data?.next || '' })) });
    }
    if (op === 'rivals') {
      const b0 = await D.baseOf(uid); if (!b0.owner) return ok({ rows: [], base: [], rate: null });
      const mine = new Set([...D.clientsOf(cab).map(c => DY.nkey(c.name)), ...Object.keys(cab?.cards || {}).map(DY.nkey)]), rt = await rate();
      const [rows, base] = await Promise.all([sb(`client_prices?owner_id=eq.${b0.owner}&status=neq.no&select=*&order=day.desc&limit=5000`).catch(() => []),
        sb(`competitor_info?owner_id=eq.${b0.owner}&replaced_by=is.null&kind=in.(promo,discount,contract)&select=brand,product,kind,price,currency,side,detail,region,seen_day,valid_to&order=seen_day.desc&limit=200`).catch(() => [])]);
      // another agent's client is not shown: only his own clients' shops (and what he himself brought)
      const cur = S.currentPrices((rows || []).filter((r: any) => r.user_id === uid || (r.status === 'ok' && mine.has(DY.nkey(r.client)))));
      return ok({ rows: cur.map(p => ({ ...p, versus: S.versus(p, rt), markup: S.markup(p, rt), list: p.ours ? S.ownListPrice(p) : null })), rate: rt,
        base: (base || []).filter((x: any) => !x.region || !b0.region || x.region === b0.region).map((x: any) => ({ ...x, detail: String(x.detail || '').replace(/(^|\s*·\s*)(со слов агента|с фото агента)[^·]*$/i, '') })) });
    }
    if (['report', 'report_save', 'report_ok'].includes(op)) {
      const r = await rowOf(uid, n(b.id)); if (!r) return bad('Hisobot topilmadi', 404);
      const can = [...LIVE, 'missed'].includes(r.status);
      const out = async (x: any) => ok({ ...visitShort(x), can, data: hasData(x) ? { ...x.data, shown: Object.fromEntries([...SH.TEXTS, ...SH.VALUES].map(p => [p, SH.shown(x.data, p) ?? null])) } : null, transcript: String(x.transcript || '').slice(-20000), missing: hasData(x) ? SH.missList(x.data).all : [], rate: await rate() });
      if (op === 'report') return out(can && r.transcript ? await freshData(chatId, r) : r);
      if (!can) return bad(r.status === 'done' ? 'Hisobot tasdiqlangan, oʻzgartirib boʻlmaydi' : 'Hisobot yopilgan');
      if (op === 'report_save') {
        const { data, lines } = SH.editVisit(hasData(r) ? r.data : {}, b.data);
        if (!lines.length) return out(r);
        const full = String((await sb('rpc/team_visit_append', { method: 'POST', body: { p_id: r.id, p_text: `[${D.localParts().time} ✏️ TUZATISH qo'lda] ${lines.join(' | ').slice(0, 3000)}` } })) || r.transcript || '');
        const read = n(r.data_len) >= String(r.transcript || '').length;
        await sb(`team_visit_reports?id=eq.${r.id}`, { method: 'PATCH', body: { data, ...(read ? { data_len: full.length } : {}), ...(r.status === 'review' ? {} : { status: r.ended_at ? 'review' : 'open', ...(r.ended_at ? { review_at: nowIso() } : {}) }) } });
        return out({ ...r, data, transcript: full, status: r.status === 'review' || r.ended_at ? 'review' : 'open' });
      }
      if (!hasData(r)) return bad('Hisobot boʻsh — avval ovozda ayting yoki toʻldiring');
      if (n(r.data_len) < String(r.transcript || '').length) return { status: 409, body: { error: 'Yangi gaplar qoʻshildi — qayta oʻqib chiqing' } };
      const c = await confirm(chatId, who, r, cab);
      if (c.ok) { const s = await shiftOf(uid); if (s?.status === 'active' && s.day === r.day) await askRoute(chatId, s, undefined, c.text); else await say(chatId, c.text); }
      return c.ok ? ok({ ok: true, text: c.text }) : bad(c.text, 409);
    }
    if (op === 'day') {
      const day = /^\d{4}-\d{2}-\d{2}$/.test(String(b.day || '')) ? b.day : today(), s = await shiftOf(uid, day);
      const days = (await sb(`team_shifts?user_id=eq.${uid}&select=id,day,status,owner_state&order=day.desc&limit=30`)) || [];
      if (!s) return ok({ day, days, shift: null, report: null });
      const report = s.status === 'done' && s.data?.report ? s.data.report : await buildDay(uid, cab, s);
      return ok({ day, days, shift: { id: s.id, status: s.status, owner: s.owner_state }, report });
    }
    if (op === 'end') { await end(chatId, who, cab, b.forced === true); return home(); }
    if (op === 'day_ok') { await confirmDay(chatId, who, cab, n(b.id)); return ok({ ok: true }); }
    return bad('op?');
  }
  // «bugun nechta klientga bordim?» — counted by code (29.12: the AI first scolded him about the reports, then answered)
  async function countText(uid: string) {
    const rows = (await dayRows(uid)).filter((r: any) => r.status !== 'skipped'), by = new Map<string, any[]>(); for (const r of rows) { const k = DY.nkey(r.crm_client || r.client); by.set(k, [...(by.get(k) || []), r]); }
    const l = [...by.values()], told = l.filter(x => x.some(r => ['done', 'review'].includes(r.status))).length, shut = l.filter(x => x.every(r => r.status === 'absent')).length, silent = l.filter(x => x.every(r => ['asked', 'missed', 'open'].includes(r.status)));
    return l.length ? `Bugun ${l.length} ta mijozga kirdingiz. Hisobot bor: ${told}${shut ? `, yopiq edi: ${shut}` : ''}${silent.length ? `, hisobotsiz: ${silent.length} (${silent.slice(0, 5).map(x => x[0].crm_client || x[0].client).join(', ')}${silent.length > 5 ? '…' : ''})` : ''}.` : 'Bugun GPS bo\'yicha hali tashrif yo\'q.';
  }
  const word = (chatId: number, who: any, cab: any, w: string) => w === 'start' ? start(chatId, who, cab) : w === 'next' ? next(chatId, who, cab) : end(chatId, who, cab);
  return { countText, on, now: () => GATE.v, rate, start, next, end, word, step, target, fixMode, visitButton, dayButton, arrived, first, ahead, questions, left, askLeft, sendReview, tick, api, url, panelKb, buildDay, known, _reset: () => { GATE = { at: 0, v: false }; RATE = { at: 0, v: null }; } };
}
export type Flow = ReturnType<typeof makeFlow>;
