"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import styles from "./login.module.css";
import { useLang, useT } from "@/lib/i18n/client";
import { LangSwitch } from "@/components/auth/LangSwitch";
import { ADMISSION_YEAR, COACH, LESSONS, DEMO_LOGIN, DEMO_PASSWORD, EXAMS, REVIEWS, SITE_INFO, SUPPORT_WHATSAPP } from "@/lib/site-info";
import { SupportButton } from "@/components/support/SupportButton";

type PlanCard = { id: string; title: string; months: number; price: number };

/** Русское окончание по числу: 1 задача, 2 задачи, 5 задач. */
const ruPlural = (n: number, one: string, few: string, many: string) => {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
};

/**
 * Главная страница для новых посетителей (родителей): первый экран с тренером и кнопками демо/записи, даты, демо, цены, контакты.
 * Вход для учеников — кнопка «Войти» в шапке (окно с формой; открыто сразу, если сессия закончилась).
 */
export function LoginForm({ notice, stats, plans = [], canRegister }: { notice?: string; stats?: { topics: number; tasks: number } | null; plans?: PlanCard[]; canRegister?: boolean }) {
  const t = useT();
  const lang = useLang();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  const openLogin = () => { setError(null); dialog.current?.showModal(); };
  useEffect(() => { if (notice || window.location.hash === "#login") dialog.current?.showModal(); }, [notice]);

  async function submit(creds?: { login: string; password: string }) {
    if (!creds && (!login.trim() || !password)) { setError(t("Введите логин и пароль.")); return; }
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(creds ?? { login, password }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? t("Не удалось войти. Попробуйте ещё раз."));
        setBusy(false);
        if (creds) openLogin();
        return;
      }
      window.location.assign(data.redirectTo ?? "/");
    } catch {
      setError(t("Нет связи с сервером. Проверьте интернет и повторите."));
      setBusy(false);
    }
  }
  const demo = () => submit({ login: DEMO_LOGIN, password: DEMO_PASSWORD });

  const nf = (n: number) => n.toLocaleString("ru-RU");
  const wa = (text: string) => `https://wa.me/${SITE_INFO.phone.replace("+", "")}?text=${encodeURIComponent(text)}`;
  const siteLine = stats
    ? lang === "kk"
      ? t("На сайте {a} тем и {b} задач с проверкой ответа и разборами.", { a: nf(stats.topics), b: nf(stats.tasks) })
      : `${t("На сайте")} ${nf(stats.topics)} ${ruPlural(stats.topics, "тема", "темы", "тем")} ${t("и")} ${nf(stats.tasks)} ${ruPlural(stats.tasks, "задача", "задачи", "задач")} ${t("с проверкой ответа и разборами.")}`
    : null;
  // первый экран: сайт и самостоятельные занятия — главное предложение
  const sitePlans = plans.length ? plans : [{ id: "", title: t("Самостоятельное обучение"), months: 1, price: SITE_INFO.selfPriceFallback }];
  const cheapest = sitePlans.reduce((a, b) => (b.price < a.price ? b : a));
  const minPrice = cheapest.price;
  // цена и кнопка на первом экране ведут на покупку: сразу на оформление с самым дешёвым тарифом
  const buyHref = cheapest.id ? `/register?plan=${cheapest.id}` : "/register";
  const heroSite = stats
    ? lang === "kk"
      ? t("На сайте {a} тем, {b} задач и пробные тесты — с проверкой ответа и разборами.", { a: nf(stats.topics), b: nf(stats.tasks) })
      : `На сайте ${nf(stats.topics)} ${ruPlural(stats.topics, "тема", "темы", "тем")}, ${nf(stats.tasks)} ${ruPlural(stats.tasks, "задача", "задачи", "задач")} и пробные тесты — с проверкой ответа и разборами.`
    : t("На сайте — теория, задачи и пробные тесты с проверкой ответа и разборами.");
  const lessonsLine = t("Группа {g} учеников, {n} раза в неделю по {h} часа.", { g: LESSONS.group, n: LESSONS.perWeek, h: LESSONS.hours });
  const address = lang === "kk" ? LESSONS.address.kk : LESSONS.address.ru;
  // плавно к тарифам (без рывка для тех, кто отключил анимацию в системе)
  const goTo = (id: string) => (e: React.MouseEvent) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", `#${id}`);
  };
  const coachName = lang === "kk" ? COACH.name.kk : COACH.name.ru;
  const years = SITE_INFO.yearsTo - SITE_INFO.yearsFrom;
  const today = new Date().toISOString().slice(0, 10);
  // «…, 1 месяц» в названии тарифа не нужно: рядом и так «в месяц»
  const planTitle = (s: string) => s.replace(/,\s*1\s*(месяц|ай)$/i, "").replace(/\s*\+\s*/g, " + ");
  const allOpen = EXAMS.every((e) => today >= e.applyFrom && today <= e.countdown);

  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <header className={styles.top}>
          <span className={styles.brand}>AlMath</span>
          <div className={styles.topRight}>
            <LangSwitch />
            <a className={styles.pricesLink} href="#prices" onClick={goTo("prices")}>{t("Цены")}</a>
            <button type="button" className={styles.loginBtn} onClick={openLogin}>{t("Войти")}</button>
          </div>
        </header>

        {/* 1. первый экран: что предлагаем, кто ведёт, два действия */}
        <div className={styles.hero}>
          <section className={styles.intro}>
            <h1 className={styles.title}>{t("Подготовка к поступлению в БИЛ, НИШ и РФМШ")}</h1>
            <p className={styles.offer}>
              {t("Для учеников {g} классов.", { g: SITE_INFO.grades })} {heroSite} {t("Ребёнок занимается сам, в своём темпе.")}
            </p>
            <p className={styles.heroPrice}>
              {canRegister
                ? <Link href={buyHref}>{t("от {p} ₸ в месяц", { p: nf(minPrice) })}</Link>
                : <a href={wa(t("Здравствуйте! Хочу купить доступ к сайту: {p}.", { p: cheapest.title }))} target="_blank" rel="noopener noreferrer">{t("от {p} ₸ в месяц", { p: nf(minPrice) })}</a>}
            </p>
            <div className={styles.heroActions}>
              {canRegister
                ? <Link className={styles.buttonLink} href={buyHref}>{t("Купить доступ к сайту")}</Link>
                : <a className={styles.buttonLink} href={wa(t("Здравствуйте! Хочу купить доступ к сайту: {p}.", { p: cheapest.title }))} target="_blank" rel="noopener noreferrer"><WaIcon />{t("Купить доступ к сайту")}</a>}
              <a className={styles.buttonGhostLink} href="#demo" onClick={goTo("demo")}>{t("Посмотреть сайт бесплатно")}</a>
            </div>
            <p className={styles.note}>{t("Нужен тренер?")} <a className={styles.inlineLink} href="#coach" onClick={goTo("coach")}>{t("Группы в Астане и онлайн")}</a></p>
            <p className={styles.note}>{t("Уже учитесь?")} <button type="button" className={styles.inlineLink} onClick={openLogin}>{t("Войти в кабинет")}</button></p>
          </section>

          <aside className={styles.coach} aria-label={t("О тренере")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.coachPhoto} src={COACH.photo} alt={t("Тренер {name}", { name: coachName })} width={96} height={96} />
            <div className={styles.coachText}>
              <h2 className={styles.coachName}>{t("{name}, тренер", { name: coachName })}</h2>
              <p className={styles.coachRole}>{t("{n} лет работал в БИЛ ({a}–{b})", { n: years, a: SITE_INFO.yearsFrom, b: SITE_INFO.yearsTo })}</p>
            </div>
            {COACH.admittedPercent !== null && (
              <p className={styles.coachStat}><b>{COACH.admittedPercent}%</b> {t("учеников поступили в НИШ и БИЛ")}</p>
            )}
          </aside>
        </div>

        {/* 2. даты */}
        <section className={styles.block} aria-labelledby="dates-h">
          <h2 id="dates-h" className={styles.blockTitle}>{t("Даты экзаменов · поступление {y}", { y: ADMISSION_YEAR })}</h2>
          {allOpen && <p className={styles.groupNote}><span className={styles.openTag}>{t("Регистрация открыта")}</span> {t("на все три экзамена.")}</p>}
          <ul className={styles.dates}>
            {EXAMS.map((e) => {
              const open = today >= e.applyFrom && today <= e.countdown;
              return (
                <li key={e.key}>
                  <h3>{t(e.title)}</h3>
                  <p className={styles.date}>{lang === "kk" ? e.exam.kk : e.exam.ru}</p>
                  <p className={styles.dateApply}>
                    {open && !allOpen && <span className={styles.openTag}>{t("Регистрация открыта")}</span>}
                    {open ? t("с {d}", { d: lang === "kk" ? e.apply.kk.replace(/ бастап$/, "") : e.apply.ru.replace(/^(с|со) /, "") }) : t("Регистрация: {d}", { d: lang === "kk" ? e.apply.kk : e.apply.ru })}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>

        {/* 2б. отзывы — перед ценами */}
        {REVIEWS.length > 0 && (
          <section className={styles.block} aria-labelledby="reviews-h">
            <h2 id="reviews-h" className={styles.blockTitle}>{t("Отзывы родителей")}</h2>
            <p className={styles.groupNote}>{t("Из 2ГИС. Длинные отзывы сокращены.")}</p>
            <ul className={styles.reviews}>
              {REVIEWS.map((r) => (
                <li key={r.author}>
                  <figure className={styles.review}>
                    <blockquote lang={r.lang}>{r.text}{r.cut ? " …" : ""}</blockquote>
                    <figcaption><b>{r.author}</b> · {lang === "kk" ? r.date.kk : r.date.ru}</figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 3. цены: занятия с тренером / только сайт */}
        <section id="prices" className={`${styles.block} ${styles.anchor}`} aria-labelledby="price-h">
          <h2 id="price-h" className={styles.blockTitle}>{t("Форматы и цены")}</h2>

          <h3 className={styles.group}>{t("Самостоятельно на сайте")}</h3>
          <p className={styles.groupNote}>{t("Теория, задачи и пробные тесты с ответами и разборами — ученик занимается сам, в своём темпе.")}</p>
          <ul className={styles.cards}>
            {sitePlans.map((p) => (
              <li key={p.id || "self"}>
                <h4>{planTitle(p.title)}</h4>
                <p className={styles.price}>{nf(p.price)} ₸ <small>{p.months === 1 ? t("в месяц") : t("за {m} мес.", { m: p.months })}</small></p>
                <p className={styles.cardText}>{/тренер/i.test(p.title) ? t("Доступ к сайту и 1 час в неделю занятий с тренером.") : t("Доступ к сайту без занятий с тренером.")}</p>
                {canRegister
                  ? <Link className={`${styles.cardBtn} ${styles.cardBtnMain}`} href={p.id ? `/register?plan=${p.id}` : "/register"}>{t("Купить доступ")}</Link>
                  : <a className={`${styles.cardBtn} ${styles.cardBtnMain}`} href={wa(t("Здравствуйте! Хочу купить доступ к сайту: {p}.", { p: p.title }))} target="_blank" rel="noopener noreferrer"><WaIcon />{t("Купить доступ")}</a>}
              </li>
            ))}
          </ul>

          <h3 id="coach" className={`${styles.group} ${styles.anchor}`}>{t("Занятия с тренером")}</h3>
          <p className={styles.groupNote}>{lessonsLine} {t("Доступ к сайту входит в стоимость.")}</p>
          <ul className={styles.rows}>
            <li>
              <div className={styles.rowMain}><h4>{t("Офлайн")}</h4><p className={styles.cardText}>{t("Адрес: {a}", { a: address })}</p></div>
              <p className={styles.rowPrice}>{nf(SITE_INFO.offlinePrice)} ₸ <small>{t("в месяц")}</small></p>
            </li>
            <li>
              <div className={styles.rowMain}><h4>{t("Онлайн")}</h4><p className={styles.cardText}>{t("Те же занятия по видеосвязи, из дома.")}</p></div>
              <p className={styles.rowPrice}>{nf(SITE_INFO.onlinePrice)} ₸ <small>{t("в месяц")}</small></p>
            </li>
          </ul>
          <div className={styles.groupCta}>
            <a className={styles.buttonGhostLink} href={wa(t("Здравствуйте! Хочу записаться на занятия."))} target="_blank" rel="noopener noreferrer"><WaIcon />{t("Записаться в WhatsApp")}</a>
            <span className={styles.note}>{t("Напишите, какой формат удобнее, — ответим и подберём группу.")}</span>
          </div>
        </section>

        {/* 4. демо */}
        <section id="demo" className={`${styles.block} ${styles.demo} ${styles.anchor}`} aria-labelledby="demo-h">
          <div className={styles.demoText}>
            <h2 id="demo-h" className={styles.blockTitle}>{t("Посмотрите сайт изнутри")}</h2>
            <p className={styles.blockText}>
              {siteLine && <>{siteLine} </>}
              {t("В демо по каждому предмету открыты одна тема с объяснением, задачи к ней и один тест. Регистрация не нужна.")}
            </p>
            <button type="button" className={styles.buttonLink} onClick={demo} disabled={busy}>{busy ? t("Входим…") : t("Открыть демо-кабинет")}</button>
            <p className={styles.note}>{t("Откроется кабинет ученика — так его видит ребёнок.")}</p>
          </div>
          <figure className={styles.shot}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/demo-task.png" alt={t("Задача в кабинете ученика: условие, поле для ответа и кнопка «Проверить»")} width={652} height={296} loading="lazy" />
          </figure>
        </section>

        {/* 5. запись */}
        <section className={`${styles.block} ${styles.contact}`} aria-labelledby="contact-h">
          <h2 id="contact-h" className={styles.blockTitle}>{t("Записаться или задать вопрос")}</h2>
          <p className={styles.phone}><a href={`tel:${SITE_INFO.phone}`}>{SITE_INFO.phoneView}</a></p>
          <div className={styles.actions}>
            <a className={styles.buttonLink} href={wa(t("Здравствуйте! Хочу записаться на занятия."))} target="_blank" rel="noopener noreferrer"><WaIcon />{t("Написать в WhatsApp")}</a>
            <a className={styles.buttonGhostLink} href={`tel:${SITE_INFO.phone}`}>{t("Позвонить")}</a>
          </div>
        </section>

        <footer className={styles.footer}>
          <span>© AlMath</span>
        </footer>
      </div>

      {/* вход для учеников */}
      <dialog ref={dialog} className={styles.dialog} aria-labelledby="login-h" onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}>
        <div className={styles.sheet}>
          <button type="button" className={styles.close} onClick={() => dialog.current?.close()} aria-label={t("Закрыть")}>×</button>
          <h2 id="login-h" className={styles.formTitle}>{t("Вход для учеников")}</h2>
          <p className={styles.lead}>{canRegister ? t("Введите логин и пароль от вашего аккаунта.") : t("Логин и пароль выдаёт администратор.")}</p>
          {notice && <p className={styles.notice} role="status">{notice}</p>}
          <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
            <label className={styles.field}>
              <span>{t("Логин")}</span>
              <input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoCapitalize="none" autoFocus />
            </label>
            <label className={styles.field}>
              <span>{t("Пароль")}</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </label>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <button className={styles.button} type="submit" disabled={busy}>{busy ? t("Входим…") : t("Войти в кабинет")}</button>
          </form>
          <p className={styles.altLink}>{t("Забыли логин или пароль?")} <a href={`https://wa.me/${SUPPORT_WHATSAPP.phone}?text=${encodeURIComponent(t("Здравствуйте! Не могу войти в кабинет."))}`} target="_blank" rel="noopener noreferrer">{t("Напишите в поддержку")}</a></p>
          {canRegister && <p className={styles.altLink}>{t("Ещё нет доступа?")} <Link href="/register">{t("Купить доступ")}</Link></p>}
        </div>
      </dialog>
      <SupportButton variant="enroll" />
    </main>
  );
}

const WaIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.2.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" />
  </svg>
);
