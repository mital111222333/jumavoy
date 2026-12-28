// Every word a client reads (Uzbek only — owner, 29.12.2026). Money texts are built by code, never by the AI.
export const usd = (v: number) => { const [a, b] = Math.abs(Math.round(v * 100) / 100).toFixed(2).split('.'); return `$${a.replace(/\B(?=(\d{3})+$)/g, ' ')}${b === '00' ? '' : '.' + b}`; };
export const uzs = (v: number) => `${String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ')} so'm`;
export const dm = (d: string) => { const [y, m, x] = String(d).slice(0, 10).split('-'); return `${x}.${m}.${y}`; };

const uz = {
  hello: "Assalomu alaykum! Bu MITAL mijozlari uchun ilova.\n\n• qarzingiz va to'lov kunlari\n• nakladnoylar: nima oldingiz, qaysi shartda\n• har bir to'lovni o'zingiz tasdiqlaysiz\n• narxlar, aksiyalar, buyurtma\n• rahbar bilan to'g'ridan-to'g'ri aloqa\n\nBoshlash uchun pastdagi tugma bilan telefon raqamingizni yuboring.",
  share: '📱 Raqamimni yuborish',
  notOwn: "Iltimos, faqat o'zingizning raqamingizni pastdagi tugma orqali yuboring.",
  unknown: "Bu raqam mijozlar ro'yxatida topilmadi. Agentingizga ayting: raqamingizni ro'yxatda yangilab qo'ysin, keyin qayta yuboring.",
  pending: "Rahmat! MITAL raqamingizni tasdiqlashi kerak. Tasdiqlansa, shu yerga xabar beraman.",
  linked: (c: string) => `✅ Ulandi: ${c}\n\nHammasi ilovada: qarz, nakladnoylar, to'lovlar, narxlar. Savolingiz bo'lsa, shu yerga yozing: xabar rahbarga boradi.`,
  lost: "Hozircha ma'lumotingizni topa olmadim. Agentingizga murojaat qiling.",
  debtT: '💰 Qarzim', ordersT: '📦 Buyurtmalarim', priceT: '🏷 Narxlar', orderT: '🛒 Buyurtma berish', promiseT: "📅 Qachon to'layman", callT: '👤 Agentga yozish',
  debt: 'Umumiy qarz', none: "✅ Qarzingiz yo'q", advance: 'Avansingiz', late: "🔴 Muddati o'tgan", today: "📅 Bugun to'lanadi", tomorrow: "📅 Ertaga to'lanadi",
  next: "Keyingi to'lovlar", noPlan: "To'lov muddati belgilanmagan.", lastPay: "Oxirgi to'lov",
  asOf: (d: string) => `Ma'lumot: ${d}`, stale: "Bugungi to'lovlar hali ko'rinmasligi mumkin.",
  orders: 'Oxirgi buyurtmalar', noOrders: 'Buyurtmalar topilmadi.', bought: 'Oxirgi olingan mahsulotlar', left: 'qoldi', closed: "to'langan",
  priceAsk: 'Qaysi mahsulot narxi kerak? Masalan: Golden Booster 5W-30', noPrice: 'Prays-listda bunday mahsulot topilmadi.',
  priceNote: "Umumiy prays-list bo'yicha narx.",
  orderAsk: 'Nima kerak va qancha? Yozing. Masalan: Mitanol 5W-30 4L — 5 karobka', promiseAsk: "Qachon va qancha to'laysiz? Masalan: juma kuni 500$", callAsk: 'Agentga nima deb yetkazay? Yozing.',
  confirm: (t: string) => `Agentga yuboraymi?\n\n«${t}»`, yes: '✅ Yuborish', cancel: '✖️ Bekor qilish', cancelled: 'Bekor qilindi.',
  sent: "✅ So'rovingiz yuborildi. Javob bo'lsa, shu yerga xabar beraman.", many: "Juda ko'p so'rov yuborildi. Iltimos, agent javobini kuting.",
  accepted: (t: string) => `👤 Agent so'rovingizni ko'rdi va siz bilan bog'lanadi:\n«${t}»`, rejected: (t: string) => `👤 Agent bu so'rovni bajara olmaydi, tafsilotini o'zi aytadi:\n«${t}»`,
  remind: (c: string) => `Assalomu alaykum! ${c} bo'yicha to'lov eslatmasi.`, remindEnd: "Agar to'lagan bo'lsangiz, pastdagi tugmani bosing. Rahmat!",
  paidB: "✅ To'laganman", promiseB: "📅 Qachon to'layman", muteB: '🔕 Eslatmang', paidText: "To'laganman",
  muted: '🔕 Tushunarli, eslatma yubormayman. Qayta yoqish: /eslat', unmuted: '🔔 Eslatmalarga ruxsat berildi.',
  other: 'Buni agentingiz aniq aytadi.', noVoice: 'Ovozni tushuna olmadim. Iltimos, yozib yuboring.', error: "Xatolik yuz berdi, birozdan keyin qayta urinib ko'ring.", menu: 'Nima kerak?',
  // 29.12.2026: the Mini App, payments the client confirms, the owner's chat
  open: '📱 Ilovani ochish', see: "👁 Ko'rish", soon: "📅 3 kundan keyin to'lanadi",
  gotT: "💵 To'lovingiz kiritildi", taker: 'Qabul qilgan', left2: 'Qolgan qarz', right: "Shu summa to'g'rimi?",
  yesPaid: "✅ Ha, to'g'ri", noPaid: "❌ Yo'q, summa boshqa",
  thanks: "✅ Rahmat, to'lov tasdiqlandi.", askSum: "Aslida qancha bergansiz? Summani yozing. Masalan: 500$ yoki 6 100 000 so'm", badSum: "Summani tushunmadim. Faqat raqam yozing, masalan: 500$ yoki 6 100 000 so'm",
  badOk: "Qabul qilindi. Xabaringiz to'g'ridan-to'g'ri rahbarga bordi, tekshirib sizga javob beramiz.",
  claimAsk: "Qancha to'ladingiz? Summani yozing. Masalan: 500$ yoki 6 100 000 so'm", claimNew: "✅ Yozib oldim. To'lov bazaga tushganda summani solishtiraman va sizga xabar beraman.",
  claimOk: (s: string) => `✅ To'lovingiz bazaga tushdi: ${s}. Siz aytgan summaga mos.`,
  claimBad: (a: string, b: string) => `⚠️ Siz ${a} to'laganingizni aytgansiz, bazaga esa ${b} kiritilgan. Rahbar xabardor, tekshirib sizga javob beramiz.`,
  settled: (s: string) => `✅ To'lovingiz bo'yicha tekshiruv yakunlandi (${s}).`,
  newInv: (c: string, id: string, s: string) => `🧾 Yangi nakladnoy №${id}\n\n🏪 ${c}\n💰 ${s}\n\nMahsulotlar, shartlar va to'lov kunini ilovada ko'ring. Biror narsa noto'g'ri bo'lsa, shu yerga yozing.`,
  toBoss: '✅ Xabaringiz MITAL rahbariga yuborildi.', fromBoss: '💬 MITAL rahbari:', agentNo: "Bu bot mijozlar uchun. Agentlar mijoz sifatida ulana olmaydi.",
};
export const T = { uz };
