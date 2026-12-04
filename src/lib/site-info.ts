/** Публичные сведения для страницы входа. Меняются здесь. */
export const SITE_INFO = {
  phone: "+77067149366",
  phoneView: "+7 706 714 93 66",
  /** годы работы тренера в БИЛ */
  yearsFrom: 2012,
  yearsTo: 2025,
  offlinePrice: 80000,
  onlinePrice: 60000,
  selfPriceFallback: 10000,
  /** для каких классов подготовка — плашка над заголовком */
  grades: "5–6",
} as const;

/** Офлайн- и онлайн-занятия с тренером (доступ к сайту входит в стоимость). */
export const LESSONS = {
  perWeek: 3,
  hours: "1,5",
  group: "4–5",
  address: { ru: "ул. Жумекена Нажимеденова, 4/1, Астана", kk: "Жұмекен Нәжімеденов көшесі, 4/1, Астана" },
} as const;

/**
 * Тренер — карточка на первом экране. Сюда только реальные данные: admittedPercent (какая доля учеников поступила
 * в НИШ и БИЛ) и reviews (отзывы родителей, с их согласия) показываются, только когда заполнены.
 */
export const COACH = {
  name: { ru: "Алмат", kk: "Алмат" },
  photo: "/coach-almat.jpg",
  admittedPercent: 60 as number | null,
  reviews: [] as { text: string; author: string }[],
};

/** Учебный год поступления — в заголовке блока дат. */
export const ADMISSION_YEAR = "2026–2027";

/**
 * Даты поступления (порядок — по дате экзамена). apply — когда открывается регистрация (applyFrom — та же дата для сравнения), exam — дата экзамена.
 * `countdown` — день, до которого считается обратный отсчёт у учеников (первый день экзамена).
 * Меняются здесь; обратный отсчёт в приложении обновляется кнопкой в админке («Загрузить даты экзаменов»).
 */
export const EXAMS = [
  { key: "nis", title: "НИШ", apply: { ru: "с 23 ноября", kk: "23 қарашадан бастап" }, applyFrom: "2026-11-23", exam: { ru: "26–27 марта", kk: "26–27 наурыз" }, countdown: "2027-03-26" },
  { key: "rfmsh", title: "РФМШ", apply: { ru: "с 29 ноября", kk: "29 қарашадан бастап" }, applyFrom: "2026-11-29", exam: { ru: "24 апреля", kk: "24 сәуір" }, countdown: "2027-04-24" },
  { key: "bil", title: "БИЛ", apply: { ru: "со 2 ноября", kk: "2 қарашадан бастап" }, applyFrom: "2026-11-02", exam: { ru: "2 мая", kk: "2 мамыр" }, countdown: "2027-05-02" },
] as const;

/** Личный Kaspi владельца: сюда ученики переводят деньги (способ «перевод»). */
export const KASPI_TRANSFER = { phone: "87473609514", phoneView: "+7 747 360 95 14", holder: "" } as const;

/** Техподдержка: WhatsApp владельца, кнопка «Поддержка» на всех страницах ученика и на странице входа. */
export const SUPPORT_WHATSAPP = { phone: "77473609514", phoneView: "+7 747 360 95 14" } as const;

export const DEMO_LOGIN = "student";
export const DEMO_PASSWORD = "student";
