// Every word a client reads (Uzbek first, Russian if he writes Russian). Money texts are built by code, never by the AI.
export type Lang = 'uz' | 'ru';
export const usd = (v: number) => { const [a, b] = Math.abs(Math.round(v * 100) / 100).toFixed(2).split('.'); return `$${a.replace(/\B(?=(\d{3})+$)/g, ' ')}${b === '00' ? '' : '.' + b}`; };
export const dm = (d: string) => { const [y, m, x] = String(d).slice(0, 10).split('-'); return `${x}.${m}.${y}`; };

const uz = {
  hello: "Assalomu alaykum! Men JUMAVOY — MITAL kompaniyasining yordamchisiman.\n\nQarzingiz, to'lov muddati, buyurtmalaringiz va narxlarni aytib beraman, so'rovingizni agentga yetkazaman.\n\nBoshlash uchun pastdagi tugma bilan telefon raqamingizni yuboring.",
  share: '📱 Raqamimni yuborish',
  notOwn: "Iltimos, faqat o'zingizning raqamingizni pastdagi tugma orqali yuboring.",
  unknown: "Bu raqam mijozlar ro'yxatida topilmadi. Agentingizga ayting: raqamingizni ro'yxatda yangilab qo'ysin, keyin qayta yuboring.",
  pending: "Rahmat! Agent sizni tasdiqlashi kerak. Tasdiqlansa, shu yerga xabar beraman.",
  linked: (c: string) => `✅ Ulandi: ${c}\n\nPastdagi tugmalardan foydalaning yoki savolingizni yozing.`,
  lost: "Hozircha ma'lumotingizni topa olmadim. Agentingizga murojaat qiling.",
  debtT: '💰 Qarzim', ordersT: '📦 Buyurtmalarim', priceT: '🏷 Narxlar', orderT: '🛒 Buyurtma berish', promiseT: "📅 Qachon to'layman", callT: '👤 Agentga yozish',
  debt: 'Umumiy qarz', none: "✅ Qarzingiz yo'q", advance: 'Avansingiz', late: "🔴 Muddati o'tgan", today: "📅 Bugun to'lanadi", tomorrow: "📅 Ertaga to'lanadi",
  next: "Keyingi to'lovlar", noPlan: "To'lov muddatini agentingiz aytadi.", lastPay: "Oxirgi to'lov",
  asOf: (d: string) => `Ma'lumot: ${d}`, stale: "Bugungi to'lovlar hali ko'rinmasligi mumkin.",
  orders: 'Oxirgi buyurtmalar', noOrders: 'Buyurtmalar topilmadi.', bought: 'Oxirgi olingan mahsulotlar', left: 'qoldi', closed: "to'langan",
  priceAsk: 'Qaysi mahsulot narxi kerak? Masalan: Golden Booster 5W-30', noPrice: 'Prays-listda bunday mahsulot topilmadi.',
  priceNote: "Prays-list bo'yicha narx. Siz uchun aniq narxni agentingiz aytadi.",
  orderAsk: 'Nima kerak va qancha? Yozing. Masalan: Mitanol 5W-30 4L — 5 karobka', promiseAsk: "Qachon va qancha to'laysiz? Masalan: juma kuni 500$", callAsk: 'Agentga nima deb yetkazay? Yozing.',
  confirm: (t: string) => `Agentga yuboraymi?\n\n«${t}»`, yes: '✅ Yuborish', cancel: '✖️ Bekor qilish', cancelled: 'Bekor qilindi.',
  sent: "✅ So'rovingiz yuborildi. Agent ko'rgach, sizga xabar beraman.", many: "Juda ko'p so'rov yuborildi. Iltimos, agent javobini kuting.",
  accepted: (t: string) => `👤 Agent so'rovingizni ko'rdi va siz bilan bog'lanadi:\n«${t}»`, rejected: (t: string) => `👤 Agent bu so'rovni bajara olmaydi, tafsilotini o'zi aytadi:\n«${t}»`,
  remind: (c: string) => `Assalomu alaykum! ${c} bo'yicha to'lov eslatmasi.`, remindEnd: "Agar to'lagan bo'lsangiz, pastdagi tugmani bosing. Rahmat!",
  paidB: "✅ To'laganman", promiseB: "📅 Qachon to'layman", muteB: '🔕 Eslatmang', paidText: "To'laganman",
  muted: '🔕 Tushunarli, eslatma yubormayman. Qayta yoqish: /eslat', unmuted: '🔔 Eslatmalarga ruxsat berildi.',
  other: 'Buni agentingiz aniq aytadi.', noVoice: 'Ovozni tushuna olmadim. Iltimos, yozib yuboring.', error: "Xatolik yuz berdi, birozdan keyin qayta urinib ko'ring.", menu: 'Nima kerak?',
};
const ru: typeof uz = {
  hello: 'Здравствуйте! Я JUMAVOY — помощник компании MITAL.\n\nПодскажу ваш долг, срок оплаты, заказы и цены, передам вашу просьбу агенту.\n\nЧтобы начать, отправьте свой номер кнопкой ниже.',
  share: '📱 Отправить мой номер',
  notOwn: 'Пожалуйста, отправьте только свой номер кнопкой ниже.',
  unknown: 'Этого номера нет в списке клиентов. Попросите агента обновить ваш номер и отправьте его ещё раз.',
  pending: 'Спасибо! Агент должен вас подтвердить. Как только подтвердит, я напишу сюда.',
  linked: c => `✅ Подключено: ${c}\n\nНажмите кнопку ниже или напишите вопрос.`,
  lost: 'Пока не нахожу ваши данные. Обратитесь к вашему агенту.',
  debtT: '💰 Мой долг', ordersT: '📦 Мои заказы', priceT: '🏷 Цены', orderT: '🛒 Заказать', promiseT: '📅 Когда оплачу', callT: '👤 Написать агенту',
  debt: 'Общий долг', none: '✅ Долга нет', advance: 'Ваш аванс', late: '🔴 Просрочено', today: '📅 Оплатить сегодня', tomorrow: '📅 Оплатить завтра',
  next: 'Следующие оплаты', noPlan: 'Срок оплаты подскажет ваш агент.', lastPay: 'Последняя оплата',
  asOf: d => `По данным на ${d}`, stale: 'Сегодняшние оплаты могут быть ещё не видны.',
  orders: 'Последние заказы', noOrders: 'Заказов не нашлось.', bought: 'Последние товары', left: 'осталось', closed: 'оплачен',
  priceAsk: 'Цена какого товара нужна? Например: Golden Booster 5W-30', noPrice: 'В прайсе такого товара не нашлось.',
  priceNote: 'Это цена по прайсу. Точную цену для вас скажет агент.',
  orderAsk: 'Что нужно и сколько? Например: Mitanol 5W-30 4L — 5 коробок', promiseAsk: 'Когда и сколько оплатите? Например: в пятницу 500$', callAsk: 'Что передать агенту? Напишите.',
  confirm: t => `Отправить агенту?\n\n«${t}»`, yes: '✅ Отправить', cancel: '✖️ Отмена', cancelled: 'Отменено.',
  sent: '✅ Просьба отправлена. Когда агент её увидит, я напишу.', many: 'Отправлено слишком много просьб. Дождитесь, пожалуйста, ответа агента.',
  accepted: t => `👤 Агент увидел вашу просьбу и свяжется с вами:\n«${t}»`, rejected: t => `👤 Агент не может это выполнить, подробности скажет сам:\n«${t}»`,
  remind: c => `Здравствуйте! Напоминание об оплате: ${c}.`, remindEnd: 'Если вы уже оплатили, нажмите кнопку ниже. Спасибо!',
  paidB: '✅ Я оплатил', promiseB: '📅 Когда оплачу', muteB: '🔕 Не напоминать', paidText: 'Я уже оплатил',
  muted: '🔕 Понял, напоминать не буду. Включить снова: /eslat', unmuted: '🔔 Напоминания разрешены.',
  other: 'Это точно скажет ваш агент.', noVoice: 'Не разобрал голос. Напишите, пожалуйста, текстом.', error: 'Ошибка, попробуйте чуть позже.', menu: 'Что нужно?',
};
export const T: Record<Lang, typeof uz> = { uz, ru };
