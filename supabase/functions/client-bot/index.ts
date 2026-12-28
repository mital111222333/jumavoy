// The bot for MITAL's clients — a separate Telegram bot with a Mini App (Supabase Edge Function «client-bot»).
// ai-bot (the owner's) and team-bot (the agents') are not touched.
//
// Who is who: a client sends HIS OWN number with Telegram's contact button (contact.user_id must be the sender). The number is
// looked up among the clients of the agents' cabinets (= LINKO). Found → linked; several different shops share it → nothing is shown
// until the OWNER confirms (never the agent: he could confirm himself and approve his own payments). An agent's Telegram can not be
// a client. On EVERY read name + number are checked against the cabinets again. A chat can only see its links.
// Money: linko.ts (the loader's files, 5 minutes old at most in the day), written by code. No AI anywhere in this bot.
// Payments: pays.ts. The Mini App and the CRM section «Бот клиентов»: app.ts. Questions and complaints go to the owner only.
// Reminders (3 days, 1 day before, on the day, every CLIENT_LATE_EVERY days after): sent by the bot itself; the switch is in the CRM.
//
// Secrets: CLIENT_TG_TOKEN, GH_TOKEN (read mitalcrm-data, the same as ai-bot's). Optional: CLIENT_OWNER_CHAT (else TEAM_REPORT_CHAT /
//   the first of ALLOWED_USERS), CLIENT_LATE_EVERY (3 days), CLIENT_FRESH_MIN (60), CLIENT_APP_URL, TEAM_TG_TOKEN (orders reach an
//   agent who has not pressed Start in this bot)
// «Verify JWT» is off: Telegram's secret header, the Mini App's signed initData, the CRM login, the Vault password for the schedule.
// deno-lint-ignore-file no-explicit-any
import { findPrice } from '../team-bot/price.ts';
import { nkey } from '../_shared/agentday.ts';
import { dm, T, usd } from './texts.ts';
import { _resetCore, APP, _setClock, activeLinks, addDays, agentOf, ago, type Btn, clientOf, cut, env, fetchT, ikb, type Known, known, linksOf, local, log, n, nowIso, nowMs, num, one, openApp, ownerChat, ownerSay, patch, phone9, q, redact, say, sb, setting, tg, token } from './core.ts';
import { _resetLinko, freshMin, linko, moneyOf, type Money } from './linko.ts';
import { addClaim, answerReceipt, parseMoney, syncInvoices, syncPays } from './pays.ts';
import { appApi, crmApi, CORS, sendCasts, toOwnerTalk } from './app.ts';
export { _setClock };
export const _reset = () => { _resetCore(); _resetLinko(); HOOKED = false; SEEN.clear(); }; // tests only
const t = T.uz;

const asOf = (at: string) => { const x = local(new Date(at)); return t.asOf(`${dm(x.date)} ${x.time}`); };
const money = async (k: Known, fresh = false) => moneyOf(k, await linko(fresh));

async function debtText(k: Known) {
  const m = await money(k), out = [`🏪 ${k.client}`];
  if (m.debt < -0.5) out.push(t.none, `${t.advance}: ${usd(m.debt)}`);
  else if (m.debt <= 0.5) out.push(t.none);
  else {
    out.push(`💰 ${t.debt}: ${usd(m.debt)}`);
    if (m.late) out.push(`${t.late}: ${usd(m.late)}`);
    if (m.today) out.push(`${t.today}: ${usd(m.today)}`);
    const next = m.next.filter(x => x.d > local().date).slice(0, 4);
    if (next.length) out.push('', `${t.next}:`, ...next.map(x => `• ${dm(x.d)} — ${usd(x.s)}`));
    if (!m.late && !m.next.length) out.push(t.noPlan);
  }
  if (m.lastPay) out.push('', `${t.lastPay}: ${dm(m.lastPay)}`);
  out.push('', asOf(m.at));
  return out.join('\n');
}
async function ordersText(k: Known) {
  const { orders, at } = await money(k), ord = orders.slice(0, 5);
  if (!ord.length) return `🏪 ${k.client}\n${t.noOrders}`;
  return [`🏪 ${k.client}`, `${t.orders}:`, ...ord.map(o => `• ${dm(o.d)} №${o.id} — ${usd(o.s)}, ${o.left > 0.5 ? `${t.left} ${usd(o.left)}` : t.closed}`), '', asOf(at)].join('\n');
}
export const OFF = ['DELPIN']; // not sold any more
function priceText(query: string) {
  const rows = findPrice(query, 20).filter(p => !OFF.includes(p.brand)).slice(0, 12); if (!rows.length) return '';
  return [...rows.map(p => `• ${p.name} ${p.pack} — ${usd(p.price)}`), '', t.priceNote].join('\n');
}

// ───────────── chats, links, people ─────────────
async function chatRow(m: any): Promise<any> {
  const chat_id = m.chat.id, row = await one(`client_chats?chat_id=eq.${chat_id}&select=*`);
  if (row) return row;
  const fresh = { chat_id, tg_name: cut(`${m.from?.first_name || ''} ${m.from?.last_name || ''}${m.from?.username ? ` @${m.from.username}` : ''}`, 80), lang: 'uz' };
  await sb('client_chats?on_conflict=chat_id', { method: 'POST', body: fresh, prefer: 'resolution=ignore-duplicates' });
  return { ...fresh, state: {}, unknown_told: false };
}
const setState = (chat: number, state: any) => patch(`client_chats?chat_id=eq.${chat}`, { state });
const app = (to = '') => openApp(t.open, to);
const askPhone = { resize_keyboard: true, one_time_keyboard: true, keyboard: [[{ text: t.share, request_contact: true }]] };
const agentChat = async (id: string) => n((await one(`team_users?user_id=eq.${id}&select=chat_id`))?.chat_id);
// an order or a promise for the agent: here with buttons; he has not pressed Start here → through his own JUMAVOY, without them
export async function toAgent(k: Known, text: string, kb: any): Promise<boolean> {
  const chat = await agentChat(k.agent_id).catch(() => 0); if (!chat) return false;
  if (await say(chat, text, kb)) return true;
  const key = env('TEAM_TG_TOKEN'); if (!key) return false;
  try {
    const r = await fetchT(`https://api.telegram.org/bot${key}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: text.slice(0, 4000) }) }, 15000);
    await r.body?.cancel(); return r.ok;
  } catch { return false; } // the error text may hold the token
}
// may this person answer a request of this client: the owner, or the agent who has the client now
async function mayDecide(from: number, k: Known | null) {
  if (from === ownerChat()) return true;
  const a = await agentOf(from); return !!a && !!k && k.agent_id === a;
}
const tellLinked = (l: any, k: Known, who: string) => ownerSay(`🔗 Подключился клиент: ${k.client}\nТелефон: +998${l.phone}\nTelegram: ${who || '—'}\nАгент: ${k.agent}\n\nЕсли это не клиент, отключите.`, ikb([['✖️ Отключить', `lx:${l.id}`]]));
export async function welcome(chat: number, names: string[]) {
  await say(chat, `${t.linked(names.join(', '))}`, { remove_keyboard: true });
  await tg('setChatMenuButton', { chat_id: chat, menu_button: { type: 'web_app', text: 'MITAL', web_app: { url: APP() } } });
  return say(chat, t.menu, app());
}
// one shop often has two accounts in LINKO: «Quva Alisher», «Quva Alisher Spets» — that is one person
export const shopKey = (s: string) => nkey(s).split(' ').filter(w => !/^(spets?|spec|shartnoma|gb)$/.test(w)).join(' ');

async function onContact(m: any, row: any) {
  const chat = m.chat.id;
  if (m.contact.user_id !== m.from.id) return say(chat, t.notOwn, askPhone); // somebody else's contact shows nothing
  const phone = phone9(m.contact.phone_number), hits = phone ? (await known(true)).filter(k => k.phone === phone) : [];
  if (hits.length && await agentOf(chat)) {
    await say(chat, t.agentNo, { remove_keyboard: true });
    return ownerSay(`🚨 Агент пытается войти как клиент\n\nTelegram: ${row.tg_name}\nНомер: +998${phone}\nВ LINKO это: ${hits.map(h => h.client).join(', ')}\n\nЯ его не пустил. Проверьте номер этого клиента в LINKO.`);
  }
  if (!hits.length) {
    await say(chat, t.unknown, askPhone);
    if (!row.unknown_told) {
      await patch(`client_chats?chat_id=eq.${chat}`, { unknown_told: true });
      await ownerSay(`❓ В бот клиентов написал человек, чьего номера нет в базе: ${row.tg_name}, +${String(m.contact.phone_number).replace(/\D/g, '')}`);
    }
    return;
  }
  // Telegram gives a number to one account only: whoever confirmed it before does not own it any more
  await patch(`client_links?phone=eq.${phone}&chat_id=neq.${chat}`, { status: 'off' });
  const status = new Set(hits.map(h => shopKey(h.client))).size === 1 ? 'active' : 'pending';
  const added: any[] = (await sb('client_links?on_conflict=chat_id,client', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=representation',
    body: hits.map(k => ({ chat_id: chat, phone, client: k.client, status, asked_at: nowIso() })) })) || [];
  // his number was changed in LINKO and he confirmed the new one: the old link goes on with it
  for (const k of hits) if (!added.some(a => a.client === k.client)) added.push(...await patch(`client_links?chat_id=eq.${chat}&client=eq.${q(k.client)}&phone=neq.${phone}&status=eq.active`, { phone, status, lost_at: null }));
  // switched off or refused earlier, or nobody answered: never opened by itself — the owner is asked (again), at most once an hour
  for (const k of hits) if (!added.some(a => a.client === k.client)) added.push(...await patch(`client_links?chat_id=eq.${chat}&client=eq.${q(k.client)}&status=in.(off,pending)&asked_at=lt.${q(ago(36e5))}`, { phone, status: 'pending', asked_at: nowIso() }));
  for (const a of added) {
    const k = hits.find(h => h.client === a.client); if (!k) continue;
    if (a.status === 'active') await tellLinked(a, k, row.tg_name);
    else await ownerSay(`📱 +998${phone} · ${row.tg_name}\nЭто хозяин «${k.client}» (агент ${k.agent})?\n\nПодтвердите, и он увидит долг и накладные этого клиента.`, ikb([['✅ Да, это он', `la:${a.id}`], ['✖️ Нет', `ln:${a.id}`]]));
  }
  const live = await linksOf(chat);
  if (live.length) return welcome(chat, live.map(l => l.client));
  return say(chat, t.pending, askPhone);
}

// ───────────── orders and promises ─────────────
const KIND_UZ: Record<string, string> = { order: '🛒 Buyurtma soʻrovi', promise: '📅 Toʻlov vaʼdasi' };
const KIND_RU: Record<string, string> = { order: '🛒 Заказ от клиента', promise: '📅 Клиент обещает оплату' };
// '' — sent; else the text for the client
export async function sendRequest(chat: number, link: any, kind: string, text: string, items: any[] | null = null): Promise<string> {
  const k = await clientOf(link); if (!k) return t.lost;
  const recent = (await sb(`client_requests?chat_id=eq.${chat}&created_at=gte.${q(ago(36e5))}&select=id`)) || [];
  if (recent.length >= 10) return t.many;
  const [r] = await sb('client_requests', { method: 'POST', prefer: 'return=representation', body: { chat_id: chat, link_id: link.id, client: k.client, kind, text: String(text).trim().slice(0, 1500), ...(items ? { items } : {}) } });
  const agent = await toAgent(k, `${KIND_UZ[kind]}\n🏪 ${k.client} · ☎ +998${k.phone}\n\n${r.text}`, ikb([['✅ Koʻrdim, bogʻlanaman', `rk:${r.id}`], ['✖️ Boʻlmaydi', `rn:${r.id}`]]));
  // orders always reach the owner too; a promise — when the agent could not be told
  const boss = kind === 'order' || !agent ? await ownerSay(`${KIND_RU[kind]}\n🏪 ${k.client} · ☎ +998${k.phone}\nАгент ${k.agent}: ${agent ? 'получил' : '⚠️ не получил сообщение'}\n\n${r.text}`, ikb([['✅ Принято', `rk:${r.id}`], ['✖️ Не можем', `rn:${r.id}`]])) : 0;
  return agent || boss ? '' : t.error;
}
// one tap before anything goes out; with several shops the tap also says which one
async function offer(chat: number, links: any[], kind: string, text: string) {
  await setState(chat, { k: 'send', kind, text: cut(text, 1000) });
  const no: Btn = [t.cancel, 'rq:0'];
  const rows: Btn[][] = links.length === 1 ? [[[t.yes, `rq:${links[0].id}`], no]] : [...links.map((l): Btn[] => [[`✅ ${l.client}`, `rq:${l.id}`]]), [no]];
  return say(chat, t.confirm(cut(text, 1000)), ikb(...rows));
}

// ───────────── what does the client want (by code, no AI) ─────────────
const plain = (s: string) => s.toLowerCase().replace(/[ʻʼ‘’`´]/g, "'");
export function quick(text: string): { intent: string } | null {
  const s = plain(text);
  // a discount, a complaint, a dispute, a return — never answered by the bot
  if (/skidka|chegirma|скидк|чегирма|arzon|дешевл|shikoyat|жалоб|noto'?g'?ri|неправильн|xato|ошибк|qaytar|возврат|брак/.test(s)) return { intent: 'call' };
  // «how much / when do I pay?» is a question about the debt; «I have paid» goes to the agent
  const asks = /qancha|qachon|nechpul|necha|қанча|қачон|канча|качон|неча|сколько|когда/.test(s);
  if (!asks && /to'?la(di[mk]|gan(man|miz)|b (qo'?y|bo'?l|yubor)\S*di)|to'?lov (qildi[mk]|qilganman)|pul(ni)? (tashla|yubor|o'?tkaz|ber)(di[mk]|ganman)|(тўла|тула)(дим|дик|ганман|б (қўй|куй|бўл|бул)\S*ди)|(^|\s)(уже )?(я )?(оплатил|заплатил|перев[её]л|отправил деньги)/.test(s)) return { intent: 'paid' };
  if (asks && /to'?la(y|sh)|тўла|тула|плат/.test(s)) return { intent: 'debt' };
  if (/(to'?la|тўла|тула|pul(ni)? ber|пул(ни)? бер|qarz\S* ber|қарз\S* бер|карз\S* бер)(yman|aman|amiz|ymiz|йман|аман|ймиз|амиз)|оплачу|заплачу|переведу/.test(s)) return { intent: 'promise' };
  if (/qar[zs]|қарз|карз|долг|остат(о?к)|сколько.{0,12}должен|просроч|muddat|to'?lov/.test(s) && text.length < 90) return { intent: 'debt' };
  if (/buyurtmalarim|мои заказ|что я (брал|покупал)|nima olgan/.test(s)) return { intent: 'orders' };
  if (/narx|нарх|цен[аыу]|прайс|prays|qancha turadi|necha pul|неч[аи] пул|сколько стоит/.test(s)) return { intent: 'price' };
  if (/^(as+alom|салом|salom|привет|здравствуй|ассалом)[^?]{0,25}$/.test(s)) return { intent: 'hello' };
  return null;
}
const ORDER_RE = /kerak|керак|olib kel|zakaz|заказ|buyurtma|буюртма|нужн|привез/;
const COMPLAINT = /shikoyat|жалоб|aldad|алдад|обман|qo'?pol|груб|xafa|noto'?g'?ri|неправильн/;

async function onMessage(m: any): Promise<unknown> {
  const chat = m.chat.id; if (m.chat.type !== 'private' || m.from?.id !== chat) return;
  const text = String(m.text || '').trim(), isOwner = chat === ownerChat();
  if (isOwner && await ownerCommand(chat, text, m)) return;
  const row = await chatRow(m);
  if (m.contact) return onContact(m, row);
  const links = await linksOf(chat);
  if (!links.length) {
    if (isOwner) return text ? ownerView(chat, text) : say(chat, OWNER_HELP, openApp('📱 Открыть приложение'));
    if (await agentOf(chat)) return say(chat, 'Assalomu alaykum! Bu bot mijozlar uchun. Mijozlaringizning buyurtmalari va toʻlov vaʼdalari shu yerga keladi: tugma bilan javob bering, mijozga xabar boradi.');
    const waits = await one(`client_links?chat_id=eq.${chat}&status=eq.pending&select=id&limit=1`);
    return say(chat, waits ? t.pending : t.hello, askPhone);
  }
  const st = row.state || {};
  if (text) await log(chat, 'user', text);
  if (text === '/start') { await setState(chat, {}); return welcome(chat, links.map(l => l.client)); }
  if (text === '/eslat') { await patch(`client_links?chat_id=eq.${chat}`, { muted: false }); return say(chat, t.unmuted, app()); }
  if (!text) { // a voice, a photo → to the owner as it is
    if (!m.voice && !m.photo && !m.video && !m.document && !m.audio) return say(chat, t.menu, app());
    const kind = m.voice || m.audio ? '🎤 Голосовое' : m.photo ? '🖼 Фото' : '📎 Файл';
    return say(chat, await toOwnerTalk(chat, links, `${kind}${m.caption ? `: ${cut(m.caption, 800)}` : ''}`, 'msg', m.message_id) ? t.toBoss : t.error, app('talk'));
  }
  const fast = quick(text), asked = nowMs() - n(st.at) < 30 * 6e4;
  // the answer to «how much?»
  if (st.k === 'sum' && asked && !(fast && ['debt', 'orders', 'price'].includes(fast.intent))) {
    const v = parseMoney(text); if (!v) return say(chat, t.badSum);
    await setState(chat, {});
    if (st.rid) { const r = await answerReceipt(chat, n(st.rid), false, v); return say(chat, r === 'ok' || r === 'already' ? t.thanks : t.badOk, app()); }
    const l = links.find(x => x.id === st.link) || links[0];
    await addClaim(chat, l.client, v, 'agent', ''); return say(chat, t.claimNew, app());
  }
  if (st.k === 'ask' && st.kind === 'promise' && asked && !(fast && ['debt', 'orders', 'price', 'paid'].includes(fast.intent))) return offer(chat, links, 'promise', text);
  const want = fast?.intent || (ORDER_RE.test(plain(text)) ? 'order' : 'call');
  if (want === 'order' || want === 'promise') return offer(chat, links, want, text);
  await setState(chat, {});
  if (want === 'paid') return askClaim(chat, links, text);
  if (want === 'debt' || want === 'orders') {
    for (const l of links) { const k = await clientOf(l); await say(chat, k ? await (want === 'debt' ? debtText : ordersText)(k) : `🏪 ${l.client}\n${t.lost}`, app(want === 'orders' ? 'inv' : '')); }
    return;
  }
  if (want === 'hello') return say(chat, t.menu, app());
  if (want === 'price') { const p = priceText(text); if (p) return say(chat, p, app('price')); }
  return say(chat, await toOwnerTalk(chat, links, text, COMPLAINT.test(plain(text)) ? 'complaint' : 'msg') ? t.toBoss : t.error, app('talk'));
}
async function askClaim(chat: number, links: any[], text: string) {
  const v = parseMoney(text);
  if (v && links.length === 1 && v.v >= 1) { await addClaim(chat, links[0].client, v, 'agent', cut(text, 300)); return say(chat, t.claimNew, app()); }
  if (links.length > 1) return say(chat, "Qaysi do'kon uchun to'ladingiz?", ikb(...links.map((l): Btn[] => [[l.client, `pd:${l.id}`]])));
  await setState(chat, { k: 'sum', link: links[0].id, at: nowMs() }); return say(chat, t.claimAsk);
}

// ───────────── reminders ─────────────
export const inHours = () => { const p = local(); return p.wd !== 'Sun' && p.h >= 10 && p.h < 19; };
// a later day was promised: until then the old debt is not mentioned
const lateNow = (m: Money, today: string) => m.promise > today ? 0 : m.late;
// why this client is not reminded now ('' = may be)
function whyNot(m: Money, today: string): string {
  if (!m.fresh) return 'данные LINKO не свежие';
  if (m.debt <= 0.5) return 'долга нет';
  if (m.lastPay >= today) return 'сегодня была оплата';
  if (lateNow(m, today) + m.today + m.tomorrow + m.soon < 1) return 'сегодня напоминать не о чем';
  return '';
}
function remindText(k: Known, m: Money) {
  const late = lateNow(m, local().date);
  return [t.remind(k.client), '', ...(late ? [`${t.late}: ${usd(late)}`] : []), ...(m.today ? [`${t.today}: ${usd(m.today)}`] : []), ...(m.tomorrow ? [`${t.tomorrow}: ${usd(m.tomorrow)}`] : []), ...(m.soon ? [`${t.soon}: ${usd(m.soon)}`] : []),
    `💰 ${t.debt}: ${usd(m.debt)}`, '', asOf(m.at), t.remindEnd].join('\n');
}
export async function sendReminders(): Promise<number> {
  if (await setting('remind_auto', true) !== true) return 0;
  const links = (await activeLinks()).filter(l => l.remind && !l.muted); if (!links.length) return 0;
  const D = await linko(true), today = local().date, every = num('CLIENT_LATE_EVERY', 3), since = addDays(today, -every + 1);
  if (!D.bal || freshMin(D) > num('CLIENT_FRESH_MIN', 60)) return 0;
  const done: any[] = (await sb(`client_reminders?day=gte.${since}&select=link_id,day,status`)) || [];
  const told: any[] = (await sb(`client_requests?kind=eq.promise&status=neq.rejected&created_at=gte.${q(ago(every * 864e5))}&select=client`)) || [];
  const open: any[] = (await sb('client_claims?status=eq.new&select=client')) || [], waits: any[] = (await sb('client_receipts?status=in.(bad,changed)&select=client')) || [];
  let made = 0;
  for (const l of links) {
    if (done.some(d => d.link_id === l.id && d.day === today)) continue;
    // he says he has paid, or the sum is being checked: no reminder until that is settled
    if ([...open, ...waits].some(c => c.client === l.client)) continue;
    const k = await clientOf(l); if (!k) continue;
    const m = await moneyOf(k, D); if (whyNot(m, today)) continue;
    // only an old debt: not every day, and not right after the client said when the money comes
    if (!m.today && !m.tomorrow && !m.soon && (done.some(d => d.link_id === l.id && d.status === 'sent') || told.some(r => r.client === l.client))) continue;
    const [r]: any[] = (await sb('client_reminders?on_conflict=chat_id,client,day', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=representation',
      body: { chat_id: l.chat_id, link_id: l.id, client: k.client, day: today, late: lateNow(m, today), today: m.today, tomorrow: m.tomorrow, soon: m.soon, status: 'sending' } })) || [];
    if (!r) continue; // another tick took it
    const kb = { inline_keyboard: [...ikb([[t.paidB, `pd:${l.id}`], [t.promiseB, `pr:${l.id}`]]).inline_keyboard, ...app().inline_keyboard, ...ikb([[t.muteB, `mu:${l.id}`]]).inline_keyboard] };
    const sent = await say(l.chat_id, remindText(k, m), kb);
    await patch(`client_reminders?id=eq.${r.id}`, sent ? { status: 'sent', sent_at: nowIso() } : { status: 'failed', note: 'Telegram не доставил (клиент закрыл бота?)' });
    if (sent) made++; else await ownerSay(`⚠️ Напоминание не доставлено: ${k.client}. Похоже, клиент закрыл бота.`);
  }
  return made;
}
// the number or the name was changed in LINKO: his app is closed until he confirms the new number — the owner should know who did it
async function lostLinks() {
  const all = await known(true); if (!all.length) return;
  for (const l of await activeLinks()) {
    const k = await clientOf(l);
    if (k && l.lost_at) await patch(`client_links?id=eq.${l.id}`, { lost_at: null });
    if (k || l.lost_at) continue;
    const [mine] = await patch(`client_links?id=eq.${l.id}&lost_at=is.null`, { lost_at: nowIso() }); if (!mine) continue;
    const now = all.find(x => x.client === l.client);
    await ownerSay(`⚠️ ${l.client}: приложение клиента закрылось\n\n${now ? `В LINKO изменили телефон: было +998${l.phone}, стало ${now.phone ? '+998' + now.phone : 'пусто'}. Агент: ${now.agent}.` : 'Такого имени в LINKO больше нет (переименовали или убрали у агента).'}\nПока телефон не совпадает, клиент ничего не видит и не подтверждает оплаты.`);
  }
}

// ───────────── the owner ─────────────
const OWNER_HELP = 'Это бот для клиентов MITAL. Управление — в MitalCRM, раздел «Бот клиентов».\n\nСюда приходят сигналы об оплатах, вопросы, жалобы и заказы. Чтобы ответить клиенту, ответьте на его сообщение здесь (свайп влево) или в CRM.\n\n/clients — кто подключён\n\nЧтобы посмотреть глазами клиента, напишите его имя, например: Фозилхон Фаргона. Клиенту ничего не уйдёт.';
// words in any order, Cyrillic or Latin, without apostrophes, the beginning of a word is enough; nothing fits whole → the closest names
export function findNames(query: string, names: string[]): string[] {
  const exact = names.filter(x => x === query.trim()); if (exact.length) return exact;
  const s = nkey(query), words = s.split(' ').filter(Boolean); if (!words.length) return [];
  const same = names.filter(x => nkey(x) === s); if (same.length) return same;
  const pairs = (w: string) => { const t = ` ${w} `; return new Set([...t].slice(1).map((c, i) => t[i] + c)); };
  const like = (w: string, x: string) => { if (x.startsWith(w)) return 1; const p = pairs(w), r = pairs(x); return w.length > 3 && 2 * [...p].filter(v => r.has(v)).length / (p.size + r.size) > 0.6 ? 0.8 : 0; };
  const rows = names.map(x => { const own = nkey(x).split(' '); return { x, s: words.reduce((t, w) => t + Math.max(...own.map(o => like(w, o))), 0) / words.length }; });
  const all = rows.filter(r => r.s === 1), near = all.length ? all : rows.filter(r => r.s >= 0.75);
  return (near.length ? near : rows.filter(r => r.s >= 0.4)).sort((p, r) => r.s - p.s || p.x.localeCompare(r.x)).slice(0, 12).map(r => r.x);
}
// what this client would see — only for the owner
async function ownerView(chat: number, query: string) {
  const all = await known(true), names = findNames(query, all.map(k => k.client)), list = all.filter(k => names.includes(k.client));
  if (!list.length) return say(chat, 'Такого клиента не нашёл. Напишите имя или город по-другому.');
  // the buttons are the names themselves: a tap sends the exact name
  if (list.length > 1) return say(chat, 'Кого показать? Нажмите на имя внизу.', { resize_keyboard: true, one_time_keyboard: true, keyboard: names.map(text => [{ text }]) });
  const k = list[0], m = await money(k, true), why = whyNot(m, local().date);
  await say(chat, `👁 Так увидит клиент (агент ${k.agent}):\n\n${await debtText(k)}`, openApp('📱 Его приложение (просмотр)', `as${encodeURIComponent(k.client)}`));
  return say(chat, why ? `Напоминание сейчас не ушло бы: ${why}.` : `👁 Напоминание:\n\n${remindText(k, m)}`);
}
async function ownerCommand(chat: number, text: string, m: any): Promise<boolean> {
  if (text === '/start' || text === '/help') { await say(chat, OWNER_HELP, openApp('📱 Открыть приложение')); return true; }
  const re = n(m.reply_to_message?.message_id);
  if (re) {
    const w = await one(`client_talk?owner_msg=eq.${re}&select=*`);
    if (w) {
      const said = text || (m.voice ? '🎤 Ovozli xabar' : cut(m.caption, 800) || '📎');
      const okS = text ? await say(w.chat_id, `${t.fromBoss}\n${text}`, app('talk')) : !!(await tg('copyMessage', { chat_id: w.chat_id, from_chat_id: chat, message_id: m.message_id })).ok;
      if (okS) { await sb('client_talk', { method: 'POST', body: { chat_id: w.chat_id, client: w.client, who: 'boss', text: said } }); await patch(`client_talk?chat_id=eq.${w.chat_id}&who=eq.client&read_at=is.null`, { read_at: nowIso() }); }
      await say(chat, okS ? `✅ Отправлено: ${w.client}` : '⚠️ Не доставлено: клиент закрыл бота. Позвоните ему.'); return true;
    }
  }
  if (text === '/clients') {
    const ls: any[] = (await sb('client_links?status=neq.off&select=*&order=client&limit=200')) || [];
    const icon = (l: any) => l.status === 'pending' ? '⏳' : l.muted || !l.remind ? '🔕' : '✅';
    await say(chat, ls.length ? `Клиентов: ${ls.length}\n\n${ls.map(l => `${icon(l)} ${l.client}`).join('\n')}\n\n✅ подключён · 🔕 без напоминаний · ⏳ ждёт вашего подтверждения` : 'Пока никто не подключён.');
    return true;
  }
  const x = text.match(/^\/?(?:test|тест)(?:\s+(.+))?$/i);
  if (x) { await (x[1] ? ownerView(chat, x[1]) : say(chat, 'Напишите имя клиента, например: Фозилхон Фаргона')); return true; }
  return false;
}
// ───────────── buttons ─────────────
async function onButton(cq: any): Promise<unknown> {
  const from = cq.from?.id, chat = cq.message?.chat?.id, [k, idS] = String(cq.data || '').split(':'), id = Math.trunc(n(idS));
  const done = (text = '') => tg('answerCallbackQuery', { callback_query_id: cq.id, ...(text ? { text: text.slice(0, 190), show_alert: true } : {}) });
  if (!from || from !== chat || !/^\d+$/.test(idS || '')) return done();
  const mark = (note: string) => tg('editMessageText', { chat_id: chat, message_id: cq.message.message_id, text: `${String(cq.message.text || '').slice(0, 3000)}\n\n${note.slice(0, 1000)}` });
  // ── the owner's buttons
  if (['lx', 'la', 'ln', 'vc', 'cc'].includes(k)) {
    if (from !== ownerChat()) return done('Ruxsat yoʻq');
    await done();
    const decided = { decided_by: from, decided_at: nowIso() };
    if (k === 'lx') { await patch(`client_links?id=eq.${id}`, { status: 'off', ...decided }); return mark('✖️ Отключён'); }
    if (k === 'vc') return mark(await closeReceipt(id, '') ? '✅ Закрыто' : 'Уже закрыто');
    if (k === 'cc') { const [c] = await patch(`client_claims?id=eq.${id}&status=eq.new`, { status: 'closed', closed_at: nowIso() }); return mark(c ? '✅ Закрыто' : 'Уже закрыто'); }
    return mark(await decideLink(id, k === 'la', from));
  }
  // ── the agent's (or the owner's) buttons
  if (k === 'rk' || k === 'rn') {
    const r = await one(`client_requests?id=eq.${id}&select=*`), l = r ? await one(`client_links?id=eq.${r.link_id}&select=*`) : null;
    if (!r || !l || !await mayDecide(from, await clientOf(l))) return done('Ruxsat yoʻq');
    await done(); return mark(await answerRequest(id, k === 'rk', from));
  }
  // ── the client's buttons: only links of this very chat
  if (k === 'vy' || k === 'vn') {
    await done();
    const r = await answerReceipt(chat, id, k === 'vy'); if (r === 'no') return;
    if (r === 'ok' || r === 'already') return mark(t.thanks);
    if (r === 'done') return mark(t.badOk);
    await mark(t.badOk); await setState(chat, { k: 'sum', rid: id, at: nowMs() });
    return say(chat, t.askSum);
  }
  const row = await one(`client_chats?chat_id=eq.${chat}&select=*`), links = row ? await linksOf(chat) : [], l = links.find(x => x.id === id);
  await done();
  if (k === 'rq') {
    const st = row?.state || {}; if (st.k !== 'send') return;
    // the state is taken with a condition: a double tap sends one request
    const [mine] = await patch(`client_chats?chat_id=eq.${chat}&state->>k=eq.send`, { state: {} }); if (!mine) return;
    if (!l) return say(chat, t.cancelled, app());
    return say(chat, await sendRequest(chat, l, st.kind, st.text) || t.sent, app());
  }
  if (!l) return;
  if (k === 'pd') { await setState(chat, { k: 'sum', link: l.id, at: nowMs() }); return say(chat, t.claimAsk); }
  if (k === 'pr') { await setState(chat, { k: 'ask', kind: 'promise', at: nowMs() }); return say(chat, t.promiseAsk); }
  if (k === 'mu') { await patch(`client_links?id=eq.${l.id}`, { muted: true }); await say(chat, t.muted, app()); return ownerSay(`🔕 ${l.client}: просит не напоминать об оплате.`); }
}
export async function decideLink(id: number, yes: boolean, by: number): Promise<string> {
  const l = await one(`client_links?id=eq.${id}&select=*`), c = l ? await clientOf(l, true) : null;
  if (!l || (yes && !c)) return 'Клиент не найден в базе';
  const [r] = await patch(`client_links?id=eq.${id}&status=eq.pending`, { status: yes ? 'active' : 'off', decided_by: by, decided_at: nowIso() });
  if (!r) return 'Уже решено';
  if (yes) await welcome(l.chat_id, [l.client]);
  return yes ? '✅ Подтверждён' : '✖️ Отклонён';
}
export async function answerRequest(id: number, yes: boolean, by: number): Promise<string> {
  const [r] = await patch(`client_requests?id=eq.${id}&status=eq.new`, { status: yes ? 'accepted' : 'rejected', handled_by: by, handled_at: nowIso() });
  if (!r) return 'Allaqachon javob berilgan · уже ответили';
  const told = await say(r.chat_id, t[yes ? 'accepted' : 'rejected'](r.text), app());
  return !told ? '⚠️ Mijozga xabar yetmadi, qoʻngʻiroq qiling · клиент не получил, позвоните' : yes ? '✅ Mijozga aytildi · клиенту сообщили' : '✖️ Mijozga aytildi · клиенту сообщили';
}
// the owner has looked into it: the client is told that the check is over
export async function closeReceipt(id: number, note: string): Promise<boolean> {
  const [r] = await patch(`client_receipts?id=eq.${id}&status=in.(wait,bad,changed)`, { status: 'closed', closed_at: nowIso(), ...(note ? { note } : {}) }); if (!r) return false;
  if (r.answered_by) await say(r.answered_by, t.settled(usd(n(r.amount))) + (note ? `\n\n${note}` : ''), app());
  return true;
}

// ───────────── schedule and entry ─────────────
let HOOKED = false;
export async function webhookSecret() {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(token()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('client-bot-webhook')))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 48);
}
async function ensureWebhook() {
  if (HOOKED) return;
  const url = `${env('SUPABASE_URL')}/functions/v1/client-bot`, info = await tg('getWebhookInfo', {});
  if (!info.ok) return;
  if (info.result?.url !== url && !(await tg('setWebhook', { url, secret_token: await webhookSecret(), allowed_updates: ['message', 'callback_query'] })).ok) return;
  // the «MITAL» button next to the message field — in every chat of this bot, the owner's too
  await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'MITAL', web_app: { url: APP() } } });
  HOOKED = true;
}
const step = async (name: string, f: () => Promise<unknown>) => { try { return `${name} ${await f() ?? 'ok'}`; } catch (e) { console.error(name, redact((e as Error).message)); return `${name} failed`; } };
export async function tick() {
  if (!token()) return 'no token';
  await ensureWebhook();
  const p = local(), out: string[] = [await step('casts', sendCasts)];
  if (p.h >= 8 && p.h < 22) {
    if (p.min % 3 === 0) out.push(await step('pays', syncPays));
    if (p.min % 5 === 1) out.push(await step('invoices', syncInvoices));
    if (p.min % 30 === 2) out.push(await step('links', lostLinks));
  }
  if (!inHours()) return [...out, 'quiet'].join(' · ');
  // nobody answered the client for an hour → the owner knows (once)
  const old: any[] = (await sb(`client_requests?status=eq.new&escalated_at=is.null&created_at=lt.${q(ago(36e5))}&select=*&order=id&limit=20`)) || [];
  for (const r of old) {
    const [mine] = await patch(`client_requests?id=eq.${r.id}&escalated_at=is.null`, { escalated_at: nowIso() });
    if (mine) await ownerSay(`⏰ Клиенту больше часа никто не ответил: ${r.client}\n${r.text}`, ikb([['✅ Вижу, свяжемся', `rk:${r.id}`], ['✖️ Нет', `rn:${r.id}`]]));
  }
  if (p.min % 5 === 0) out.push(await step('reminders', sendReminders));
  return out.join(' · ');
}
const SEEN = new Set<number>();
export async function handle(u: any): Promise<unknown> { return u.callback_query ? await onButton(u.callback_query) : u.message ? await onMessage(u.message) : undefined; }
export async function serve(req: Request) {
  try {
    if (new URL(req.url).searchParams.get('cron')) {
      const ok = await sb('rpc/client_cron_check', { method: 'POST', body: { p: req.headers.get('x-client-cron') || '' } }).catch(() => false);
      if (ok !== true) return new Response('forbidden', { status: 403 });
      // ?check=1 — is everything reachable: LINKO's files, the cabinets, Telegram (numbers only)
      if (new URL(req.url).searchParams.get('check')) {
        const D = await linko(true), [k, me, hook] = await Promise.all([known(true), tg('getMe', {}), tg('getWebhookInfo', {})]);
        return new Response(JSON.stringify({ linko: D.at, balances: D.bal?.size ?? 0, payments: D.pays?.length ?? null, invoices: D.ledger.length, clients: k.length, bot: me.result?.username, webhook: !!hook.result?.url, hook_error: hook.result?.last_error_message || '', owner: !!ownerChat(), team: !!env('TEAM_TG_TOKEN') }));
      }
      return new Response(await tick());
    }
    const act = new URL(req.url).searchParams.get('api');
    if (act) {
      if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
      return act === 'crm' ? await crmApi(req) : await appApi(req);
    }
    if (req.method !== 'POST' || !token()) return new Response('ok');
    if (req.headers.get('x-telegram-bot-api-secret-token') !== await webhookSecret()) return new Response('forbidden', { status: 403 });
    const u = await req.json().catch(() => null);
    if (!u?.update_id || SEEN.has(u.update_id)) return new Response('ok');
    SEEN.add(u.update_id); if (SEEN.size > 500) SEEN.clear();
    const work = handle(u).catch(async e => {
      console.error('handle', redact((e as Error).message));
      const chat = u.message?.chat; if (chat?.type === 'private') await tg('sendMessage', { chat_id: chat.id, text: t.error });
    });
    const rt = (globalThis as any).EdgeRuntime;
    if (rt?.waitUntil) rt.waitUntil(work); else await work;
    return new Response('ok');
  } catch (e) { console.error('serve', redact((e as Error).message)); return new Response('error', { status: 500 }); }
}
if (!env('CLIENT_BOT_TEST')) (globalThis as any).Deno.serve(serve);
