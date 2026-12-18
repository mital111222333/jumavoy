// deno-lint-ignore-file no-explicit-any
// The 9:00 report as ONE file that opens on a phone without internet. No script at all: the iPhone's Telegram preview does not run
// scripts, so the agent tabs are radio buttons + CSS and the details open with <details>.
import { r2, type AgentDay, type Doc } from './agentday.ts';

const esc = (s: any) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (v: number, d = 2) => { const [a, b] = Math.abs(v).toFixed(d).split('.'); return (v < 0 ? '−' : '') + a.replace(/\B(?=(\d{3})+$)/g, '\u00a0') + (b ? ',' + b : ''); };
export const usd = (v: number) => (v < 0 ? '−$' : '$') + num(Math.abs(r2(v)));
const cash = (v: number, cur: string) => cur === 'USD' ? usd(v) : cur === 'UZS' ? num(v, 0) + '\u00a0сум' : `${num(v)}\u00a0${esc(cur)}`;
export const mins = (m: number) => m >= 60 ? `${Math.floor(m / 60)}\u00a0ч${m % 60 ? `\u00a0${m % 60}\u00a0мин` : ''}` : `${m}\u00a0мин`;
export const pl = (k: number, one: string, few: string, many: string) => { const a = k % 10, b = k % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };
const WD = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'], MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export const dayRu = (d: string) => { const x = new Date(d + 'T12:00:00Z'); return `${x.getUTCDate()} ${MON[x.getUTCMonth()]}, ${WD[x.getUTCDay()]}`; };
const dm = (d: any) => /^\d{4}-\d\d-\d\d/.test(String(d)) ? `${String(d).slice(8, 10)}.${String(d).slice(5, 7)}` : esc(d);
const KIND: Record<string, string> = { order: 'Заказ', pay: 'Оплата', ret: 'Возврат' };
const pos = (t: string) => { const [h, m] = t.split(':').map(Number); return Math.min(100, Math.max(0, ((h * 60 + m) - 420) / (22 * 60 - 420) * 100)); }; // 07:00–22:00

const CSS = `
:root{color-scheme:light dark;--bg:#f3f5f4;--card:#fff;--ink:#15211d;--mute:#5b6a64;--line:#dbe2df;--route:#0b6b4f;--route-bg:#dff1ea;--off:#8a4b00;--off-bg:#fbe9cf;--bad:#a3231b;--bad-bg:#fbe3e0;--base:#6d7a75;--idle:#c9d1ce;--home:#e6ebe9}
@media(prefers-color-scheme:dark){:root{--bg:#101614;--card:#19211e;--ink:#e8efec;--mute:#9fb0a9;--line:#2c3733;--route:#5fd0a8;--route-bg:#153a2d;--off:#f2b763;--off-bg:#3d2a10;--bad:#ff9d93;--bad-bg:#431b17;--base:#8b9a94;--idle:#45524d;--home:#232d29}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;-webkit-text-size-adjust:100%}
.w{max-width:760px;margin:0 auto;padding:20px 16px 48px}h1{font-size:24px;line-height:1.2;margin:0 0 4px}h2{font-size:21px;line-height:1.25;margin:0}h3{font-size:16px;margin:26px 0 8px}h3 small{font-weight:400;color:var(--mute);font-size:14px}
p{margin:0 0 8px}.mute{color:var(--mute);font-size:14px}.num{font-variant-numeric:tabular-nums}
.tot{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:var(--line);border:1px solid var(--line);border-radius:12px;overflow:hidden;margin:16px 0}.tot div{background:var(--card);padding:10px 12px}.tot b{display:block;font-size:18px;font-variant-numeric:tabular-nums;white-space:nowrap}.tot span{font-size:13px;color:var(--mute)}
input.t{position:absolute;opacity:0;pointer-events:none}
.tabs{display:flex;gap:8px;overflow-x:auto;position:sticky;top:0;background:var(--bg);padding:10px 16px;margin:0 -16px;z-index:2;border-bottom:1px solid var(--line)}
.tabs label{flex:none;padding:9px 14px;min-height:44px;display:flex;align-items:center;border:1px solid var(--line);border-radius:22px;background:var(--card);cursor:pointer;font-weight:600;font-size:15px}
.pane{display:none;padding-top:18px}
table{width:100%;border-collapse:collapse;font-size:14px;background:var(--card);border:1px solid var(--line);border-radius:12px}.sc{overflow-x:auto}th,td{padding:9px 10px;text-align:right;border-bottom:1px solid var(--line);white-space:nowrap;font-variant-numeric:tabular-nums}th:first-child,td:first-child{text-align:left}th{color:var(--mute);font-weight:500;font-size:13px}tr:last-child td{border-bottom:0}tr.s td{font-weight:700}td label{cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.bar{position:relative;height:26px;background:var(--home);border-radius:6px;overflow:hidden;margin-top:14px}.bar i{position:absolute;top:0;bottom:0;min-width:3px;border-right:1px solid var(--card)}.bar .route{background:var(--route)}.bar .off{background:var(--off)}.bar .base{background:var(--base)}.bar .other{background:var(--idle)}.bar .home{background:transparent;border:0}
.hrs{display:flex;justify-content:space-between;font-size:12px;color:var(--mute);margin:3px 0 6px}.leg{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:13px;color:var(--mute)}.leg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px}
details.c{background:var(--card);border:1px solid var(--line);border-radius:12px;margin:0 0 8px}details.c>summary{list-style:none;cursor:pointer;padding:12px 14px;display:grid;grid-template-columns:52px 1fr auto;gap:2px 8px}summary::-webkit-details-marker{display:none}
summary .tm{color:var(--mute);font-variant-numeric:tabular-nums}summary .nm{font-weight:600;overflow-wrap:anywhere}summary .mn{font-variant-numeric:tabular-nums;white-space:nowrap}summary .res{grid-column:2/4;font-size:14px;display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.tag{padding:2px 8px;border-radius:6px;background:var(--home);font-size:13px;font-variant-numeric:tabular-nums}.tag.g{background:var(--route-bg);color:var(--route);font-weight:600}.tag.o{background:var(--off-bg);color:var(--off)}.tag.r{background:var(--bad-bg);color:var(--bad)}
.in{padding:4px 14px 14px;border-top:1px solid var(--line);font-size:15px}.in dl{display:grid;grid-template-columns:104px 1fr;gap:7px 10px;margin:10px 0 0}@media(max-width:480px){.in dl.say{display:block}.in dl.say dt{margin-top:10px}}.in dt{color:var(--mute);font-size:14px}.in dd{margin:0;overflow-wrap:anywhere}.in ul{margin:4px 0 0;padding-left:18px}.in details{margin-top:10px}.in details summary{cursor:pointer;color:var(--mute);font-size:14px;padding:6px 0}.tr{white-space:pre-wrap;font-size:14px}
.note{background:var(--off-bg);color:var(--off);border-radius:8px;padding:8px 10px;margin-top:8px;font-size:14px}.note.r{background:var(--bad-bg);color:var(--bad)}.note.g{background:var(--route-bg);color:var(--route)}
ul.pl{list-style:none;margin:0;padding:4px 14px;background:var(--card);border:1px solid var(--line);border-radius:12px}ul.pl li{padding:8px 0;border-bottom:1px solid var(--line);font-size:15px}ul.pl li:last-child{border:0}a{color:inherit}
footer{margin-top:32px;padding-top:14px;border-top:1px solid var(--line);color:var(--mute);font-size:13px}
input.t:focus-visible~.tabs{outline:2px solid var(--route);outline-offset:-2px}
@media(max-width:420px){.tot{grid-template-columns:repeat(2,1fr)}}
@media print{.pane{display:block!important}.tabs{display:none}}
`;

const docLine = (d: Doc) => {
  const it = (d.items || []).map(i => `<li>${esc(i.name)} — <span class="num">${num(i.qty, i.qty % 1 ? 2 : 0)}\u00a0шт${i.bonus ? ', бонус' : ` × ${cash(i.price, d.cur)}`}</span></li>`).join('');
  const chk = d.crm === 'ok' ? 'в CRM та же сумма' : d.crm === 'diff' ? `<b>в CRM ${d.crm_sum == null ? 'этого документа нет' : usd(d.crm_sum)}</b>` : d.crm === 'stale' ? 'в CRM ещё не загружено' : 'в кабинетах CRM такого клиента нет';
  return `<dt>${KIND[d.kind]}</dt><dd><b class="num">${cash(d.sum, d.cur)}</b> <span class="mute">${d.acc ? `счёт «${esc(d.acc)}», ` : ''}№${esc(d.id)}, ${esc(d.time)}${d.how ? ', ' + esc(d.how) : ''} · LINKO, ${chk}</span>${it ? `<ul>${it}</ul>` : ''}</dd>`;
};
function talkRows(t: any) {
  const row = (k: string, v: any) => v ? `<dt>${k}</dt><dd>${v}</dd>` : '';
  const o = t.order || {}, p = t.payment || {}, comp = (t.competitors || []).map((c: any) => [c.competitor, c.product, c.price ? `${num(+c.price, +c.price % 1 ? 2 : 0)} ${c.currency || ''}` : '', c.note].filter(Boolean).map(esc).join(', '));
  const pr = p.promise_date || p.promise_amount ? `${p.promise_amount ? cash(+p.promise_amount, p.currency || 'USD') : 'сумму не назвал'}${p.promise_date ? ', до ' + dm(p.promise_date) : ''}` : '';
  const ul = (a: string[]) => a.length ? `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>` : '';
  return row('С кем', esc(t.contact)) + row('О чём', esc(t.talk || t.summary)) + row('Предложил', esc(t.offered)) + row('Ответ', esc(t.answer)) + row('Почему без заказа', o.made === false ? esc(o.why_not) : '')
    + row('Заказ, с его слов', o.made ? esc(o.what) + (o.sum ? ` (${cash(+o.sum, o.currency || 'USD')})` : '') : '') + row('Обещал оплату', pr) + row('Дальше', esc(t.next) + (t.next && t.next_date ? ` (${dm(t.next_date)})` : ''))
    + row('Хочет', ul((t.wants || []).map((w: any) => esc([w.product, w.qty].filter(Boolean).join(', '))))) + row('Остаток', esc(t.stock)) + row('Конкуренты', ul(comp)) + row('Проблемы', ul((t.problems || []).map(esc))) + row('Просьбы', ul((t.requests || []).map(esc)));
}
function card(e: any, how: 'route' | 'off' | 'none', hasGps = true) {
  const tags: string[] = [];
  for (const [k, w] of [['order', 'Заказ'], ['pay', 'Оплата'], ['ret', 'Возврат']]) for (const cur of [...new Set(e.docs.filter((d: Doc) => d.kind === k).map((d: Doc) => d.cur))] as string[]) {
    const l = e.docs.filter((d: Doc) => d.kind === k && d.cur === cur); tags.push(`<span class="tag ${k === 'ret' ? 'o' : 'g'}">${w} ${cash(l.reduce((s: number, d: Doc) => s + d.sum, 0), cur)}</span>`);
  }
  if (e.visited && !e.docs.length) tags.push('<span class="tag">без заказа и оплаты</span>');
  if (e.visited && !e.said && hasGps) tags.push('<span class="tag">отчёт не запрашивался</span>'); if (e.said === 'no') tags.push('<span class="tag r">не отчитался</span>'); if (e.said === 'absent') tags.push('<span class="tag">клиента не было</span>');
  if (e.docs.some((d: Doc) => d.crm === 'diff')) tags.push('<span class="tag r">CRM не сходится</span>');
  if (how !== 'none' && e.minutes < 5) tags.push('<span class="tag o">короткий заезд</span>');
  const info: string[] = [];
  if (e.gps.length) info.push(`<dt>Был</dt><dd class="num">${e.gps.map((g: any) => `${g.from}–${g.to} (${mins(g.min)})`).join(', ')}</dd>`);
  const act = e.acts.filter((a: any) => !['order', 'payment', 'order_return'].includes(a.type)).map((a: any) => `${({ visit: 'визит', no_plan_visit: 'визит вне плана', rejection: 'отказ', march_report: 'фотоотчёт', quiz_answer: 'опрос', delivery: 'доставка', custom: 'задача' } as any)[a.type]} в ${a.t}`);
  if (act.length || e.service) info.push(`<dt>В LINKO</dt><dd>${[...act.map(esc), e.service ? `обслуживание ${mins(e.service)}` : ''].filter(Boolean).join(', ')}</dd>`);
  if (e.why) info.push(`<dt>Причина отказа</dt><dd>${esc(e.why)}</dd>`);
  info.push(e.docs.map(docLine).join(''));
  if (e.debt != null) info.push(`<dt>Долг сейчас</dt><dd class="num">${e.debt > 0.005 ? usd(e.debt) : e.debt < -0.005 ? `нет, переплата ${usd(-e.debt)}` : 'нет'}</dd>`);
  for (const x of e.debts || []) info.push(`<dt>Долг, счёт 2</dt><dd class="num">${esc(x.client)}: ${x.debt > 0.005 ? usd(x.debt) : 'нет'}</dd>`);
  const said = e.talk.map((t: any) => `<dl class="say">${talkRows(t)}</dl>${t.transcript ? `<details><summary>Что сказал дословно</summary><div class="tr">${esc(t.transcript)}</div></details>` : ''}`).join('');
  const none = e.said === 'no' ? '<div class="note r">Агент не рассказал, о чём говорил: бот спросил, ответа не было.</div>' : e.said === 'absent' ? '<div class="note">Агент ответил, что клиента не было на месте.</div>' : '';
  const notes = [...e.notes, ...e.flags.filter((f: string) => !/без заказа и оплаты/.test(f))].map((x: string) => `<div class="note">${esc(x)}</div>`).join('');
  return `<details class="c"><summary><span class="tm">${esc(e.time)}</span><span class="nm">${esc(e.client)}</span><span class="mn">${e.visited ? mins(e.minutes) : ''}</span><span class="res">${tags.join('')}</span></summary><div class="in"><dl>${info.join('')}</dl>${said}${none}${notes}${e.known ? '' : '<div class="note">Это имя точки из GPS: клиента с таким названием в LINKO нет.</div>'}</div></details>`;
}
const first = (s: string) => String(s).split(/\s+/)[0];

function pane(a: AgentDay, i: number) {
  const t = a.totals, sec = (title: string, sub: string, body: string) => body ? `<h3>${title} <small>${sub}</small></h3>${body}` : '';
  const bar = a.hasGps ? `<div class="bar" role="img" aria-label="День по GPS с 7:00 до 22:00">${a.line.filter(l => pos(l.to) > 0).map(l => `<i class="${l.kind}" style="left:${pos(l.from).toFixed(2)}%;width:${Math.max(0.4, pos(l.to) - pos(l.from)).toFixed(2)}%" title="${l.from}–${l.to} ${esc(l.label)}"></i>`).join('')}</div><div class="hrs num"><span>7:00</span><span>12:00</span><span>17:00</span><span>22:00</span></div>
<div class="leg"><span><i style="background:var(--route)"></i>по маршруту</span><span><i style="background:var(--off)"></i>вне маршрута</span><span><i style="background:var(--base)"></i>склад</span><span><i style="background:var(--idle)"></i>другие остановки</span></div>` : '<div class="note">GPS за этот день нет: минуты и заезды взяты только из LINKO.</div>';
  const chk = a.check, warn = chk.diff.length ? `<div class="note r">Не сходится с MitalCRM: ${chk.diff.map((d: Doc) => `${KIND[d.kind].toLowerCase()} №${esc(d.id)} (${esc(d.client)}): LINKO ${usd(d.sum)}, CRM ${d.crm_sum == null ? 'нет' : usd(d.crm_sum)}`).join('; ')}. Верной считается сумма LINKO.</div>` : '';
  const okay = chk.all ? `<p class="mute" style="margin-top:10px">Документов в LINKO: ${chk.all}. Совпали с MitalCRM: ${chk.ok}${chk.stale ? `, ещё не загружены в CRM: ${chk.stale}` : ''}${chk.none ? `, нет в кабинетах CRM: ${chk.none}` : ''}${chk.diff.length ? `, расхождений: ${chk.diff.length}` : ''}.</p>` : '';
  return `<section class="pane" id="p${i}"><h2>${esc(a.agent)}</h2><p class="mute">${[a.first ? `первый клиент в ${a.first}` : '', a.km != null ? `${num(a.km, 1)} км` : '', a.workStart ? `в LINKO отметился в ${a.workStart}` : ''].filter(Boolean).join(' · ')}</p>
<div class="tot"><div><b>${t.on} из ${t.plan}</b><span>по маршруту</span></div><div><b>${a.offRoute.length}</b><span>вне маршрута</span></div><div><b>${mins(t.minutes)}</b><span>у клиентов</span></div><div><b>${usd(t.orders)}</b><span>${t.orders_n} ${pl(t.orders_n, 'заказ', 'заказа', 'заказов')}</span></div><div><b>${usd(t.paid)}</b><span>${t.paid_n} ${pl(t.paid_n, 'оплата', 'оплаты', 'оплат')}</span></div><div><b>${usd(t.ret)}</b><span>${t.ret_n} ${pl(t.ret_n, 'возврат', 'возврата', 'возвратов')}</span></div></div>
${t.paid_uzs || t.orders_uzs ? `<p class="mute">В сумах отдельно: заказы ${cash(t.orders_uzs, 'UZS')}, оплаты ${cash(t.paid_uzs, 'UZS')}.</p>` : ''}
${t.visited && a.hasGps ? `<p>Рассказал о разговоре: <b>${t.said} из ${t.visited}</b> ${pl(t.visited, 'визита', 'визитов', 'визитов')}.</p>` : ''}${warn}${bar}
${sec('По маршруту', `заехал к ${t.on} из ${t.plan}`, a.onRoute.map(e => card(e, 'route', a.hasGps)).join(''))}
${sec('Вне маршрута', `${a.offRoute.length}`, a.offRoute.map(e => card(e, 'off', a.hasGps)).join(''))}
${sec('Записано без заезда', 'в LINKO есть, по GPS у клиента не был', a.noVisit.map(e => card(e, 'none')).join(''))}
${sec('Не заехал', `${a.skipped.length} из маршрута`, a.skipped.length ? `<ul class="pl">${a.skipped.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : '')}
${sec('Склад', '', a.base.length ? `<ul class="pl">${a.base.map(b => `<li class="num">${b.from}–${b.to}, ${mins(b.min)}${b.near ? ` <span class="mute">рядом клиент ${esc(b.near)}</span>` : ''}</li>`).join('')}</ul>` : '')}
${sec('Другие остановки', 'от 5 минут, клиента рядом нет', a.other.length ? `<ul class="pl">${a.other.map(s => `<li><span class="num">${s.from}–${s.to}, ${mins(s.min)}</span> <a href="https://maps.google.com/?q=${s.lat},${s.lon}">на карте</a>${s.near ? ` <span class="mute">в ${s.near.m} м — ${esc(s.near.name)}</span>` : ''}</li>`).join('')}</ul>` : '')}
${a.cancelled.length ? sec('Отменено в LINKO', 'в суммы не входит', `<ul class="pl">${a.cancelled.map((d: Doc) => `<li>${KIND[d.kind]} №${esc(d.id)}, ${esc(d.client)}, ${cash(d.sum, d.cur)}</li>`).join('')}</ul>`) : ''}${okay}</section>`;
}

export type ReportMeta = { day: string; linkoAt: string; crmAt: string; made: string; warn?: string[] };
export const teamSum = (as: AgentDay[]) => { const s = (f: string) => r2(as.reduce((t, a) => t + (a.totals as any)[f], 0)); return { orders: s('orders'), orders_n: s('orders_n'), paid: s('paid'), paid_n: s('paid_n'), ret: s('ret'), ret_n: s('ret_n'), visited: s('visited'), said: s('said'), on: s('on'), plan: s('plan'), minutes: s('minutes') }; };
export function reportHtml(as: AgentDay[], m: ReportMeta) {
  const T = teamSum(as);
  const css = as.map((_, i) => `#t${i + 1}:checked~.tabs label[for=t${i + 1}]`).concat('#t0:checked~.tabs label[for=t0]').join(',') + '{background:var(--ink);color:var(--bg);border-color:var(--ink)}' + ['#t0:checked~#p0', ...as.map((_, i) => `#t${i + 1}:checked~#p${i + 1}`)].join(',') + '{display:block}';
  const rows = as.map((a, i) => `<tr><td><label for="t${i + 1}">${esc(first(a.agent))}</label></td><td>${usd(a.totals.orders)}</td><td>${usd(a.totals.paid)}</td><td>${a.totals.plan ? `${a.totals.on}/${a.totals.plan}` : '—'}</td><td>${a.offRoute.length}</td><td>${mins(a.totals.minutes)}</td><td>${usd(a.totals.ret)}</td><td>${a.totals.visited ? `${a.totals.said}/${a.totals.visited}` : '—'}</td></tr>`).join('');
  return `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Отчёт по агентам, ${dayRu(m.day)}</title><style>${CSS}${css}</style></head><body><div class="w">
<h1>Отчёт по агентам</h1><p class="mute">${dayRu(m.day)} ${m.day.slice(0, 4)}</p>${(m.warn || []).map(x => `<div class="note r">${esc(x)}</div>`).join('')}
<input class="t" type="radio" name="a" id="t0" checked>${as.map((_, i) => `<input class="t" type="radio" name="a" id="t${i + 1}">`).join('')}
<div class="tabs"><label for="t0">Все</label>${as.map((a, i) => `<label for="t${i + 1}">${esc(first(a.agent))}</label>`).join('')}</div>
<section class="pane" id="p0"><div class="tot"><div><b>${usd(T.orders)}</b><span>${T.orders_n} ${pl(T.orders_n, 'заказ', 'заказа', 'заказов')}</span></div><div><b>${usd(T.paid)}</b><span>${T.paid_n} ${pl(T.paid_n, 'оплата', 'оплаты', 'оплат')}</span></div><div><b>${usd(T.ret)}</b><span>${T.ret_n} ${pl(T.ret_n, 'возврат', 'возврата', 'возвратов')}</span></div><div><b>${T.visited}</b><span>${pl(T.visited, 'визит', 'визита', 'визитов')} к клиентам</span></div><div><b>${T.on} из ${T.plan}</b><span>по маршруту</span></div><div><b>${T.said} из ${T.visited}</b><span>рассказали о разговоре</span></div></div>
<div class="sc"><table><thead><tr><th>Агент</th><th>Заказы</th><th>Оплаты</th><th>Маршрут</th><th>Вне</th><th>У клиентов</th><th>Возвраты</th><th>Рассказал</th></tr></thead><tbody>${rows}<tr class="s"><td>Итого</td><td>${usd(T.orders)}</td><td>${usd(T.paid)}</td><td>${T.on}/${T.plan}</td><td>${as.reduce((s, a) => s + a.offRoute.length, 0)}</td><td>${mins(T.minutes)}</td><td>${usd(T.ret)}</td><td>${T.said}/${T.visited}</td></tr></tbody></table></div><p class="mute" style="margin-top:10px">Нажмите на имя агента, чтобы открыть его день.</p></section>
${as.map((a, i) => pane(a, i + 1)).join('')}
<footer><p>Деньги: LINKO на ${esc(m.linkoAt)}, каждый документ сверен с MitalCRM на ${esc(m.crmAt)}. Минуты: GPS. Разговоры: отчёты агентов после визита.</p><p>LINKO хранит суммы точнее цента, поэтому итог может отличаться от суммы строк на 1 цент.</p><p>Собрано ${esc(m.made)}.</p></footer></div></body></html>`;
}

// the short text that goes with the file (Telegram caption: up to 1024 characters)
export function reportCaption(as: AgentDay[], day: string, warn: string[] = []) {
  const T = teamSum(as), plain = (s: string) => s.replace(/\u00a0/g, ' ');
  const out = [`📄 Отчёт по агентам за ${dayRu(day)}`, `Заказы ${usd(T.orders)} (${T.orders_n}), оплаты ${usd(T.paid)} (${T.paid_n}), возвраты ${usd(T.ret)} (${T.ret_n})`, ''];
  for (const a of as) out.push(`• ${first(a.agent)}: ${a.totals.plan ? `маршрут ${a.totals.on}/${a.totals.plan}, вне ${a.offRoute.length}, ` : ''}заказы ${usd(a.totals.orders)}, оплаты ${usd(a.totals.paid)}`);
  const diff = as.reduce((s, a) => s + a.check.diff.length, 0);
  if (diff) out.push('', `⚠️ Не сходится с CRM: ${diff}, подробно в файле`);
  for (const w of warn) out.push('', '⚠️ ' + w);
  return plain(out.join('\n')).slice(0, 1020);
}
