/** Публичные сведения для страницы входа. Меняются здесь. */
export const SITE_INFO = {
  phone: "+77067149366",
  phoneView: "+7 706 714 93 66",
  /** годы работы тренера в БИЛ */
  yearsFrom: 2012,
  yearsTo: 2025,
  offlinePrice: 80000,
  onlinePrice: 60000,
  selfPriceFallback: 20000,
} as const;

/** Личный Kaspi владельца: сюда ученики переводят деньги (способ «перевод»). */
export const KASPI_TRANSFER = { phone: "87473609514", phoneView: "+7 747 360 95 14", holder: "" } as const;

export const DEMO_LOGIN = "student";
export const DEMO_PASSWORD = "student";
