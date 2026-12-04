"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import styles from "./login.module.css";
import { useLang, useT } from "@/lib/i18n/client";
import { LangSwitch } from "@/components/auth/LangSwitch";
import { ADMISSION_YEAR, COACH, LESSONS, DEMO_LOGIN, DEMO_PASSWORD, EXAMS, SITE_INFO, SUPPORT_WHATSAPP } from "@/lib/site-info";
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
  const factLine = stats
    ? lang === "kk"
      ? t("{a} тем и {b} задач с проверкой ответа, пробные тесты по предметам.", { a: nf(stats.topics), b: nf(stats.tasks) })
      : `${nf(stats.topics)} ${ruPlural(stats.topics, "тема", "темы", "тем")} ${t("и")} ${nf(stats.tasks)} ${ruPlural(stats.tasks, "задача", "задачи", "задач")} ${t("с проверкой ответа, пробные тесты по предметам.")}`
    : t("Темы, задачи с проверкой ответа и пробные тесты по предметам.");
  const lessonsLine = t("Группа {g} учеников, {n} раза в неделю по {h} часа.", { g: LESSONS.group, n: LESSONS.perWeek, h: LESSONS.hours });
  // плавно к тарифам (без рывка для тех, кто отключил анимацию в системе)
  const goPrices = (e: React.MouseEvent) => {
    const el = document.getElementById("prices");
    if (!el) return;
    e.preventDefault();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", "#prices");
  };
  const coachName = lang === "kk" ? COACH.name.kk : COACH.name.ru;

  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <header className={styles.top}>
          <span className={styles.brand}>AlMath</span>
          <div className={styles.topRight}>
            <LangSwitch />
            <a className={styles.pricesLink} href="#prices" onClick={goPrices}>{t("Цены")}</a>
            <button type="button" className={styles.loginBtn} onClick={openLogin}>{t("Войти")}</button>
          </div>
        </header>

        {/* 1. первый экран */}
        <div className={styles.hero}>
          <section className={styles.intro} data-enter>
            <p className={styles.badge}>{t("Для учеников {g} классов", { g: SITE_INFO.grades })}</p>
            <h1 className={styles.title}>{t("Подготовка к поступлению в БИЛ, НИШ и РФМШ")}</h1>
            <p className={styles.fact}>{factLine}</p>
            <div className={styles.heroActions}>
              <button type="button" className={styles.buttonLink} onClick={demo} disabled={busy}>{t("Попробовать бесплатно")}</button>
              <a className={styles.buttonGhostLink} href={wa(t("Здравствуйте! Хочу записаться на занятия."))} target="_blank" rel="noopener noreferrer">{t("Записаться на занятия")}</a>
            </div>
            <p className={styles.note}>{t("Демо без оплаты: по одной теме, одному закреплению и одному тесту на каждый предмет.")}</p>
            <p className={styles.note}>{t("Уже учитесь?")} <button type="button" className={styles.inlineLink} onClick={openLogin}>{t("Войти в кабинет")}</button></p>
          </section>

          <aside className={styles.coach} data-enter aria-label={t("О тренере")}>
            <div className={styles.coachHead}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={styles.coachPhoto} src={COACH.photo} alt={t("Тренер {name}", { name: coachName })} width={112} height={112} />
              <div>
                <p className={styles.coachKicker}>{t("Тренер")}</p>
                <h2 className={styles.coachName}>{coachName}</h2>
                <p className={styles.coachRole}>{t("Работал в БИЛ в {a}–{b} годах", { a: SITE_INFO.yearsFrom, b: SITE_INFO.yearsTo })}</p>
              </div>
            </div>
            {COACH.admittedPercent !== null && (
              <div className={styles.coachStat}><b>{COACH.admittedPercent}%</b><span>{t("учеников поступили в НИШ и БИЛ")}</span></div>
            )}
            {COACH.reviews.map((r) => (
              <figure key={r.author} className={styles.review}><blockquote>«{r.text}»</blockquote><figcaption>{r.author}</figcaption></figure>
            ))}
          </aside>
        </div>

        {/* 2. даты */}
        <section className={styles.block} aria-labelledby="dates-h">
          <h2 id="dates-h" className={styles.blockTitle}>{t("Даты экзаменов · поступление {y}", { y: ADMISSION_YEAR })}</h2>
          <ul className={styles.cards}>
            {EXAMS.map((e) => (
              <li key={e.key}>
                <h3>{e.title}</h3>
                <p className={styles.date}>{lang === "kk" ? e.exam.kk : e.exam.ru}</p>
                <p className={styles.dateApply}>{t("Регистрация: {d}", { d: lang === "kk" ? e.apply.kk : e.apply.ru })}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* 3. демо */}
        <section className={`${styles.block} ${styles.demo}`} aria-labelledby="demo-h">
          <div>
            <h2 id="demo-h" className={styles.blockTitle}>{t("Попробовать бесплатно")}</h2>
            <p className={styles.blockText}>{t("Без регистрации и оплаты: откройте по одной теме, одному закреплению и одному тесту на каждый предмет — так же, как это видит ученик.")}</p>
          </div>
          <button type="button" className={styles.buttonLink} onClick={demo} disabled={busy}>{busy ? t("Входим…") : t("Открыть демо")}</button>
        </section>

        {/* 4. цены */}
        <section id="prices" className={`${styles.block} ${styles.anchor}`} aria-labelledby="price-h">
          <h2 id="price-h" className={styles.blockTitle}>{t("Форматы и цены")}</h2>
          <ul className={styles.cards}>
            <li><h3>{t("Офлайн")}</h3><p className={styles.price}>{nf(SITE_INFO.offlinePrice)} ₸ <small>{t("в месяц")}</small></p><ul className={styles.facts}><li>{lessonsLine}</li><li>{t("Адрес: {a}", { a: lang === "kk" ? LESSONS.address.kk : LESSONS.address.ru })}</li><li>{t("Доступ к сайту входит в стоимость.")}</li></ul><a className={styles.cardBtn} href={wa(t("Здравствуйте! Хочу записаться на офлайн-занятия."))} target="_blank" rel="noopener noreferrer">{t("Записаться")}</a></li>
            <li><h3>{t("Онлайн")}</h3><p className={styles.price}>{nf(SITE_INFO.onlinePrice)} ₸ <small>{t("в месяц")}</small></p><ul className={styles.facts}><li>{lessonsLine}</li><li>{t("Доступ к сайту входит в стоимость.")}</li></ul><a className={styles.cardBtn} href={wa(t("Здравствуйте! Хочу записаться на онлайн-занятия."))} target="_blank" rel="noopener noreferrer">{t("Записаться")}</a></li>
            {(plans.length ? plans : [{ id: "", title: t("Самостоятельное обучение"), months: 1, price: SITE_INFO.selfPriceFallback }]).map((p) => (
              <li key={p.id || "self"}>
                <h3>{p.title}</h3>
                <p className={styles.price}>{nf(p.price)} ₸ <small>{p.months === 1 ? t("в месяц") : t("за {m} мес.", { m: p.months })}</small></p>
                <p className={styles.cardText}>{t("Доступ к сайту: теория, задачи и тесты с ответами и разборами.")}</p>
                {canRegister
                  ? <Link className={styles.cardBtn} href={p.id ? `/register?plan=${p.id}` : "/register"}>{t("Купить доступ")}</Link>
                  : <a className={styles.cardBtn} href={wa(t("Здравствуйте! Хочу купить доступ к сайту: {p}.", { p: p.title }))} target="_blank" rel="noopener noreferrer">{t("Купить доступ")}</a>}
              </li>
            ))}
          </ul>
        </section>

        {/* 5. запись */}
        <section className={styles.block} aria-labelledby="contact-h">
          <h2 id="contact-h" className={styles.blockTitle}>{t("Записаться или задать вопрос")}</h2>
          <p className={styles.phone}><a href={`tel:${SITE_INFO.phone}`}>{SITE_INFO.phoneView}</a></p>
          <div className={styles.actions}>
            <a className={styles.buttonLink} href={`tel:${SITE_INFO.phone}`}>{t("Позвонить")}</a>
            <a className={styles.buttonGhostLink} href={wa(t("Здравствуйте! Хочу записаться на занятия."))} target="_blank" rel="noopener noreferrer">{t("Написать в WhatsApp")}</a>
          </div>
        </section>

        <footer className={styles.footer}>
          <span>© AlMath</span>
          <span>{t("Техподдержка для учеников (вход, оплата, ошибки на сайте) — WhatsApp")}{" "}
            <a href={`https://wa.me/${SUPPORT_WHATSAPP.phone}`} target="_blank" rel="noopener noreferrer">{SUPPORT_WHATSAPP.phoneView}</a></span>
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
            <button className={styles.button} type="submit" disabled={busy || !login || !password}>{busy ? t("Входим…") : t("Войти в кабинет")}</button>
          </form>
          {canRegister && <p className={styles.altLink}>{t("Нет аккаунта?")} <Link href="/register">{t("Создать аккаунт")}</Link></p>}
        </div>
      </dialog>
      <SupportButton variant="enroll" />
    </main>
  );
}
