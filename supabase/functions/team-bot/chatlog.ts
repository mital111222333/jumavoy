// 23.12 (owner): he is far from his agents and wants to see what their assistant writes to them. Every message of a linked agent's
// chat is kept here — what the bot sent (and edited), what the agent said, which button he pressed — and MitalCRM shows it
// («Клиенты → Переписка агентов»). His wallet and his own tasks are not shown. SQL: 20261223000001_team_chat_log.sql.
// The log never gets in the way: any failure of it is a warning, the message goes anyway.
// deno-lint-ignore-file no-explicit-any
export const HIDDEN = '🔒 Личное (кошелёк, задачи или напоминания агента) — не показывается';
// every function that reads or writes the agent's own board, wallet or reminders
export const PERSONAL = /^(wallet|task|reminder)_|^my_results$/;
export type Row = { dir: 'in' | 'out'; text: string; message_id?: number | null; buttons?: string[] | null; ok?: boolean; error?: string | null; voices?: any[] };

const labels = (markup: any): string[] | null => {
  const l = (markup?.inline_keyboard || markup?.keyboard || []).flat().map((b: any) => String(b?.text ?? b)).filter(Boolean);
  return l.length ? l : null;
};

export function makeChatLog(D: { sb: (path: string, o?: any) => Promise<any>; whoIs: (chat: number) => Promise<{ user_id: string } | null>; warn: (msg: string) => void }) {
  let off = 0;
  // a turn = a message of the agent and all the answers to it; several at once count as one, from the first of them
  const turn = new Map<number, { since: string; n: number }>(), priv = new Set<number>();
  const run = async (fn: () => Promise<unknown>) => {
    if (Date.now() < off) return;
    try { await fn(); } catch (e) {
      const m = String((e as Error).message || e);
      if (/PGRST205|42P01|schema cache|does not exist/.test(m)) off = Date.now() + 300e3; // the SQL is not run yet
      D.warn(m);
    }
  };
  const add = (chatId: number, row: Row, hide = false) => run(async () => {
    const who = await D.whoIs(chatId); if (!who) return; // only the agents' chats: not a candidate, not a stranger
    const p = hide || priv.has(chatId);
    await D.sb('team_chat_log', { method: 'POST', body: { user_id: who.user_id, chat_id: chatId, dir: row.dir, message_id: row.message_id || null,
      text: p ? HIDDEN : row.text.slice(0, 4000), buttons: p ? null : row.buttons || null, ok: row.ok !== false, error: row.error || null, voices: p ? [] : row.voices || [], created_at: new Date().toISOString() } });
  });
  const at = (chatId: number, mid: number, dir: 'in' | 'out') => `team_chat_log?chat_id=eq.${chatId}&message_id=eq.${mid}&dir=eq.${dir}`;
  return {
    add,
    begin(chatId: number) { const t = turn.get(chatId); if (t) t.n++; else { priv.delete(chatId); turn.set(chatId, { since: new Date().toISOString(), n: 1 }); } },
    end(chatId: number) { const t = turn.get(chatId); if (t && --t.n > 0) return; turn.delete(chatId); priv.delete(chatId); },
    // a wallet / task function ran: what this turn has already written is closed too
    async hide(chatId: number) {
      priv.add(chatId);
      const since = turn.get(chatId)?.since; if (!since) return;
      await run(() => D.sb(`team_chat_log?chat_id=eq.${chatId}&created_at=gte.${encodeURIComponent(since)}`, { method: 'PATCH', body: { text: HIDDEN, buttons: null, voices: [] } }));
    },
    // what a voice message said, written over «🎤 Голосовое»
    heard: (chatId: number, mid: number, text: string) => priv.has(chatId) ? Promise.resolve() : run(() => D.sb(at(chatId, mid, 'in'), { method: 'PATCH', body: { text: `🎤 ${text}`.slice(0, 4000) } })),
    // one Telegram call of the bot and Telegram's answer to it
    async out(method: string, params: any, res: any, hide = false) {
      const chatId = Number(params?.chat_id); if (!chatId) return;
      const ok = res?.ok !== false, error = ok ? null : String(res?.description || 'Telegram не ответил').slice(0, 300);
      if (method === 'sendMessage') return add(chatId, { dir: 'out', text: String(params.text || ''), message_id: res?.result?.message_id, buttons: labels(params.reply_markup), ok, error }, hide);
      if (method === 'deleteMessage' && ok) return run(() => D.sb(at(chatId, Number(params.message_id), 'out'), { method: 'DELETE' }));
      if (method === 'editMessageText' && ok) return run(async () => {
        const p = hide || priv.has(chatId), mid = Number(params.message_id);
        const hit = await D.sb(at(chatId, mid, 'out'), { method: 'PATCH', prefer: 'return=representation', body: { text: p ? HIDDEN : String(params.text || '').slice(0, 4000), buttons: p ? null : labels(params.reply_markup), edited_at: new Date().toISOString() } });
        if (Array.isArray(hit) && !hit.length) await add(chatId, { dir: 'out', text: String(params.text || ''), message_id: mid, buttons: labels(params.reply_markup) }, hide); // sent before the log began
      });
    },
  };
}
