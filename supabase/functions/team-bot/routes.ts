// deno-lint-ignore-file no-explicit-any
// THE weekly routes of the agents (owner, 09.12.2026: «the newest route, the only one»). When an agent has a route here, it is
// THE route: the morning plan, «my route», the owner's JUMAVOY — nothing is taken from LINKO or the MitalCRM weekly route.
// Copied from the owner's tables «Маршрут на неделю» (photos of 09.12.2026): the order, the road and visit minutes, the arrival
// time; «Обед и намаз» — 60 minutes at the time given there. 21.12: Qahramonjon and Abdulmutallib too (tables of 17.12). Key = the agent's profile id (profiles.id).
// Pure — used by team-bot (index.ts) and the owner's bot (ai-bot).

// [client, road min, visit min (null — not set), arrival HH:MM, new?]
type Stop = [string, number, number | null, string, boolean?];
type Day = { stops: Stop[]; lunch?: string; end: string }; // no lunch — the day is over before it
export type Route = { agent: string; names: string[]; since: string; start: string; days: Record<number, Day> };

const TUE_FRI_ADHAM: Stop[] = [
  ['Chust Akmal', 90, 30, '10:15'], ['Chust Bobur', 15, 30, '11:00'], ['Chust Olimboy', 15, 30, '11:45'], ["Chust Lider Moy Do'kon", 15, 45, '12:30'],
  ['Chust Doniyor Mustafo Avtotex', 15, 30, '13:30'], ['Pop Sarvarbek', 15, 30, '14:15'], ['Pop Hamidullo', 15, 30, '15:00'], ['Pop Xurshitjon', 15, 30, '15:45'],
  ['Pop Saydulohon Yangi Bozor Yoli', 15, 30, '16:30'], ['Pop Baxromjon Chodak', 15, 45, '17:15'], ['Namangan Xabibulloh Motorist Shartnoma', 15, 60, '18:15'],
];

export const ROUTES: Record<string, Route> = {
  // Xamroxo'ja Abduvaliyev
  '0c2d07f2-3c7c-48b1-993c-9e0fe4a28418': {
    agent: "Xamroxo'ja", names: ['хамрохуж', 'хамрохужа', 'хамрохожа', "xamroxo'ja", 'xamroxoja', 'hamroxoja', 'hamroxuja', 'xamroxuja', 'hamrohoja'], since: '2026-12-09', start: '08:45',
    days: {
      1: { end: '16:45', lunch: '15:45', stops: [
        ['Chortoq Abdulboqi Gulshan', 30, 40, '09:15'], ['Chortoq Rustam Moychi', 15, 40, '10:10'], ['Chortoq Yodgor Motorist', 15, 20, '11:05'],
        ['Chortoq Begzod Ses', 15, 20, '11:40'], ['Chortoq Umidjon', 15, 30, '12:15'], ['Chortoq Abdurahmon', 15, 20, '13:00'], ['Chortoq Shokirjon Sentr', 15, 40, '13:35'],
        ["Chortoq Johongir Qoraskan Motorist", 15, 30, '14:30'], ['Chortoq Muxammad Qoraskan', 15, 30, '15:15']] },
      2: { end: '19:30', lunch: '18:30', stops: [
        ['Kosonsoy Abdulaziz', 90, 30, '10:15'], ['Kosonsoy Abdulahad', 15, 30, '11:00'], ['Kosonsoy Abdurasul', 15, 20, '11:45'], ['Kosonsoy Abdulatif', 15, 30, '12:20'],
        ['Kosonsoy Karimjon', 15, 40, '13:05'], ['Kosonsoy Mumunjon', 15, 60, '14:00'], ['Kosonsoy Kotibjon', 15, 60, '15:15'], ['Kosonsoy Hamidulo Tergachi', 15, 30, '16:30'],
        ['Kosonsoy Srojidin', 15, 30, '17:15'], ['Kosonsoy Alisher Motors', 15, 30, '18:00']] },
      3: { end: '17:10', lunch: '16:10', stops: [
        ['Chortoq Zoyidjon Yoli', 30, 30, '09:15'], ['Abdulahad Chorsu Yoli', 15, 30, '10:00'], ["Yangiqo'rg'on Bilolhon", 15, 40, '10:45'], ["Yangiqo'rg'on Mirzaolim", 15, 30, '11:40'],
        ["Yangiqo'rg'on Mirjalol", 15, 30, '12:25'], ["Yangiqo'rg'on Abror", 15, 30, '13:10'], ["Yangiqo'rg'on Saidahmat Kalishoh", 15, 60, '13:55'], ['Abdulahim Venol House', 15, 60, '15:10']] },
      4: { end: '17:25', lunch: '16:25', stops: [
        ['Uychi Sardor Xizribod', 30, 60, '09:15'], ['Uychi Dilmurod Gayrat', 15, 45, '10:30'], ['Uychi Umidjon Boyogon', 15, 30, '11:30'], ['Uychi Fozilxon Saku', 15, 30, '12:15'],
        ['Uychi Foziljon', 15, 40, '13:00'], ['Uychi Abdurahmon', 15, 45, '13:55'], ['Namangan Axmadjon Motorist', 15, 45, '14:55'], ['Uychi Xamidulo Yoli Hadavoy', 15, 30, '15:55']] },
      5: { end: '16:55', lunch: '15:55', stops: [
        ["Uchqo'rg'on Baxtiyor", 60, 40, '09:45'], ['Uychi Muhiddin Qogay', 15, 60, '10:40'], ["Uchqo'rg'on Alisher Qogay", 15, 40, '11:55'], ['Norin Madamin', 15, 40, '12:50'],
        ['Norin Muzafar', 15, 40, '13:45'], ['Uychi Nodirbek', 15, 30, '14:40'], ["Uchqo'rg'on Abduvohid Qogay", 15, 30, '15:25']] },
      6: { end: '13:35', lunch: '12:35', stops: [
        ['Namangan Ulugbek Onhayot', 20, 40, '09:05'], ['Namangan Horinhon Onhayot', 15, 30, '10:00'], ['Uychi Husanboy Mashat', 15, 40, '10:45'], ['Chortoq Ulugbek Qoraskan', 15, 40, '11:40'],
        ['Muhammad Qoraskan', 15, null, '12:35', true]] },
    },
  },
  // Adxamjon Umarov
  '28d1a694-700b-476e-a673-847678b88f78': {
    agent: 'Adhamjon', names: ['адхамжон', 'атхамджон', 'адхамджон', 'adhamjon', 'adxamjon', 'axadjon', 'adhamjon007'], since: '2026-12-09', start: '08:45',
    days: {
      1: { end: '19:40', lunch: '18:40', stops: [
        ['Namangan Adxamjon Gigant Service', 30, 20, '09:15'], ['Namangan Farxotjon Cavsar', 15, 40, '09:50'], ['Namangan Baxtiyor Oxunbabayev', 15, 40, '10:45'],
        ['Namangan Bahromjon Turbo', 15, 30, '11:40'], ['Kosonsoy Bobur Irvadon', 15, 45, '12:25'], ['Namangan Sardor Girvon', 15, 45, '13:25'], ['Namangan Muhamadsodiq Girvon', 15, 45, '14:25'],
        ['Namangan Alisher Girvon', 15, 30, '15:25'], ['Namangan Islom Yangi Bozor', 15, 30, '16:10'], ['Namangan Abdulaziz Mustang', 15, 30, '16:55'],
        ['Namangan Xabibulloh Motorist Shartnoma', 15, 60, '17:40']] },
      2: { end: '20:15', lunch: '19:15', stops: TUE_FRI_ADHAM },
      3: { end: '14:30', lunch: '13:30', stops: [
        ['Namangan Mubashir', 30, 45, '09:15'], ['Namangan Orifjon Fura Pitak', 15, 30, '10:15'], ['Namangan Adxamboy Akmalxon Fura Pitak', 15, 30, '11:00'],
        ['Namangan Azamjon Sumalak', 15, 30, '11:45'], ['Namangan Xabibulloh Motorist Shartnoma', 15, 60, '12:30']] },
      4: { end: '18:15', lunch: '17:15', stops: [
        ['Uychi Boburjon Buramatut', 60, 30, '09:45'], ['Uychi Akmal Buramatut', 15, 30, '10:30'], ['Mingbuloq Umidjon Velzo Sentr Jomashuy', 15, 30, '11:15'],
        ['Mingbuloq Islomjon Jomashuy', 15, 30, '12:00', true], ['Uychi Abdugafor Naymancha', 15, 60, '12:45'], ["To'raqo'rg'on Azizbek Oqtosh", 15, 30, '14:00'],
        ["To'raqo'rg'on Doston Gulnoz", 15, 30, '14:45'], ["To'raqo'rg'on Nozimjon", 15, 30, '15:30'], ['Namangan Xabibulloh Motorist Shartnoma', 15, 60, '16:15']] },
      5: { end: '20:15', lunch: '19:15', stops: TUE_FRI_ADHAM },
      6: { end: '19:45', lunch: '18:45', stops: [
        ['Namangan Abdulo Lola Qorasu', 30, 45, '09:15'], ['Namangan Asrorbek Eshobod Zapravka', 15, 60, '10:15'], ['Namangan Abdusamad Johon Bozori', 15, 60, '11:30'],
        ['Namangan Azamxon Lola Bozor', 15, 30, '12:45'], ['Namangan Abduvohid Lola Bozor', 15, 45, '13:30'], ['Namangan Uma Oil', 15, 60, '14:30', true],
        ['Namangan Sodiqjon Nematjon Qishloq', 15, 30, '15:45'], ['Namangan Ismoilxon Rovuston', 15, 60, '16:30'], ['Namangan Xabibulloh Motorist Shartnoma', 15, 60, '17:45']] },
    },
  },
  // Qahramonjon Abduxakimov (the owner's table of 17.12.2026)
  '9dde888a-777e-41b8-af12-e7a48b02b233': {
    agent: 'Qahramonjon', names: ['кахрамон', 'каҳрамон', 'қаҳрамон', 'qahramon', 'qaxramon', 'kahramon', 'kaxramon'], since: '2026-12-17', start: '08:45',
    days: {
      1: { end: '17:05', lunch: '12:30', stops: [
        ["Marg'ilon Abdurashid Okmasjid Tex", 10, 15, '08:55'], ["Marg'ilon Boburjon Yangi Bog", 10, 15, '09:20'], ["Marg'ilon Anvarjon", 5, 15, '09:40'],
        ["Marg'ilon Jasurbek", 10, 45, '10:05'], ["Marg'ilon Hikmatillo", 15, 45, '11:05'], ["Marg'ilon Muhammadyunus Akvapark", 5, 15, '11:55'],
        ["Marg'ilon Lutfullo", 15, 15, '13:30'], ["Marg'ilon Dilshodbek", 10, 45, '13:55'], ["Marg'ilon Abdusamad", 15, 15, '14:55'],
        ["Marg'ilon Qudratillo", 20, 45, '15:30'], ["Marg'ilon Izzatillo Baxrin", 5, 45, '16:20']] },
      2: { end: '17:25', lunch: '12:30', stops: [
        ["Oltiariq Otabek Poloson", 60, 15, '09:45'], ["Oltiariq Nurmuhammad", 15, 30, '10:15'], ["Oltiariq Sohibjon Motorist", 20, 30, '11:05'],
        ["Oltiariq Arabboy", 20, 45, '13:30'], ["Oltiariq Bahodir Motorist", 15, 15, '14:30'], ["Oltiariq Hayotbek", 20, 30, '15:05'],
        ["Oltiariq Aliakbar", 10, 15, '15:45'], ["Oltiariq Abbosali", 20, 30, '16:20'], ["Oltiariq Asilbek", 20, 15, '17:10']] },
      3: { end: '12:15', stops: [
        ["Qo'shtepa Abdurashid Qumtepa Oil", 25, 25, '09:10'], ["Qo'shtepa Mahmudjon", 15, 30, '09:50'], ["Qo'shtepa Abdumalik", 5, 15, '10:25'],
        ["Qo'shtepa Doniyorbek", 15, 15, '10:55'], ["Qo'shtepa Mansurjon", 20, 45, '11:30']] },
      4: { end: '14:15', lunch: '12:30', stops: [
        ["Rishton Hofizbek", 60, 30, '09:45'], ["Rishton Sherzodjon", 10, 45, '10:25'], ["Rishton Lazizbek", 20, 30, '11:30'],
        ["Rishton Sanjarbek", 25, 45, '13:30']] },
      5: { end: '17:05', lunch: '12:30', stops: [
        ["Toshloq Azizbek", 15, 45, '09:00'], ["Toshloq Muhammadyusuf", 10, 45, '09:55'], ["Toshloq Boburjon", 15, 45, '10:55'],
        ["Toshloq Gulomjon", 20, 30, '12:00'], ["Toshloq Paxlavon", 15, 30, '13:45'], ["Toshloq Toxirjon", 20, 45, '14:35'],
        ["Toshloq Izzatillo", 5, 30, '15:25'], ["Toshloq Shukurillo GlobalLionInvest", 5, 30, '16:00'], ["Toshloq Abdulhamid Beshalsh Garaj", 5, 30, '16:35']] },
      6: { end: '14:20', lunch: '12:30', stops: [
        ["Yozyovon Valisher", 45, 30, '09:30'], ["Yozyovon Muhammadsolih", 10, 45, '10:10'], ["Yozyovon Nuriddin", 10, 30, '11:05'],
        ["Yozyovon Rustamjon", 15, 30, '11:50'], ["Marg'ilon Abdusamatjon", 45, 15, '14:05']] },
    },
  },
  // Abdulmutallib Sobirov (the owner's table of 17.12.2026)
  '1ce1ef65-59c6-4b50-9f09-e309a6387f19': {
    agent: 'Abdulmutallib', names: ['абдулмуттолиб', 'абдулмутталиб', 'абдулмуталиб', 'абдулмуталлиб', 'abdulmutallib', 'abdulmutalib', 'abdulmuttalib', 'abdulmuttolib', 'abdulmottolib'], since: '2026-12-17', start: '08:45',
    days: {
      1: { end: '14:05', lunch: '12:30', stops: [
        ["Vodil Navroz", 40, 30, '09:25'], ["Vodil Jahongir", 10, 45, '10:05'], ["Vodil Ilhomjon Arka", 15, 30, '11:05'],
        ["Avval Azamat", 60, 30, '13:35']] },
      2: { end: '18:00', lunch: '12:30', stops: [
        ["Farg'ona Iqboljon Zakanal", 20, 40, '09:05'], ["Farg'ona Fazliddin Zakanal", 10, 30, '09:55'], ["Farg'ona Abrorjon Zakanal", 10, 20, '10:35'],
        ["Farg'ona Muhammadjon Zakanal", 5, 40, '11:00'], ["Quvasoy Muhammadshukur", 40, 40, '13:30'], ["Quvasoy Abdumajid Valik", 30, 20, '14:40'],
        ["Quvasoy Farhod Qo'chqorchi", 30, 30, '15:30'], ["Farg'ona Ahadjon Oil Sentr", 20, 30, '16:20'], ["Farg'ona Lochinbek", 5, 30, '16:55'],
        ["Farg'ona Abdulahad", 5, 30, '17:30']] },
      3: { end: '16:10', lunch: '12:30', stops: [
        ["Farg'ona Xusniddin", 30, 40, '09:15'], ["Farg'ona Nasibilloh", 5, 20, '10:00'], ["Farg'ona Nematillo Komsomolskiy", 5, 20, '10:25'],
        ["Farg'ona Xojiakbar Urjuza Choraxa", 5, 20, '10:50'], ["Farg'ona Muhammadjon", 5, 30, '11:15'], ["Farg'ona Xayotbek", 5, 60, '13:30'],
        ["Farg'ona Salohiddin Kirgili Tex", 10, 20, '14:40'], ["Farg'ona Yusuf Kirgili Tex", 5, 20, '15:05'], ["Farg'ona Dilshodjon Dizel", 15, 30, '15:40']] },
      4: { end: '15:45', lunch: '12:30', stops: [
        ["Farg'ona Elyorjon", 30, 30, '09:15'], ["Farg'ona Saidjon Howo Sentr", 15, 30, '10:00'], ["Farg'ona Ziyodillo Motorist", 5, 30, '10:35'],
        ["Farg'ona Abubakr Korobka", 5, 30, '11:10'], ["Farg'ona Abdulaziz Gorgaz", 15, 30, '11:55'], ["Farg'ona Fozilxon", 15, 90, '13:40'],
        ["Farg'ona Iqbol", 15, 20, '15:25']] },
      5: { end: '15:45', lunch: '12:30', stops: [
        ["Farg'ona Nodirbek Beshbola", 30, 30, '09:15'], ["Quva Alisher", 60, 60, '10:45'], ["Quva Muhammadsodiq", 5, 60, '13:30'],
        ["Quva Xusanboy", 15, 60, '14:45']] },
      6: { end: '14:00', lunch: '12:30', stops: [
        ["Chimyon Nurmuhammad", 60, 90, '09:45'], ["Farg'ona Muhammadyusuf Aeroport", 60, 30, '13:30']] },
    },
  },
};

const WD_UZ = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];
const WD_RU = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
export const weekdayOf = (date: string) => new Date(date + 'T12:00:00Z').getUTCDay();
const key = (s: any) => String(s || '').toLowerCase().replace(/[ʻʼ'’`‘]/g, '').replace(/[^a-z0-9а-яёўқғҳ]+/gi, ' ').trim();

export const routeOfUser = (userId: string | null | undefined): Route | null => (userId && ROUTES[userId]) || null;
// the owner names an agent: «Adhamjon», «Атхамджон», «Хамрохужа»…
export function routeByName(name: string): { id: string; r: Route } | null {
  const k = key(name).replace(/\s+/g, '');
  if (!k) return null;
  for (const [id, r] of Object.entries(ROUTES)) if (r.names.some(x => { const y = key(x).replace(/\s+/g, ''); return k.includes(y) || y.includes(k); })) return { id, r };
  return null;
}
export function dayOf(r: Route, date: string) { return r.days[weekdayOf(date)] || null; }

// the route client → the CRM client (its debt, phone): the same name, else the most shared distinctive words
export const CITIES = ['namangan', 'chortoq', 'kosonsoy', 'uychi', 'chust', 'pop', 'norin', 'uchqorgon', 'yangiqorgon', 'toraqorgon', 'mingbuloq',
  'margilon', 'fargona', 'oltiariq', 'qoshtepa', 'rishton', 'toshloq', 'yozyovon', 'vodil', 'avval', 'quvasoy', 'quva', 'chimyon'];
const CITY = new Set([...CITIES, 'yoli', 'bozor', 'bozori']);
export function crmName(name: string, clients: string[]): string | null {
  const kn = key(name); if (!kn) return null;
  const exact = clients.find(c => key(c) === kn); if (exact) return exact;
  const words = kn.split(' ').filter(w => w.length >= 3 && !CITY.has(w));
  if (!words.length) return null;
  let best: string | null = null, score = 0, tie = false;
  for (const c of clients) {
    const cw = new Set(key(c).split(' '));
    const s = words.filter(w => cw.has(w)).length;
    if (s > score) { best = c; score = s; tie = false; } else if (s === score && s > 0) tie = true;
  }
  return best && !tie && (score >= 2 || (score === 1 && words.length === 1)) ? best : null;
}

// the cabinet's weekly route replaced by THE route (cab.route[1..6] = { zone, clients }) — the CRM's names where they match
export function applyRoute(cab: any, userId: string) {
  const r = routeOfUser(userId); if (!r || !cab) return cab;
  const names: string[] = Array.isArray(cab.clients) ? cab.clients.map((c: any) => c?.name).filter(Boolean) : [];
  const route: Record<string, any> = {};
  for (const [d, day] of Object.entries(r.days)) route[d] = { zone: '', clients: day.stops.map(s => crmName(s[0], names) || s[0]), fixed: true };
  return { ...cab, route, route_fixed: true, route_id: userId };
}
// today's clients in order (CRM names where they match) — replaces LINKO's «planned»
export function plannedOf(cab: any, userId: string, date: string): string[] | null {
  const r = routeOfUser(userId); if (!r) return null;
  const d = dayOf(r, date); if (!d) return [];
  const names: string[] = Array.isArray(cab?.clients) ? cab.clients.map((c: any) => c?.name).filter(Boolean) : [];
  return d.stops.map(s => crmName(s[0], names) || s[0]);
}

// the timetable of one day, for the agent (Uzbek) — the pinned morning message
export function routeText(r: Route, date: string, debts?: Map<string, number>) {
  const wd = weekdayOf(date), d = r.days[wd];
  const dm = `${date.slice(8, 10)}.${date.slice(5, 7)}`;
  if (!d) return `🗺 ${dm}, ${WD_UZ[wd]} — dam olish kuni, marshrut yo'q.`;
  const lines = d.stops.map((s, i) => {
    const debt = debts?.get(s[0]);
    return `${i + 1}. ${s[3]} — ${s[0]}${s[4] ? ' 🆕' : ''}${s[2] ? ` · ${s[2]} daq` : ''}${debt && debt > 0.5 ? ` · qarz $${Math.round(debt).toLocaleString('ru-RU').replace(/\s/g, ' ')}` : ''}`;
  });
  // lunch stands where it is in the day: before the first client he reaches after it
  if (d.lunch) { const i = d.stops.findIndex(s => s[3] > d.lunch!); lines.splice(i < 0 ? lines.length : i, 0, `🍽 ${d.lunch} — tushlik va namoz (60 daq)`); }
  return [`🗺 Bugungi marshrut — ${WD_UZ[wd]}, ${dm}`, `Chiqish ${r.start} · ${d.stops.length} ta mijoz · ${r.start}–${d.end}`, '', ...lines,
    '', "Vaqt — mijozga yetib borish vaqti. Ketma-ketlikni o'zgartirmang."].join('\n');
}
// the same as data (the AI tools of both bots)
export function routeData(r: Route, date: string) {
  const wd = weekdayOf(date), d = r.days[wd];
  if (!d) return { agent: r.agent, day: WD_RU[wd], date, note: 'воскресенье — выходной, маршрута нет' };
  return { agent: r.agent, day: WD_RU[wd], weekday_uz: WD_UZ[wd], date, start: r.start, end: d.end, clients_count: d.stops.length, source: `маршрут владельца от ${r.since} (единственный действующий)`,
    stops: d.stops.map((s, i) => ({ n: i + 1, client: s[0], arrive: s[3], road_min: s[1], visit_min: s[2], new: s[4] || undefined })), lunch_namaz: d.lunch ? { at: d.lunch, min: 60 } : undefined };
}
