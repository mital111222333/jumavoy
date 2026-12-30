// 30.12.2026 — 🔐 the safe: passwords, cards, PINFL. They used to go to Gemini, to ai_messages, ai_memory and the notebook as plain text.
// Now a message with a secret stops BEFORE the AI and the history; in the table safe_items there is only AES-GCM ciphertext (title included),
// the key lives in Supabase Vault. This file is the pure part (tested); Telegram and the table are in index.ts. NEVER log values from here.
export type Item = { id: number; t: string; b: string };

// ── encryption ──
const b64 = (u: Uint8Array) => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s); };
const un64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const importKey = (k: string) => crypto.subtle.importKey('raw', un64(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
const aad = (chat: number) => new TextEncoder().encode('safe:' + chat);
export async function seal(key: CryptoKey, chat: number, v: { t: string; b: string }) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(chat) }, key, new TextEncoder().encode(JSON.stringify({ t: v.t, b: v.b })));
  return `v1.${b64(iv)}.${b64(new Uint8Array(c))}`;
}
export async function unseal(key: CryptoKey, chat: number, s: string): Promise<{ t: string; b: string }> {
  const [, iv, c] = s.split('.');
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(iv), additionalData: aad(chat) }, key, un64(c))));
}

// ── what is a secret ──
const CARD = /(?<![\d.])\d{4}([ -]?)\d{4}\1\d{4}\1\d{4}(?![\d.])/g, PINFL = /(?<!\d)[3-6]\d{13}(?!\d)/g;
function luhn(s: string) { let k = 0; for (let i = 0; i < s.length; i++) { let d = +s[s.length - 1 - i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } k += d; } return k % 10 === 0; }
const digits = (s: string) => s.replace(/\D/g, '');
export const cardsIn = (t: string) => [...t.matchAll(CARD)].map(m => m[0]).filter(x => { const d = digits(x); return /^(8600|5614|9860|6262|5440)/.test(d) || /^[2-6]/.test(d) && luhn(d); });
/** the first digit, then DDMMYY of birth: a barcode does not pass */
export const pinflIn = (t: string) => [...t.matchAll(PINFL)].map(m => m[0]).filter(x => +x.slice(1, 3) >= 1 && +x.slice(1, 3) <= 31 && +x.slice(3, 5) >= 1 && +x.slice(3, 5) <= 12);
const WORD = /(?<![\p{L}])(парол\p{L}*|parol\p{L}*|password|passw|пин[- ]?код\p{L}*|pin[- ]?kod\p{L}*|pin|пин|cvv2?|cvc)(?![\p{L}])/giu;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const OIL = /^\d{1,2}w-?\d{2}/i;
/** a word that can only be a password: letters with digits or signs, not an e-mail, a link, an oil grade or a date */
export function pwLike(w: string) {
  const x0 = w.replace(/^[«"'(]+|[»"',;)]+$/g, ''), x = /[\d@#$%^&*_+=~]/.test(x0) ? x0 : x0.replace(/[?!.…]+$/, '');
  if (x.length < 6 || EMAIL.test(x) || /^(https?:|www\.|t\.me|@|\/)/i.test(x) || OIL.test(x) || /^\d{1,4}([.\-/:]\d{1,4})+$/.test(x) || /^[+\d][\d ()-]+$/.test(x)) return false;
  return /\p{L}/u.test(x) && (/\d/.test(x) || /[!@#$%^&*_+=?~]/.test(x)) && !/^\d{1,4}[-‑]?\p{L}{1,8}$/u.test(x);
}
/** passwords named by their word: «parol: …», «пароль от Wi-Fi — …», «PIN 0000» */
export function passwordsIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(WORD)) {
    const pin = /^(pin|пин|cv)/i.test(m[0]), rest = text.slice(m.index! + m[0].length, m.index! + m[0].length + 160), toks = rest.split(/\s+/).filter(Boolean).slice(0, 7);
    const hit = toks.find(w => pwLike(w)) || (() => { // digits only, or a word right after a colon
      const d = rest.match(pin ? /^(?:\s*[:=—–-]?\s*\p{L}+){0,2}\s*[:=—–-]?\s*(\d{3,6})(?![\d.,]|\s*(?:ta|та|sum|сум|som|сом|dollar|доллар|yil|йил|год)|\$)/iu : /^\s*[:=]\s*(\d{4,12})(?!\d)/); if (d) return d[1];
      const c = rest.match(/^\s*[:=]\s*([^\s,;]{6,})(?=[\s,;]|$)/); return c && !/^[\p{Lu}]?[а-яё]+$/u.test(c[1]) ? c[1] : '';
    })();
    if (hit) out.push(hit.replace(/[,;»"]+$/, ''));
  }
  return [...new Set(out)];
}
const seedIn = (t: string) => /(seed|сид[- ]?фраз|mnemonic|мнемон|private key|приватн\S* ключ)/i.test(t) && (/(?:\b[a-z]{3,8}\b[\s,]+){11}\b[a-z]{3,8}\b/.test(t) || /\b(0x)?[a-f0-9]{64}\b/i.test(t));
const passportIn = (t: string) => /(pasport|паспорт|passport)/i.test(t) ? (t.match(/\b[A-ZА-Я]{2} ?\d{7}\b/g) || []) : [];
// «Telegram ⏎ login ⏎ password» without a single word about it: a short block whose last line is one strong word
const blockIn = (t: string) => { const l = t.trim().split('\n').map(x => x.trim()).filter(Boolean); return l.length >= 2 && l.length <= 4 && l.every(x => x.length <= 40) && !/\s/.test(l.at(-1)!) && l.at(-1)!.length >= 8 && /\d/.test(l.at(-1)!) && /[a-z]{3}/i.test(l.at(-1)!) && pwLike(l.at(-1)!) && l.slice(-2, -1).every(x => l.length === 2 || !/\s/.test(x)); };
export const hasSecret = (t: string) => !!(blockIn(t) || cardsIn(t).length || pinflIn(t).length || passwordsIn(t).length || seedIn(t) || passportIn(t).length);
/** the net under the history: a card or a PINFL never stays there whole */
export function maskNumbers(t: string) {
  for (const c of cardsIn(t)) t = t.split(c).join('•••• ' + digits(c).slice(-4));
  for (const p of pinflIn(t)) t = t.split(p).join('🔐');
  return t;
}

// ── words ──
const LAT: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', ғ: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', қ: 'q', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ў: 'o', ф: 'f', х: 'x', ҳ: 'x', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya' };
export const fold = (s: string) => s.toLowerCase().replace(/[а-яёўқғҳ]/g, c => LAT[c] ?? c).replace(/['’‘ʻʼ`]/g, '').replace(/h/g, m => m).replace(/(.)\1+/g, '$1').replace(/[^a-z0-9@.]+/g, ' ').trim();
const ALIAS: [RegExp, string][] = [[/^(insta|inst)$/, 'instagram'], [/^(tg|telega|telegrama?m?)(ni|im|niki|ning)?$/, 'telegram'], [/^(gugl|gogle)\w*/, 'google'], [/^(gmeyl|gmail|jimeyl|jmail)\w*/, 'gmail'], [/^(ayfon|ayfoun|iphon)\w*/, 'iphone'], [/^(epl|epel|aple)$/, 'aple'], [/^(makbuk|macbok|makbok)\w*/, 'macbok'],
  [/^(yuzkard|uzkard|uzkart|uzcart|uzcard)\w*/, 'uzcard'], [/^(xumo|humo)\w*/, 'humo'], [/^(viza|visa)(m|ni|ning|niki)?$/, 'visa'], [/^(binans|binance)\w*/, 'binance'], [/^(baybit|bybit)\w*/, 'bybit'], [/^(yandeks|yandex)\w*/, 'yandex'], [/^(feysbuk|fesbuk|facebok)\w*/, 'facebok'],
  [/^(vayfay|wifi|vaifai|wi)$/, 'wifi'], [/^(jshir|jshshir|pinfl|pinfil)\w*/, 'pinfl'], [/^(jek|jeka|gek)\w*/, 'jek'], [/^(kapital|capital)\w*/, 'kapital'], [/^(vk|vkontakte)$/, 'vkontakte'], [/^(diskord|discord)\w*/, 'discord'], [/^(okeks|okx)$/, 'okx'], [/^(pochta|poshta|mail|meyl|email)\w*/, 'mail'], [/^mayl$/, 'mail'], [/^(uzum)\w*/, 'uzum'], [/^(master)\w*/, 'master']];
const canon = (w: string) => { for (const [re, to] of ALIAS) if (re.test(w)) return to; return w; };
const STOP_START = /^(parol|pas+word|paswd|login|raqam|nomer|number|kart(a|i|u|oy|am|ang|an)?$|kart(a|am|ang|as)(m|n|l|s|d|g|i)|menga|mening|jonat|yubor|tashla|qanday|qana[qk]a|prishli|pokaj|otprav|napomn|se[yi]f|korsat|chiqar|ochir|udal|ubra|royxat|spis[ok]|eslat|iltimos|jumavoy|ak+aunt|account|xisob|manzil|adres|kripto|saqla|kiritgan|kakoy|kaka)/;
const STOP_WORD = new Set('card kod kodi meni men manga moy moi moyo mne moya ber ayt edi ekan qaysi qays nima nechi bor kerak ot dlya skin day safe aka va na iz bilan uchun ni ning ga da dan och ochib top ol chto est vse ves xama hama esla the my xozir endi yana bolgan siz sen uni bu shu shuni bormi mi qil qilib pin pinkod cv cvv cvc qoygan qoy or'.split(' '));
const stop = (w: string) => STOP_START.test(w) || STOP_WORD.has(w);
export const words = (s: string) => fold(s.replace(/wi-?fi/gi, 'wifi').replace(/вай-?фай/gi, 'wifi')).split(' ').filter(w => w && !(w.length < 2 && !/\d/.test(w)));
export const askWords = (s: string) => [...new Set(words(s).filter(w => !stop(w)).map(canon))];
function near(a: string, b: string) { // one letter of difference
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
}
const ear = (w: string) => w.replace(/ks/g, 'x').replace(/c(?!h)/g, 'k').replace(/q/g, 'k').replace(/w/g, 'v'); // «Нетфликс» = Netflix
const hitW = (q0: string, w0: string) => { const q = ear(q0), w = ear(w0); return hit1(q, w); };
const hit1 = (q: string, w: string) => q === w || w.length >= 3 && q.startsWith(w) || q.length >= 4 && w.startsWith(q) || near(q, w);
/** the records he asks for: the most of his words, the title before the rest of the record */
export function find(items: Item[], ask: string, min = 0.6): Item[] {
  const qw = askWords(ask); if (!qw.length) return [];
  const sc = items.map(x => {
    const t = words(x.t).flatMap(w => [w, canon(w)]), b = x.b.length > 1500 ? [] : words(x.b).flatMap(w => [w, canon(w), ...w.split(/[@.]/)]).filter(w => w.length > 2);
    let s = 0; for (const q of qw) s += t.some(w => hitW(q, w)) ? 1 : b.some(w => q === w || q.length >= 4 && w.startsWith(q)) ? 0.7 : 0;
    return { x, s: s / qw.length };
  }).filter(r => r.s >= min);
  const top = Math.max(0, ...sc.map(r => r.s)); return sc.filter(r => r.s >= top - 0.01).map(r => r.x);
}

// ── what he wants ──
export const SAFE_WORD = /(^|[^\p{L}])(seyf|seif|сейф|sayf(?=ga|dan|im|ni)|\/safe|\/seyf)/iu;
const ASK = /(парол|parol|passw|пин[- ]?код|pin[- ]?kod|пинфл|pinfl|jshshir|жшшир|cvv|логин|login|(kart|карт)\p{L}*\s+(raqam|nomer|рақам|раками|ракам|номер)|номер\p{L}*\s+(моей\s+|моя\s+)?карт|сид[- ]?фраз|seed|паспорт\p{L}*\s+(сери|номер|raqam)|pasport\p{L}*\s+(seri|raqam|nomer)|(hamyon|кошел)\p{L}*\s+(manzil|adres|адрес)|адрес\p{L}*\s+кошел)/iu;
// «send this card to Karim», «remind me» — his order to the bot about somebody: goes to the AI as before (the history is masked)
const ORDER = /(eslat|эслат|напомн|jo['’ʻ]?nat|жўнат|отправь|yubor|юбор|перешли|yozib\s+ber|agentga|mijozga|klientga)/iu;
const PUT = /(qo['’ʻ]?y(?!gan)|қўй|кўй|куй|saqla(?!gan)|сақла|сакла|сохран|полож|добав|qo['’ʻ]?sh|запиш|zapishi|yozib\s*qo|sol(?=$|\s))/iu;
export type Want = { do: 'add'; body: string } | { do: 'ask'; words: string; strict: boolean } | { do: 'list'; cards?: boolean } | { do: 'wait' } | null;
export function want(text: string): Want {
  const t = text.trim(), sw = SAFE_WORD.test(t), sec = hasSecret(t);
  if (/^\/(safe|seyf)(@\w+)?$/i.test(t)) return { do: 'list' };
  if (sec && (sw || !ORDER.test(t))) return { do: 'add', body: payload(t) };
  if (sec) return null;
  if (sw) {
    if (PUT.test(t)) { const p = payload(t); return /[:\n]/.test(t) && p.length >= 4 && p !== t ? { do: 'add', body: p } : { do: 'wait' }; }
    return askWords(t).length ? { do: 'ask', words: t, strict: true } : t.length <= 80 ? { do: 'list' } : null;
  }
  if (t.length > 140 || !ASK.test(t)) return null;
  return askWords(t).length ? { do: 'ask', words: t, strict: false } : t.length <= 60 ? { do: 'list', cards: /(kart|карт)/iu.test(t) } : null;
}
/** without «seyfga qo'y:» in front */
export function payload(t: string) {
  return t.replace(/(?<![\p{L}])(\/safe|\/seyf|(shuni|buni|это|вот)?\s*(в\s+)?(seyf|seif|сейф|sayf)\p{L}*)\s*/giu, ' ').replace(/^\s*((qo['’ʻ]?y\p{L}*|қўй\p{L}*|saqla\p{L}*|сохрани\p{L}*|положи\p{L}*|добавь\p{L}*|запиши\p{L}*)[\s,:-]*)+/iu, '').replace(/^[\s,:—-]+/, '').trim();
}

// ── one record from his words ──
const LABEL = /(?<![\p{L}])(парол\p{L}*|parol\p{L}*|password|логин\p{L}*|login\p{L}*|пин[- ]?код\p{L}*|pin[- ]?kod\p{L}*|pin|cvv2?|karta\p{L}*|карта|карты|картани|raqam\p{L}*|рақам\p{L}*|номер\p{L}*|nomer\p{L}*|eslab\s+qol\p{L}*|эслаб\s+қол\p{L}*|эслаб\s+кол\p{L}*|запомни|uchun|учун|от|для|bu|mana|вот|мой|моя|mening|yangi|новый|новая|o['’ʻ]?zgar\p{L}*|ўзгар\p{L}*|узгар\p{L}*|изменил\p{L}*|теперь|endi)(?![\p{L}])/giu;
export const isTitle = (l: string) => { const x = l.trim(); return !!x && x.length <= 60 && !EMAIL.test(x) && !pwLike(x) && !cardsIn(x).length && !pinflIn(x).length && /\p{L}{2}/u.test(x) && !/^(парол|parol|логин|login|пин|pin)\p{L}*\s*:?$/iu.test(x) && !passwordsIn(x).length; };
export function titleOf(body: string): string {
  const ls = body.split('\n').map(x => x.trim()).filter(Boolean), card = cardsIn(body)[0], tail = card ? ` ••${digits(card).slice(-4)}` : '';
  let t = '';
  if (ls.length > 1 && isTitle(ls[0])) t = ls[0];
  else {
    let s = ls[0] || ''; const cut = [cardsIn(s)[0], pinflIn(s)[0], passwordsIn(s)[0], s.match(EMAIL)?.[0]].filter(Boolean).map(x => s.indexOf(x!)).filter(i => i >= 0);
    const at = cut.length ? Math.min(...cut) : -1; s = at > 0 ? s.slice(0, at) : at === 0 ? s.slice(s.search(/\s|$/)) : s;
    const co = s.indexOf(':'); if (co > 0 && s.slice(0, co).replace(LABEL, '').trim() || co > 0 && at < 0) s = s.slice(0, co); // «пароль от компа: …» — what follows is the value
    t = s.split(/[\s,;:=—–]+/).filter(w => !pwLike(w)).join(' ').replace(LABEL, ' ');
  }
  t = t.replace(/[\s,;:=—–-]+/g, ' ').trim(); if (hasSecret(t) || /^(мой |mening )?(пинфл|pinfl|jshshir|жшшир)\p{L}*$/iu.test(t)) t = '';
  if (!t) { const m = body.match(EMAIL); t = card ? 'Karta' : pinflIn(body).length ? 'PINFL' : m ? m[0] : seedIn(body) ? 'Seed fraza' : passportIn(body).length ? 'Pasport' : 'Parol'; }
  return (t[0].toUpperCase() + t.slice(1)).slice(0, 50) + tail;
}
/** a long list in blocks separated by empty lines → one record a block; a block without a secret joins the one before it */
export function splitList(text: string): { t: string; b: string }[] {
  const blocks = text.replace(/\r/g, '').split(/\n[ \t]*\n+/).map(x => x.trim()).filter(Boolean); if (blocks.length < 3) return [{ t: titleOf(text), b: text.trim() }];
  const out: { t: string; b: string }[] = [];
  for (const b of blocks) { if (!b.includes('\n') && isTitle(b) && out.length) out[out.length - 1].b += '\n' + b; else out.push({ t: titleOf(b), b }); }
  return out;
}
/** the table «Мои_данные»: a sheet title, a header row, rows «a | b | c» */
export function parseTable(text: string): { t: string; b: string }[] {
  const out: { t: string; b: string; key: string }[] = []; let head: string[] = [], sec = '';
  const NAME: [RegExp, string][] = [[/логин|login/i, 'Login'], [/парол|parol/i, 'Parol'], [/номер|raqam/i, 'Raqam'], [/срок|muddat/i, 'Muddat'], [/cvv/i, 'CVV'], [/pin/i, 'PIN'], [/адрес/i, 'Manzil'], [/^id$/i, 'ID'], [/замет|izoh/i, 'Izoh']];
  for (const l of text.split('\n')) {
    if (!l.includes('|')) { sec = l.trim(); if (!sec) head = []; continue; }
    const c = l.split('|').map(x => x.trim());
    if (!head.length) { if (c.length >= 3 && /парол|номер|адрес/i.test(l) && !/\d/.test(l)) head = c; continue; }
    const val = (i: number) => /^[—–-]?$/.test(c[i] || '') ? '' : c[i], bankCol = /банк|владел/i.test(head[1] || ''), usdt = sec.match(/USDT[^)]*/i)?.[0] || '';
    const t = [val(0), bankCol ? val(1) : '', usdt && !/пинфл/i.test(c[0]) ? usdt.trim() : ''].filter(Boolean).join(' '), b: string[] = [];
    head.forEach((h, i) => { if (!i || bankCol && i === 1 || /повтор/i.test(h) || !val(i)) return; const nm = /пинфл/i.test(c[0]) ? 'PINFL' : (NAME.find(([re]) => re.test(h)) || [])[1]; b.push(`${nm || h}: ${val(i)}`); });
    if (!b.length) continue;
    const card = cardsIn(l)[0], login = val(1);
    out.push({ t: (/пинфл/i.test(t) ? 'PINFL' : t) + (card ? ` ••${digits(card).slice(-4)}` : ''), b: b.join('\n'), key: bankCol ? '' : login });
  }
  const many = new Map<string, number>(); for (const x of out) many.set(fold(x.t), (many.get(fold(x.t)) || 0) + 1);
  return out.map(x => ({ t: many.get(fold(x.t))! > 1 && x.key ? `${x.t} · ${x.key}`.slice(0, 60) : x.t, b: x.b }));
}
/** the values that must not stay anywhere else: cards, PINFL, passwords (short codes are not looked for one by one) */
export function secretsOf(b: string): string[] {
  const out = [...cardsIn(b), ...pinflIn(b), ...passwordsIn(b).filter(x => x.length >= 6)];
  for (const l of b.split('\n')) {
    const m = l.match(/^Parol: (.+)$/); if (m) out.push(...m[1].split(' / ').map(x => x.trim()).filter(x => x.length >= 6 && !(/^\p{L}+$/u.test(x) && x.length < 9)));
    else if (!/^(Login|Izoh|Manzil|ID|Muddat): /.test(l)) for (const w of l.trim().split(/\s+/)) if (pwLike(w)) out.push(w);
  }
  return [...new Set(out)];
}
/** the same text without the safe's values; hits — how many places were closed */
export function redactAll(text: string, vals: string[], json = false): { text: string; hits: number } {
  let hits = 0; const put = (v: string) => { if (v && text.includes(v)) { const p = text.split(v); hits += p.length - 1; text = p.join('🔐'); } };
  const nums = new Set(vals.map(v => /^[\d -]+$/.test(v) ? digits(v) : '').filter(Boolean));
  for (const v of [...vals].sort((a, b) => b.length - a.length)) { if (json) put(JSON.stringify(v).slice(1, -1)); put(v); }
  for (const c of cardsIn(text)) if (nums.has(digits(c))) put(c);
  return { text, hits };
}
export const covered = (vals: string[], items: { b: string }[]) => { const all = items.map(x => x.b).join('\n'), num = all.split('\n').map(digits).join(' '); return vals.filter(v => !(all.includes(v) || /^[\d -]+$/.test(v) && num.includes(digits(v)))); };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function card(x: Item, uz: boolean) {
  if (x.b.length > 1500) return `🔐 <b>${esc(x.t)}</b>\n\n<pre>${esc(x.b.replace(/\n{3,}/g, '\n\n').slice(0, 3400))}</pre>`;
  const ls = x.b.split('\n').map(l => l.trim()).filter(Boolean).filter(l => fold(l) !== fold(x.t)).map(l => { const m = l.match(/^([\p{L} ]{2,20}): (.+)$/u); return m ? /^Izoh$/.test(m[1]) ? `${m[1]}: ${esc(m[2])}` : `${esc(m[1])}: <code>${esc(m[2])}</code>` : `<code>${esc(l)}</code>`; });
  return `🔐 <b>${esc(x.t)}</b>\n\n${ls.join('\n')}\n\n<i>${uz ? 'Bosib nusxa oling. 2 daqiqada oʻzi oʻchadi.' : 'Нажмите, чтобы скопировать. Через 2 минуты сообщение исчезнет.'}</i>`.slice(0, 4000);
}
