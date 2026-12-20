# JUMAVOY — product context

## What it is
JUMAVOY is the owner's personal AI assistant in Telegram (@MitalAI_bot), with Telegram Mini Apps beside the chat:
`tasks.html` (the task board) and `wallet.html` (the wallet). One user: the business owner (distribution company,
Uzbekistan). Russian UI; task titles are often in Uzbek or Russian.

## Who uses it and where
- The owner on a phone in Telegram, between meetings and in the car: quick glance, tick off, drag a card.
- The same owner at a computer (Telegram Desktop), planning the day and week: wants the board full screen with
  every column visible at once.

## The calendar (`tasks.html#calendar`, 19.12.2026)
- Looks like the calendar of the owner's phone: black and orange, one switch **Год / Месяц / Неделя / День**.
  It opens on the month with the list of the chosen day.
- **День** opens **Мой день**: today as a timeline: overdue, all day, morning, day, evening, in progress, done.
- Spheres, the archive and full screen are under «⋮».
- How full a day is shows by colour (20.12.2026): the more tasks (open + done that day), the brighter the orange —
  in the month, the week (a bar under every day) and the year, with a «меньше … больше» legend. A tap on a day (phone)
  opens the whole day in a sheet: its load, the plan by the clock, what is done, «+ Задача на этот день».

## One look for every page (20.12.2026)
The wallet, «Итоги» and «Память» share the look of the board and the calendar: black (or Telegram's light) with orange,
a big title with a grey subtitle, round icon buttons, pill switches, a red-brown gradient hero card, soft cards without borders.

## The task board (**Доска** in the bottom menu, the first screen of `tasks.html`)
- The bot's «Доска» button opens it on **Сегодня**, wherever that column stands.
- A kanban in the look of «Мой день»: coloured column heads, tasks on a dotted line. A phone swipes the columns sideways (anywhere on the board).
- The order of the columns is his own: hold a head or a tab and drag it sideways (kept on each device).
- A started task shows its stage on the card and in the plate over the columns; a finished one is met with fireworks.
- A kanban like Trello (20.12.2026): **Сегодня нужно сделать → В процессе → Нужно сделать → Готово**.
  An open task is in «Сегодня нужно сделать» when it is overdue or due today, else in «Нужно сделать» (inside: this week,
  later, without a date). Moving a card to «Сегодня» sets today's date; to «Нужно сделать» keeps a later date or clears it.
- Done work is kept forever: **Готово** shows the current month, older months live in the **Архив**,
  grouped by month and by year.
- Tasks also arrive from the chat («поставь задачу … до пятницы») and from reminders.

## Mode and tone
Operate. Calm, neutral surface (light or dark, following Telegram's theme); colour only where it carries meaning:
overdue, today, urgent/important, done. Precision over decoration. Works with a finger (long press to drag) and a mouse.

## Constraints
Static page on GitHub Pages; data via the ai-bot Supabase function (`/tasks`, ops list/add/move/edit/del/history),
signed with Telegram initData. No build step, no framework.
