// JUMAVOY (owner's ai-bot and the agents' team-bot): the board and the wallet the assistant knows all the time.
// Pure code, no database: the parts of a task (подзадачи) and how far it is, the parts named in words, and the usual
// spending a day. Each bot reads its own tables and builds its own text from these.
// deno-lint-ignore-file no-explicit-any
const num = (v: any) => (Number.isFinite(+v) ? +v : 0);
const round2 = (v: number) => Math.round(v * 100) / 100;
export const dayAdd = (d: string, k: number) => new Date(Date.parse(d + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);
export const dayDiff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// a task's parts: [{ t: name, d: done }], at most 30, empty names dropped
export const taskSteps = (list: any[]) => (Array.isArray(list) ? list : []).map((s: any) => ({ t: String(s?.t ?? s ?? '').trim().slice(0, 200), d: !!s?.d })).filter(s => s.t).slice(0, 30);
export const stepsPct = (steps: { d: boolean }[]) => steps.length ? Math.round(steps.filter(s => s.d).length / steps.length * 100) : 0;
export const stepsLeft = (t: any) => (Array.isArray(t?.steps) ? t.steps : []).filter((s: any) => !s.d).map((s: any) => String(s.t));
export const stepsDone = (t: any) => (Array.isArray(t?.steps) ? t.steps : []).filter((s: any) => s.d).map((s: any) => String(s.t));

// the parts named in words or by number («гостиница», «2») → ticked / unticked / added / removed. A part matches by its
// whole name or by a word start (4 letters) — a loose fuzzy search took «самолёт» for «Встреча с агентами». An unknown
// name → an error, so the AI asks back instead of ticking a wrong part. norm: the bot's own letters normaliser.
export function stepOps(cur: any, a: any, norm: (s: string) => string = s => String(s || '').toLowerCase()): { steps?: { t: string; d: boolean }[]; changed?: string[]; error?: string } {
  const list = (v: any) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]).map((x: any) => String(x).trim()).filter(Boolean);
  const done = list(a.step_done), undo = list(a.step_undo), add = list(a.step_add), del = list(a.step_remove);
  if (!done.length && !undo.length && !add.length && !del.length) return {};
  const stems = (w: string) => norm(w).split(/[^\p{L}\p{N}]+/u).filter(x => x.length >= 3).map(x => x.slice(0, 4));
  let steps = taskSteps(cur);
  const changed: string[] = [];
  const pick = (w: string) => {
    const k = /^\d+$/.test(w) ? +w - 1 : -1; if (k >= 0 && k < steps.length) return k;
    const q0 = norm(w), qs = stems(w); let bi = -1, bs = 0;
    steps.forEach((s, i) => {
      const t0 = norm(s.t), sc = t0 === q0 ? 100 : t0.includes(q0) || q0.includes(t0) ? 50 : qs.filter(x => stems(s.t).includes(x)).length;
      if (sc > bs) { bs = sc; bi = i; }
    });
    return bi;
  };
  for (const [ws, d] of [[done, true], [undo, false]] as [string[], boolean][]) for (const w of ws) {
    const i = pick(w); if (i < 0) return { error: `Не нашёл часть «${w}» в этой задаче` };
    steps[i] = { ...steps[i], d }; changed.push(steps[i].t);
  }
  for (const w of del) { const i = pick(w); if (i < 0) return { error: `Не нашёл часть «${w}» в этой задаче` }; changed.push(steps[i].t); steps = steps.filter((_, j) => j !== i); }
  for (const w of add) if (!steps.some(s => norm(s.t) === norm(w))) { steps.push({ t: w.slice(0, 200), d: false }); changed.push(w); }
  if (steps.length > 30) return { error: 'В задаче может быть не больше 30 частей' };
  return { steps, changed };
}

// average spending a day per currency over the last `span` WHOLE days (today is not over yet): from `span` days back (or
// the first row ever) to yesterday. Exchanges (category `fx`) and business-trip rows are out — a trip is paid from its own
// money. A currency with fewer than 5 expenses has no average (too little to judge).
export function spendPace(rows: any[], today: string, span = 30, fx = 'Обмен') {
  const to = dayAdd(today, -1), from = dayAdd(today, -span), out: Record<string, number> = {}, cnt: Record<string, number> = {};
  const first = rows.reduce((m: string, r: any) => (!m || r.day < m ? r.day : m), '');
  const days = Math.max(7, Math.min(span, first ? dayDiff(first < from ? from : first, to) + 1 : span));
  for (const r of rows) {
    if (r.kind !== 'expense' || r.category === fx || r.trip || r.day < from || r.day > to) continue;
    out[r.currency] = (out[r.currency] || 0) + num(r.amount); cnt[r.currency] = (cnt[r.currency] || 0) + 1;
  }
  for (const c of Object.keys(out)) { if (cnt[c] < 5) delete out[c]; else out[c] = round2(out[c] / days); }
  return out;
}

// ── 18.12 the results of any period: the ONE count behind the «📊 Итоги» page, the AI's my_results and the block in its
// instruction, so the page and the assistant can never name different numbers.
// tasks: rows of the board (created_day / done_day = local days); wallet: rows (days outside the period are dropped)
export function periodStats(tasks: any[], wallet: any[], o: { from: string; to: string; today: string; fx?: string }) {
  const { from, to, today } = o, fx = o.fx ?? 'Обмен', inP = (d: any) => !!d && d >= from && d <= to;
  const done = tasks.filter(t => t.status === 'done' && inP(t.done_day)), open = tasks.filter(t => t.status !== 'done');
  const wholeMonth = from.slice(8) === '01' && from.slice(0, 7) === today.slice(0, 7) && dayAdd(to, 1).slice(8) === '01';
  const now = from <= today && today <= to;
  // still to do in this period: dated inside it (the current one also carries what is overdue; a month — cards with no date)
  const left = open.filter(t => t.due ? t.due <= to && (now || t.due >= from) : wholeMonth);
  const withDue = done.filter(t => t.due), by_sphere: Record<string, number> = {}, perDay: Record<string, number> = {};
  for (const t of done) { by_sphere[t.sphere || 'work'] = (by_sphere[t.sphere || 'work'] || 0) + 1; perDay[t.done_day] = (perDay[t.done_day] || 0) + 1; }
  const last = to < today ? to : today, passed = from > today ? 0 : dayDiff(from, last) + 1;
  const money: Record<string, any> = {}, spent: Record<string, Record<string, number>> = {};
  for (const r of wallet) {
    if (!inP(r.day)) continue;
    const c = r.currency || 'UZS', w = money[c] ||= { income: 0, expense: 0, balance: 0, count: 0, by_cat: {}, in_cat: {}, top: null };
    const a = num(r.amount), inc = r.kind === 'income';
    w.count++; w.balance = round2(w.balance + (inc ? a : -a));
    if (r.category === fx) continue; // an exchange moves the balance, it is neither income nor spending
    const k = r.category || 'Прочее';
    if (inc) { w.income = round2(w.income + a); w.in_cat[k] = round2((w.in_cat[k] || 0) + a); continue; }
    w.expense = round2(w.expense + a); w.by_cat[k] = round2((w.by_cat[k] || 0) + a);
    if (!w.top || a > w.top.amount) w.top = { id: r.id, amount: a, category: k, note: r.note || '', day: r.day };
    const s = spent[c] ||= {}; s[r.day] = round2((s[r.day] || 0) + a);
  }
  for (const w of Object.values(money)) w.per_day = passed ? round2(w.expense / passed) : 0;
  return {
    from, to, days_passed: passed,
    tasks: { done: done.length, left: left.length, pct: done.length + left.length ? Math.round(done.length / (done.length + left.length) * 100) : 0,
      added: tasks.filter(t => inP(t.created_day)).length, overdue: open.filter(t => t.due && t.due < today).length, open: open.length, doing: open.filter(t => t.status === 'doing').length,
      on_time_pct: withDue.length ? Math.round(withDue.filter(t => t.done_day <= t.due).length / withDue.length * 100) : null, by_sphere, by_day: perDay },
    money, spent,
  };
}
// the same stretch before a period: a month → the previous month (the current one — up to the same date, so half a month is
// compared with half a month), anything else → as many days right before it
export function periodBefore(from: string, to: string, today: string) {
  const end = to > today && from <= today ? today : to;
  if (from.slice(8) === '01' && dayAdd(to, 1).slice(8) === '01' && from.slice(0, 7) === to.slice(0, 7)) {
    const pTo = dayAdd(from, -1), pFrom = pTo.slice(0, 8) + '01', same = dayAdd(pFrom, dayDiff(from, end));
    return { from: pFrom, to: end < to && same < pTo ? same : pTo };
  }
  return { from: dayAdd(from, -dayDiff(from, end) - 1), to: dayAdd(from, -1) };
}
// monthly limits [{ category ('' = all spending), currency, amount }] against what is spent this month
export function budgetState(list: any[], money: Record<string, any>) {
  return (Array.isArray(list) ? list : []).filter(b => num(b?.amount) > 0).map(b => {
    const w = money[b.currency], spent = w ? (b.category ? num(w.by_cat[b.category]) : w.expense) : 0;
    return { category: b.category, currency: b.currency, limit: num(b.amount), spent, left: round2(b.amount - spent), pct: Math.round(spent / b.amount * 100) };
  }).sort((a, b) => (a.category ? 1 : 0) - (b.category ? 1 : 0) || b.pct - a.pct);
}
