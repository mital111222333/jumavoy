// deno-lint-ignore-file no-explicit-any
// What makes JUMAVOY answer like a person — shared by the owner's bot (ai-bot) and the agents' bot (team-bot):
//  • langOf — the language of THIS message (Uzbek in Latin or Cyrillic, or Russian), so the answer comes in it;
//  • calc — arithmetic done by the code (the AI summed 4 × $117,28 as $470,04 — a wrong total in a price quote);
//  • actionClaim / cantClaim / mathClaim — checks of an answer before it goes out: «eslatib qo'yaman (#25)» with no
//    reminder made, «ko'chirdim» with nothing moved, «PDF yubora olmayman» while the bot can send files, sums no
//    function gave. The caller asks the AI once more with the hint; nothing is changed silently.

// ── language ──
// JS \b knows only ASCII letters — next to a Cyrillic letter it never matches, so every word list below is wrapped in
// Unicode-aware borders (the old Cyrillic Uzbek list with \b never fired: «нархи қанча» counted only by its letter қ)
const L = "\\p{L}\\p{N}'";
const words = (list: string) => new RegExp(`(?<![${L}])(?:${list})(?![${L}])`, 'giu');
const UZ_LAT = words([
  "narx\\p{L}*", 'qancha\\p{L}*', 'nechpul\\p{L}*', 'necha\\p{L}*', 'necht\\p{L}*', 'nechi\\p{L}*', 'nechta', 'pul(i|ni|ga|dan|ini|idi|di)?', "yubor\\p{L}*", "jo'nat\\p{L}*",
  'ber(ing|ib|chi|asiz|aman|dim|di|sang|ishing|ishim)?', 'bugun\\p{L}*', 'kecha\\p{L}*', 'ertaga', 'indinga', 'qarz\\p{L}*', 'mijoz\\p{L}*', "ko'rsat\\p{L}*", 'hisobla\\p{L}*',
  'qil\\p{L}*', 'bormi', 'bor', "yo'q", 'kerak\\p{L}*', 'kere', 'uchun', 'bilan', 'blan', 'emas', 'nima\\p{L}*', 'qaysi', 'qayer\\p{L}*', 'qachon', 'qanday', 'qani', 'qalay\\p{L}*',
  'menga', 'manga', 'sizga', 'senga', 'shu\\p{L}*', 'bu(ni|yerda|lar)?', 'ayt\\p{L}*', 'eslat\\p{L}*', 'reja\\p{L}*', 'sotuv\\p{L}*', "to'lov\\p{L}*", 'qoldiq\\p{L}*', 'ombor\\p{L}*',
  'chegirma\\p{L}*', 'karobka\\p{L}*', 'dona', 'hafta\\p{L}*', 'oy(da|ga|lik)?', 'rahmat', 'salom\\p{L}*', 'yaxshi\\p{L}*', "zo'r", 'aka\\p{L}*', 'opa', 'uka\\p{L}*', "xo'p", 'ha', 'mayli',
  'tashla\\p{L}*', 'top\\p{L}*', "ko'r\\p{L}*", 'edi', 'ekan', 'emish', 'ga', 'da', 'dan', 'ni', 'ham', 'va', 'lekin', 'endi', 'hozir', 'keyin', 'oldin', 'chiqar\\p{L}*',
  "bo'l\\p{L}*", "bo'pti", 'ovoz\\p{L}*', 'javob\\p{L}*', 'gaplash\\p{L}*', 'tushun\\p{L}*', 'kel\\p{L}*', 'ket\\p{L}*', 'yoz\\p{L}*', 'ol(ib|ing|dim|di)', "qo'y\\p{L}*", 'nega', 'mana',
].join('|'));
const UZ_CYR = words([
  'нарх\\p{L}*', 'қанча\\p{L}*', 'канча\\p{L}*', 'нечпул', 'неча\\p{L}*', 'нечта', 'пул(и|ни|га|дан|ини|ди)', 'юбор\\p{L}*', 'жўнат\\p{L}*', 'жунат\\p{L}*',
  'бер(иб|инг|ворчи|вор|ди|са|шим|ишим|аман|асиз|динг)', 'бугун\\p{L}*', 'кеча(ги)?', 'эртага', 'қарз\\p{L}*', 'карз\\p{L}*', 'мижоз\\p{L}*', 'кўрсат\\p{L}*', 'курсат\\p{L}*',
  'ҳисобла\\p{L}*', 'хисобла\\p{L}*', 'қил\\p{L}*', 'кил(иб|ди|инг|ворчи|вор|ишим|шим|аман|асиз)', 'керак\\p{L}*', 'кере', 'учун', 'билан', 'блан', 'бн', 'эмас', 'йўқ', 'йук',
  'нима\\p{L}*', 'қайси', 'кайси', 'менга', 'манга', 'айт\\p{L}*', 'эслат\\p{L}*', 'рахмат', 'раҳмат', 'яхши\\p{L}*', 'ака\\p{L}*', 'ука\\p{L}*', 'майли', 'ташла\\p{L}*', 'овоз\\p{L}*',
  'жовоб\\p{L}*', 'жавоб\\p{L}*', 'кейин', 'кейн', 'ва', 'ясаб', 'ясаш\\p{L}*', 'кетди', 'келди', 'бўл\\p{L}*', 'булди', 'бопти', 'хўп', 'хоп', 'тўлов\\p{L}*', 'тулов\\p{L}*', 'қалай\\p{L}*',
  'калай\\p{L}*', 'ҳозир', 'хозир', 'гаплаш\\p{L}*', 'тушун\\p{L}*', 'шу(ни|нга|ндан|лар)?', 'бу(ни|лар)', 'эди', 'экан', 'минутдан', 'минутан', 'соат\\p{L}*', 'нега',
  '\\p{L}+(япти|япман|япсиз|япсан|ворди|вордим|ворин|вор)', // verb forms only: «-иб» alone is also the end of names (Абдулмутталиб, Ҳабиб)
  '\\p{L}{2,}(ириб|уриб|ўриб|ашиб|ишиб|ибди|ипти|ганман|ганмиз|ларни|ларга|ларини)', 'қилиб|килиб|келиб|кетиб|бериб|олиб|қўйиб|куйиб|ёзиб|айтиб|кўриб|куриб|бўлиб|булиб|ташлаб|сақлаб|саклаб', 'кой', 'қўй\\p{L}*', 'куй(иб|инг|ворчи)',
].join('|'));
const RU = words([
  'что', 'чтобы', 'как', 'это', 'эти', 'мне', 'меня', 'мой', 'моя', 'мои', 'ты', 'тебе', 'тебя', 'я', 'не', 'нет', 'да', 'он', 'она', 'они', 'мы', 'вы', 'в', 'во', 'на', 'с', 'со', 'по', 'у',
  'из', 'за', 'от', 'до', 'для', 'про', 'о', 'об', 'сколько', 'скажи', 'где', 'когда', 'откуда', 'почему', 'зачем', 'какой', 'какие', 'какая', 'каких', 'сделай', 'покажи', 'пришли', 'можно',
  'нужно', 'надо', 'есть', 'был', 'была', 'были', 'будет', 'только', 'просто', 'уже', 'ещё', 'еще', 'тоже', 'если', 'или', 'но', 'а', 'и', 'подожди', 'смотри', 'понял', 'поняла',
  'запомни', 'забудь', 'привет', 'спасибо', 'хорошо', 'ладно', 'пока', 'здравствуй\\p{L}*', 'стоит', 'должен', 'должники', 'нужен', 'давай', 'сейчас', 'завтра', 'сегодня', 'вчера', 'напомни', 'отправь',
].join('|'));
const count = (re: RegExp, s: string) => (s.match(re) || []).length;
const BRANDS = /\b(mitanol|liman|golden|booster|eco|filter|mital|jumavoy|oil|atf|dexron|purple|red|green|classic|force|sn|sp|cf|api|acea|ok|excel|pdf)\b/gi;

/** 'uz' | 'ru' | '' (a command, only numbers / names). Latin with no Cyrillic is Uzbek — the owner and the agents
 *  never write English; any Uzbek letter ў қ ғ ҳ or o'/g' makes it Uzbek; Cyrillic is weighed word by word. */
export function langOf(text: string): 'uz' | 'ru' | '' {
  const t = String(text || '').replace(/^\((голосовое[^)]*)\)\s*/, '').replace(/^\[[^\]]*\]\s*/, '').replace(/[ʻ’‘`]/g, "'").trim();
  if (!t || t.startsWith('/')) return '';
  if (/[ўқғҳЎҚҒҲ]/.test(t) || /(?<![\p{L}])[og]'\p{L}|\p{L}[og]'\p{L}/iu.test(t)) return 'uz';
  const cyr = count(/[а-яё]/gi, t);
  if (!cyr) return count(UZ_LAT, t) > 0 || /\p{L}{3,}/u.test(t.replace(BRANDS, '')) ? 'uz' : '';
  const uz = count(UZ_CYR, t) + count(UZ_LAT, t.replace(/[а-яё]+/gi, ' ')), ru = count(RU, t);
  if (!uz && !ru) return '';
  if (!uz) return 'ru';
  return ru >= 3 * uz + 2 ? 'ru' : 'uz';
}
/** The last line of the instructions: in which language to answer THIS message (models forgot the long rule). */
export function langLine(lang: string) {
  if (lang === 'ru') return '\n\nЯЗЫК ЭТОГО ОТВЕТА: он написал по-русски — ответь по-русски (живо, коротко, без канцелярита).';
  if (lang === 'uz') return "\n\nЯЗЫК ЭТОГО ОТВЕТА: o'zbekcha, lotin yozuvida, jonli so'zlashuv tilida (Farg'ona vodiysidagidek), imlo xatosiz («eslatib qo'yaman», «dona», «karobka», «narxi»). Rus tiliga o'tma.";
  return '';
}

// ── voice: «answer with voice» in any spelling (Uzbek Latin / Cyrillic, Russian)
export const VOICE_ASK = /(ответь|скажи|расскажи|пришли|отправь|запиши|озвучь)\S*\s+(мне\s+)?голос|голосом|голосов\S* (ответ|сообщ)|ovozli|ovoz\S*\s+eshit|овоз\S*\s+эшит|ovoz\s*(bilan|blan|bn|qilib|orqali)|ovozda|овозли|овоз\s*(билан|блан|бн|қилиб|килиб|орқали|оркали)|овозда/i;

// ── calc: + − × ÷, brackets, percents; «1 457,52» and «$117.28» read as numbers. No eval.
export function calc(expr: string): number {
  const s = String(expr ?? '').replace(/\$|сум|so'?m|usd/gi, '').replace(/[×хx]/gi, '*').replace(/÷/g, '/').replace(/[−–—]/g, '-')
    .replace(/(\d)[\s  ](?=\d{3}(?!\d))/g, '$1').replace(/(\d),(\d)/g, '$1.$2');
  let i = 0;
  const ws = () => { while (s[i] === ' ') i++; };
  const pct = (v: number) => { ws(); if (s[i] === '%') { i++; return v / 100; } return v; };
  const num = (): number => {
    ws();
    if (s[i] === '(') { i++; const v = add(); ws(); if (s[i] !== ')') throw new Error('нет закрывающей скобки'); i++; return pct(v); }
    if (s[i] === '-') { i++; return -num(); }
    if (s[i] === '+') { i++; return num(); }
    const m = s.slice(i).match(/^\d+(\.\d+)?/); if (!m) throw new Error(`не понял выражение около «${s.slice(i, i + 10) || 'конец'}»`);
    i += m[0].length; return pct(+m[0]);
  };
  const mul = (): number => { let v = num(); for (;;) { ws(); const o = s[i]; if (o !== '*' && o !== '/') return v; i++; const r = num(); if (o === '/' && r === 0) throw new Error('деление на ноль'); v = o === '*' ? v * r : v / r; } };
  const add = (): number => { let v = mul(); for (;;) { ws(); const o = s[i]; if (o !== '+' && o !== '-') return v; i++; v = o === '+' ? v + mul() : v - mul(); } };
  const v = add(); ws();
  if (i < s.length) throw new Error(`лишнее в выражении: «${s.slice(i, i + 10)}»`);
  if (!isFinite(v)) throw new Error('не число');
  return Math.round(v * 100) / 100;
}
export const CALC_TOOL = {
  desc: 'КАЛЬКУЛЯТОР. ЛЮБАЯ арифметика в ответе — сумма заказа, «4 коробки по $117,28», итого, разница, процент, перевод в сумы по курсу — считай ТОЛЬКО этой функцией, никогда в уме. Несколько строк сразу: lines=[{label:"Golden Booster 5W-30 ×4", expr:"4*117.28"}, …] — итог (total) код сложит сам.',
  params: {
    expr: { type: 'string', description: 'одно выражение: 4*117.28 + 4*129.36 · (1200-950)/950*100 · 1500*15%' },
    lines: { type: 'array', description: 'несколько строк расчёта — итог по ним код сложит сам', items: { type: 'object', properties: { label: { type: 'string' }, expr: { type: 'string' } } } },
  },
  run(a: any) {
    try {
      if (Array.isArray(a?.lines) && a.lines.length) {
        const rows = a.lines.map((x: any) => ({ label: String(x.label || x.expr || ''), expr: String(x.expr || ''), value: calc(x.expr) }));
        return { rows, total: Math.round(rows.reduce((s: number, x: any) => s + x.value, 0) * 100) / 100 };
      }
      return { expr: String(a?.expr || ''), value: calc(a?.expr) };
    } catch (e) { return { error: 'Не посчитал: ' + (e as Error).message }; }
  },
};

// ── checks of a ready answer ──
// «done» in words while no function did it: the AI copies the look of earlier answers («⏰ Eslatib qo'yaman … (#25)»)
// 03.12 (real chats 30.11–03.12): «Esalatib qo'yaman» (a typo the AI copied), «har kuni … tayyorlab tashlab turaman», «o'zim eslatma
// qo'yib qo'yaman», «ovozli xabarni boshqatdan eshitdim» (it cannot)
const ACTION_RE = /^\s*⏰|^\s*✍️|yozib bord|saqlab qo'?ydim|kiringizga qo'?sh|chiqimga qo'?sh|hisobga (qo'?shdim|yozdim)|esalatib|tashlab turaman|yuborib turaman|eslatma qo'?yib qo'?yaman|eslatma qo'?yaman|qayta eshitdim|qaytadan eshitdim|boshqatdan (diqqat bilan )?eshitdim|буду (присылать|напоминать|отправлять)|переслушал|eslatib qo'?yaman|eslatib qo'?ydim|eslatma qo'?ydim|eslataman(?!mi)|ko'?chirdim|ko'?chirib qo'?ydim|o'?tkazib qo'?ydim|qo'?shib qo'?ydim|qo'?shdim|yubordim|yuborib qo'?ydim|yuboryapman|tashlab yubor(dim|yapman)|o'?chirdim|o'?chirib tashladim|bekor qildim|yozib qo'?ydim|yozib oldim|belgilab qo'?ydim|belgiladim|yozildi|yozib qo'?yildi|qo'?shildi|kiritildi|kiritib qo'?ydim|joyida yozil|hammasi to'?g'?ri qayd|qayd etildi|записано|внесено|внес(ла)?(?=[\s.,!]|$)|учёл|учел|напомню(?!\?)|напоминание (поставлено|создано)|поставил (напоминание|задачу)|перен[её]с|перенесла|отправил|удалил|отменил|добавил (задачу|в доску|на доску)|записал|o'?rnatdim|o'?rnatib qo'?ydim|to'?g'?(ri|ir)lab qo'?ydim|o'?zgartirib qo'?ydim|yangilab qo'?ydim|переименовал|установил (напоминание|будильник)/i;
const normQ = (s: string) => String(s || '').replace(/[ʻ’‘`]/g, "'");
/** an action is claimed («eslatib qo'yaman», «ko'chirdim», «⏰ … (#25)») but no function that does it was called */
export function actionClaim(text: string, used: string[], writes: Set<string>) {
  if (used.some(u => writes.has(u))) return '';
  if (!ACTION_RE.test(normQ(text))) return '';
  return 'Ты пишешь, что СДЕЛАЛ действие (напоминание, перенос, задачу, отправку, удаление, запись), но в этом ответе ни одна функция его не выполнила — значит, ничего не сделано, и он будет ждать впустую. Сделай это СЕЙЧАС нужной функцией (reminder_add — каждое напоминание отдельным вызовом, «и ещё через 5 минут» — ещё один вызов; перенос дел → reminder_set / task_set; файл → send_saved_file; задача → task_add) и ответь по её результату. Номер (#…) и время бери только из ответа функции. Если ты лишь перечисляешь то, что уже стоит, — вызови reminder_list / task_list и ответь по ним. Если такой функции нет — честно скажи, что этого сделать не можешь.';
}
// 03.12: the REQUEST asked for a reminder / a regular job and the answer made none, whatever its words (02.12: «Эртага эслатвор
// … тогирлаб чикшим кере» → «Xo'p, hammasini o'z vaqtida bajaraman»; «Хар куни соат 13:00 да … текст берасан» → «Kelishdik»
// with nothing scheduled). A question back («Soat nechada?») is fine.
const ASK_REMIND = /(eslat|эслат|напомн|напомина)/i;
const ASK_EVERY = /(har kuni|хар куни|ҳар куни|har hafta|хар хафта|har oy|хар ой|ҳар ой|каждый месяц|ежемесячно|каждый день|каждую|каждое|каждый вечер|каждое утро|ежедневно|har (dushanba|seshanba|chorshanba|payshanba|juma|shanba|yakshanba))/i;
const DO_VERB = /(yubor|tashla|ber(a|i)s|berib tur|eslat|yoz|tayyorla|юбор|ташла|берас|бериб тур|эслат|ёз|тайёрла|присыл|отправля|напомина|пиши|скидыва|давай)/i;
export function requestClaim(qText: string, text: string, used: string[]) {
  const q = normQ(qText);
  if (asksBack(text)) return '';
  const sched = used.some(u => /^(reminder_|routine_)/.test(u));
  if (ASK_EVERY.test(q) && DO_VERB.test(q) && !sched)
    return 'Он просит делать это РЕГУЛЯРНО (каждый день / неделю), а в этом ответе ничего не запланировано — обещание без расписания не исполнится. Создай расписание СЕЙЧАС: routine_add (what: "do" — если каждый раз нужен новый текст или свежие данные, например новый тёплый текст или отчёт; what: "say" — просто напомнить; type daily/weekly, time HH:MM), а если routine_add нет — reminder_add с repeat. Ответь по результату функции.';
  if (ASK_REMIND.test(q) && !sched)
    return 'Он просит НАПОМНИТЬ (или спрашивает про напоминания), а ни одна функция напоминаний не вызвана — ничего не создано. Вызови reminder_add (каждое напоминание отдельным вызовом; «завтра» без времени — 09:00) или reminder_list, если он спрашивает, что стоит, и ответь по результату. Не хватает даты — коротко спроси.';
  return '';
}
// 10.12 (real chat): «O'betga rasxod 50 000 so'm yozib qo'y» → «Hammasi o'z joyida yozildi!» with no wallet_add, and the
// balance in that answer came from old messages (with a $100 row he had already deleted in the wallet). One «check
// yourself» was not enough: the AI repeated the same text. So a request to WRITE money gets the functions FORCED
// (functionCallingConfig ANY) on the second pass — the AI cannot answer in words until a function has run.
const W_AMOUNT = /\d[\d\s.,]*\s*(ming|минг|мин(?=[\s.,]|$)|тысяч|тыс(?=[\s.,]|$)|k\b|mln|млн|million|миллион|so'?m|сум|сўм|сом|\$|dollar|доллар|usd)|\$\s?\d|\d{4,}|\d{1,3}([\s.,]\d{3})+/i;
const W_SAID = /(rasxod|расход|рашот|xarajat|харажат|chiqim|чиқим|чиким|kirim|кирим|приход|prixod|hamyon|xamyon|ҳамён|хамён|кошел[её]к|kassa|касса|yozib qo'?y|ёзиб қўй|ёзиб кой|йозиб кой|ёзиб куй|запиши|внеси)/i;
const STORY = /(gaplash|гаплаш|kirdi[mk]|кирди[мк]|bordim|бордим|keldim|келдим|klient|клиент|mijoz|мижоз|\bekan\b|экан|dedi|деди|deyapti|деяпти|olyapti|оляпти|sotyapti|сотяпти|sotarkan|raqobat|ракобат|рақобат|konkurent|конкурент|litri|литри|aksiya|акция|taklif|таклиф|narx|нарх|zakaz|заказ)/gi;
const visitStory = (q: string) => new Set((q.match(STORY) || []).map(x => x.toLowerCase())).size >= 2;
/** a wallet sum that is not in his message (an old one from the history or an invented one) */
export function strangeSum(qText: string, amount: number) {
  const said = askAmounts(qText);
  if (!said.length || !(amount > 0)) return false;
  const near = (v: number) => Math.abs(v - amount) <= Math.max(1, v * 0.005);
  // his real ways to say a sum: «500 so'm» and «50.000 сум» are thousands; «5 ta 20 000 dan»; «1 million 230 ming»; «jami»
  const times = (normQ(qText).match(/\d+/g) || []).map(Number).filter(k => k > 1 && k <= 100);
  return !said.some(v => near(v) || near(v * 1000) || times.some(k => near(v * k))) && !near(said.reduce((x, y) => x + y, 0))
    && !said.some((v, i) => i > 0 && near(v + said[i - 1]));
}
export const STRANGE_SUM = 'Такой суммы нет в его сообщении — ничего не записано. Записывай только сумму, которую он назвал сейчас. Если он не просил записать деньги, а рассказывает о другом, — кошелёк не трогай и ответь на его сообщение.';
const W_VERB = /(rasxod|расход|рашот|xarajat|харажат|chiqim|чиқим|чиким|kirim|кирим|приход|prixod|потрат|заплат|купил|ушло|ушл[оа]|sarfla|сарфла|to'?ladim|тўладим|толадим|ketdi|кетди|ayirib|айириб|ayir|qo'?sh(?!tepa)|қўш(?!тепа)|almash|алмаш|ayirboshla|обмен|поменял|yozib qo'?y|ёзиб қўй|ёзиб кой|йозиб кой|ёзиб куй|запиши|записать|внеси|hamyon|ҳамён|хамён|кошел[её]к|obed|обед|o'?bet|ужин|uzhin|ujin|tushlik|кечки|kechki|otel|отел|гостиниц|mehmonxona|taksi|такси|benzin|бензин|oldim|olindi|oldik|олдим|олдик|олинди|berdi|берди|berib ketdi|получил|взял|забрал|отдал|дали|передал)/i;
// 12.12 (real chat): «Rasxod obedga 50 000 so'm yozib qo'y» → «Hamma xarajat joyida… Yana biror topshiriq bormi?» — the
// closing «…bormi?» made every check think the bot asked back, so nothing was forced and nothing written
const CLOSING_Q = /(?:^|[.!\n])[^.!?\n]*(yana|boshqa|biror|qanday (topshiriq|vazifa|yordam|ish)|yordam kerak|ещё|еще|что-нибудь|чем (ещё|еще)|могу (ещё|еще|помочь))[^.!?\n]*\?\s*$/i;
/** the answer really asks back (a missing amount, which day…) — not just a polite «anything else?» at the end */
export function asksBack(text: string) {
  let t = String(text || '').trim();
  for (let i = 0; i < 3 && CLOSING_Q.test(t); i++) t = t.replace(CLOSING_Q, '').trim();
  return /\?\s*$/.test(t);
}
// sums named in the request: «50 000 so'm», «500 dollar», «9 million», «1000$», «200 ming». A number counts when it has a
// currency / thousands word next to it or is ≥ 1000; times (14:00), dates (12.12) and oil grades (5W-30) do not
const AMT_RE = /(?<![\d\w:.\/-])(\$\s?)?(\d{1,3}(?:[ \u00a0]\d{3})+|\d+(?:[.,]\d+)?)(?![\d:\/]|[.,]\d)\s*(ming|минг|тысяч\S*|тыс\.?|k(?![a-z])|mln|млн|million|milyon|миллион\S*|милион\S*)?\s*(so'?m|сум|сўм|сом|\$|dollar\S*|доллар\S*|usd|y\.e)?/gi;
export function askAmounts(qText: string): number[] {
  const out: number[] = [];
  for (const m of normQ(qText).matchAll(AMT_RE)) {
    const raw = m[2].replace(/[ \u00a0]/g, '').replace(',', '.'), mul = m[3] || '', cur = m[4] || m[1] || '';
    let v = Number(raw); if (!Number.isFinite(v) || v <= 0) continue;
    if (/^(ming|минг|тысяч|тыс|k)/i.test(mul)) v *= 1e3; else if (mul) v *= 1e6;
    if (!mul && !cur && v < 1000) continue;
    out.push(v);
  }
  return out;
}
/** sums from the request that no wallet_add of this answer wrote (each written sum covers one named sum) */
export function walletMissing(qText: string, written: number[]) {
  if (!walletAsk(qText)) return [];
  const left = [...written];
  return askAmounts(qText).filter(v => { const i = left.findIndex(w => Math.abs(w - v) <= Math.max(1, v * 0.005)); if (i >= 0) { left.splice(i, 1); return false; } return true; });
}
const fmtAmt = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export function missingNote(miss: number[]) {
  return `В его сообщении есть сумм${miss.length > 1 ? 'ы' : 'а'} ${miss.map(fmtAmt).join(', ')}, которую ни один wallet_add этого ответа не записал (записано что-то другое или ничего). Вызови wallet_add для каждой такой суммы — с той валютой, видом (расход / приход: «oldim / olindi / получил от агента» = приход, категория «От агента») и пометкой, что он сказал. Старые записи из истории заново не пиши.`;
}
export function walletAsk(qText: string) {
  const q = normQ(qText);
  // 29.12 (real chat): an agent told about a visit («filtr … 48000 dan olyapti ekan») and the check FORCED a wallet_add — the
  // AI, not allowed to answer in words, invented «Benzin 150 000». A story about a client and a reminder about money are no
  // wallet request, unless he says so himself (rasxod, kirim, hamyon, yozib qo'y …)
  if (!W_SAID.test(q) && (ASK_REMIND.test(q) || visitStory(q))) return false;
  if (/\?\s*$/.test(q.trim()) || /(qancha|сколько|нечта|nechta|канча|қанча|отч[её]т|hisobot|итог|report|ko'?rsat|покажи)/i.test(q)) return false;
  return W_AMOUNT.test(q) && W_VERB.test(q);
}
/** the functions the second pass is FORCED to call (empty = no forcing): money to write, a reminder to make */
export function forceFor(qText: string, text: string, used: string[], wallet: string[], remind: string[], written?: number[]) {
  if (asksBack(text)) return [];
  if (walletAsk(qText) && !used.some(u => /^(wallet_|trip_)/.test(u))) return wallet;
  if (written && walletMissing(qText, written).length && !used.some(u => /^trip_/.test(u))) return wallet;
  if (ASK_REMIND.test(normQ(qText)) && !used.some(u => /^(reminder_|routine_)/.test(u))) return remind;
  return [];
}
export function walletClaim(qText: string, text: string, used: string[], written?: number[]) {
  if (asksBack(text)) return '';
  const miss = written && used.some(u => /^wallet_/.test(u)) ? walletMissing(qText, written) : [];
  if (miss.length) return missingNote(miss);
  if (!walletAsk(qText) || used.some(u => /^(wallet_|trip_)/.test(u))) return '';
  return 'Он просит ЗАПИСАТЬ деньги в кошелёк (расход / приход / обмен), а wallet_add не вызван — запись НЕ появилась, и он её не увидит в 👛 Hamyon. Вызови wallet_add СЕЙЧАС (по одному вызову на каждую сумму; «obed / o\'bet / обед» → Еда; обмен валюты — два вызова: расход в одной валюте и приход в другой) и ответь по результату функции: номер #… и остаток бери только из него. Остатки и суммы из прошлых сообщений НЕ бери — записи он мог удалить или исправить сам в приложении.';
}
// «I can't» about what the bot CAN do: files from the notebook, voice answers
const CANT_FILE = /(fayl|pdf|hujjat|prays\S*|файл|пдф|документ|прайс\S*)[^.\n]{0,60}(yubora olmayman|jo'?nata olmayman|tashlay olmayman|yuborolmayman|imkoni(yatim)? yo'?q|не могу (отправ|присл|скин)|не умею (отправ|присл))|(yubora olmayman|jo'?nata olmayman|не могу (отправить|прислать)|не умею (отправлять|присылать))[^.\n]{0,60}(fayl|pdf|hujjat|prays|файл|пдф|документ|прайс)/i;
const CANT_VOICE = /(ovoz\S*|овоз\S*|голос\S*)[^.\n]{0,60}(imkoni(yatim)? (hozircha )?yo'?q|bera olmayman|yubora olmayman|не могу|не умею)|faqat matn|только текстом/i;
export function cantClaim(text: string, used: string[], canSendFiles = true) {
  const t = normQ(text);
  if (canSendFiles && CANT_FILE.test(t) && !used.includes('send_saved_file'))
    return 'Ты говоришь, что не можешь прислать файл, — это неправда: сохранённые в блокноте файлы и прайс-листы ты присылаешь функцией send_saved_file (query — название файла или о чём он). Вызови её и ответь коротко.';
  if (CANT_VOICE.test(t))
    return 'Ты говоришь, что не можешь отвечать голосом, — это неправда: бот сам озвучивает ответ (на голосовое — голосом, и когда просят «ovoz bilan / голосом»). Просто ответь на вопрос коротко и не пиши, что голосом нельзя.';
  return '';
}
// money in the answer that neither the question nor any function result has: the AI counted by itself
const MONEY_TOK = /\$\s?\d[\d\s  .,]*\d|\$\s?\d|\d[\d\s  .,]*\d\s?(\$|сум|so'?m\b|usd|долл)|\d\s?(\$|сум|so'?m\b)/gi;
const digits = (s: string) => s.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '');
const numsIn = (s: string) => new Set((String(s).match(/\d[\d\s  .,]*\d|\d/g) || []).flatMap(x => {
  const d = digits(x), out = [d];
  if (/[.,]\d$/.test(x)) out.push(d + '0'); // 7.3 in the data, $7,30 in the answer
  if (/[.,]00$/.test(x)) out.push(d.slice(0, -2)); // 117.00 ↔ $117
  const f = x.match(/^([\d\s  ]+)[.,](\d{1,2})$/); // 12444.6 in the data, «$12 445» (rounded) in the answer
  if (f) { const v = +(digits(f[1]) + '.' + f[2]); out.push(String(Math.floor(v)), String(Math.round(v))); }
  return out;
}));
export function mathClaim(text: string, qText: string, results: string, used: string[]) {
  if (!used.length || used.includes('calc') || used.includes('promo_calc')) return '';
  const have = new Set([...numsIn(qText), ...numsIn(results)]);
  const bad = (normQ(text).match(MONEY_TOK) || []).map(x => x.replace(/\s?(\$|сум|so'?m|usd|долл)$/i, '').trim()).filter(x => {
    const d = digits(x); if (d.length < 2) return false;
    return !have.has(d) && !have.has(d + '00') && !(d.endsWith('00') && have.has(d.slice(0, -2)));
  });
  if (!bad.length) return '';
  return `В ответе суммы, которых нет ни в одном результате функций (${bad.slice(0, 3).join(', ')}) — похоже, ты посчитал сам, а в уме легко ошибиться. Посчитай функцией calc (несколько строк — lines, итог код сложит сам) и ответь её числами.`;
}

// ── 29.12: «done» only when it is done ──
// The check sends a false «qo'ydim» back once; the AI sometimes repeats it (25.12: «hamma mijozga Andijon shahar deb qo'shdim» —
// nothing changed). If he asked to DO something, no function did anything and the answer still says «done» → the code says the truth
const IMPER = /(yoz(ib|gin|vor)|qo'?sh(?!tepa)(ib|gin|vor)|o'?chir|eslat|yubor|o'?zgart|to'?g'?(ir|ri)la|ko'?chir|saqla|eslab qol|bekor|jo'?nat|ёзиб|йозиб|кошиб|қўшиб|ўчир|очир|эслат|эслаб|юбор|ювор|озгарт|ўзгарт|тогирла|тўғирла|тўғрила|кўчир|сакла|сақла|бекор|запиши|добавь|удали|исправь|перенеси|напомни|отправь|отмен|поставь|запомни|измени)/i;
const CREATIVE = /(matn|tekst|текст|she'?r|xat\b|хат\b|письм|gapir|гапир|salom ayt|xabar yoz|сообщение напиши|напиши сообщение)/i;
export function stillFake(qText: string, text: string, doneOk: string[], writes: Set<string>) {
  const q = normQ(qText);
  if (doneOk.length || text.length > 350 || /\?\s*$/.test(q.trim()) || !IMPER.test(q) || CREATIVE.test(q) || asksBack(text)) return false;
  return !!actionClaim(text, [], writes);
}
export const honestNo = (qText: string) => langOf(qText) === 'ru'
  ? 'Честно: я этого не сделал — в базе ничего не изменилось. Скажите ещё раз одной фразой, что сделать и для кого (или когда).'
  : "Ochig'i, buni qila olmadim — bazada hech narsa o'zgarmadi. Bitta jumlada qayta aytib bering: nima qilay va kim uchun (yoki qachon)?";
/** «каждый месяц 30-го напоминай …» is a schedule, not a fact to remember (19.11: saved as a rule, never reminded) */
export const wantsSchedule = (qText: string) => { const q = normQ(qText); return ASK_EVERY.test(q) && ASK_REMIND.test(q) && !/\?\s*$/.test(q.trim()); };
// the evening look back: what was asked or promised today and no function did. turns — oldest first
export function missedToday(turns: { q: string; a: string; tools: string }[], writes: Set<string>): string[] {
  const out: string[] = [], list = (t: string) => String(t || '').split(',').filter(Boolean);
  turns.forEach((t, i) => {
    const used = list(t.tools);
    if (used.some(u => writes.has(u) || /^(wallet_|trip_|client_info_|report)/.test(u))) return;
    if (!requestClaim(t.q, t.a, used) && !stillFake(t.q, t.a, used, writes)) return;
    // he said it again and it was done in one of the next answers
    const kin = ASK_REMIND.test(normQ(t.q)) ? /remind|routine|task/ : walletAsk(t.q) ? /^wallet_/ : /^(?!wallet_)/;
    if (turns.slice(i + 1, i + 4).some(x => list(x.tools).some(u => writes.has(u) && kin.test(u)))) return;
    const s = String(t.q).replace(/\s+/g, ' ').trim().slice(0, 140); if (s && !out.includes(s)) out.push(s);
  });
  return out.slice(0, 5);
}

// ── 30.12: short answers. «Ха» to «Andijondagi yangi mijozlar ro'yxatini Excelda yuboraymi?» got the whole base (47 clients), and
// «Ха» to «marshrutni yangilab qo'yaymi?» got a promise. The code says what the short word belongs to
const YES = /^(jumavoy[, ]+)?(ha+|xa+|ха+|ҳа+|да+|ага|угу|ok|okey|ок|окей|давай(те)?|конечно|разрешаю|я разрешаю|можно|xo'?p|хоп|хўп|хуп|mayli|майли|bo'?ladi|бўлади|булади|болади|albatta|албатта|qil(aver|avering)?|қил(авер)?|yubor(aver)?|юбор(авер)?|ber(aver)?|бер(авер)?|tashla|ташла|kerak|керак)([ ,]+(ha|ха|да|aka|ака|mayli|майли|bo'?ladi|булади|бўлади|yubor|юбор|qil|қил|кил|давай|albatta|jumavoy|джумавой|rahmat|рахмат))*\s*[.!👍✅]*$/iu;
export const isYes = (q: string) => YES.test(normQ(q).trim());
/** the last question of the bot's answer — the offer he says «yes» to */
export function offerOf(bot: string) {
  const t = String(bot || '').replace(/\s+/g, ' ').trim(), m = t.match(/[^.!?…\n]*\?(?=[^?]*$)/);
  return m && t.length - (m.index! + m[0].length) < 200 ? m[0].trim() : '';
}
/** the bot offered to DO something («yuboraymi», «qo'shib qo'yaymi», «отправить?») */
export const offersAction = (o: string) => /(aymi|aylikmi|ayinmi|amizmi|айми|айликми)\s*[,\p{L}\s']*\?|(отправить|прислать|сделать|добавить|записать|показать|поставить|создать|подготовить|напомнить|собрать|посчитать|удалить|перенести)[^?]*\?/iu.test(o);
const NTH: [RegExp, number][] = [[/^(1|birinchi\S*|биринчи\S*|перв\S*)$/i, 1], [/^(2|ikkinchi\S*|иккинчи\S*|втор\S*)$/i, 2], [/^(3|uchinchi\S*|учинчи\S*|трет\S*)$/i, 3], [/^(4|to'?rtinchi\S*|тўртинчи\S*|туртинчи\S*|четв\S*|четыр\S*)$/i, 4]];
/** «2», «ikkinchisi» → the second line of the list in the bot's question */
export function pickOf(q: string, bot: string) {
  const w = normQ(q).trim().replace(/[.!)]+$/, ''), k = NTH.find(([re]) => re.test(w))?.[1]; if (!k || !/\?/.test(bot)) return '';
  const l = String(bot).split('\n').map(x => (x.match(/^\s*(?:(\d{1,2})[).]|•)\s+(.+)$/) || [])[2]).filter(Boolean);
  return l.length >= 2 ? l[k - 1] || '' : '';
}
export function shortNote(q: string, bot: string) {
  const pick = pickOf(q, bot); if (pick) return { note: `ЗАМЕТКА БОТА (пишет бот, не пользователь): это выбор из списка в твоём прошлом сообщении — «${pick.slice(0, 200)}». Продолжай то, о чём шла речь, именно с этим вариантом.`, offer: pick, act: false };
  if (!isYes(q)) return null;
  const offer = offerOf(bot); if (!offer) return null;
  return { note: `ЗАМЕТКА БОТА (пишет бот, не пользователь): это согласие на твой вопрос «${offer.slice(0, 300)}». Сделай РОВНО это и сейчас, функциями: те же люди, город, товар и период, что были в твоём сообщении и в разговоре перед ним (город и слово — в query, день — в from). Не больше и не меньше: предложил список по одному городу — пришли его, а не всю базу. Не обещай и не переспрашивай.`, offer, act: offersAction(offer) };
}

