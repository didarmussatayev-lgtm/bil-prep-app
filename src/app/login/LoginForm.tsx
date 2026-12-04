"use client";

import { useState } from "react";
import { useLang } from "@/lib/i18n/client";
import Link from "next/link";
import styles from "./login.module.css";
import { useT } from "@/lib/i18n/client";
import { LangSwitch } from "@/components/auth/LangSwitch";
import { DEMO_LOGIN, DEMO_PASSWORD, EXAMS, SITE_INFO, SUPPORT_WHATSAPP } from "@/lib/site-info";
import { SupportButton } from "@/components/support/SupportButton";

type PlanCard = { id: string; title: string; months: number; price: number };

export function LoginForm({ notice, stats, plans = [], canRegister }: { notice?: string; stats?: { topics: number; tasks: number } | null; plans?: PlanCard[]; canRegister?: boolean }) {
  const t = useT();
  const lang = useLang();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(creds?: { login: string; password: string }) {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(creds ?? { login, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? t("Не удалось войти. Попробуйте ещё раз."));
        setBusy(false);
        return;
      }
      window.location.assign(data.redirectTo ?? "/");
    } catch {
      setError(t("Нет связи с сервером. Проверьте интернет и повторите."));
      setBusy(false);
    }
  }

  const nf = (n: number) => n.toLocaleString("ru-RU");

  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <header className={styles.top}>
          <span className={styles.brand}>AlMath</span>
          <LangSwitch />
        </header>

        <div className={styles.grid}>
          <section className={styles.intro} data-enter>
            <h1 className={styles.title}>{t("Подготовка к поступлению в БИЛ и НИШ")}</h1>
            <p className={styles.fact}>
              {stats
                ? t("{a} тем и {b} задач с проверкой ответа, пробные тесты по предметам.", { a: nf(stats.topics), b: nf(stats.tasks) })
                : t("Темы, задачи с проверкой ответа и пробные тесты по предметам.")}
            </p>
          </section>

          <section className={styles.sheet} data-enter aria-labelledby="login-h">
            <h2 id="login-h" className={styles.formTitle}>{t("Вход для учеников")}</h2>
            <p className={styles.lead}>{canRegister ? t("Введите логин и пароль от вашего аккаунта.") : t("Логин и пароль выдаёт администратор.")}</p>

            {notice && <p className={styles.notice} role="status">{notice}</p>}

            {/* без <form>: отправка по кнопке и по Enter в полях */}
            <label className={styles.field}>
              <span>{t("Логин")}</span>
              <input
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                autoComplete="username"
                autoCapitalize="none"
                autoFocus
              />
            </label>

            <label className={styles.field}>
              <span>{t("Пароль")}</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                autoComplete="current-password"
              />
            </label>

            {error && <p className={styles.error} role="alert">{error}</p>}

            <button className={styles.button} onClick={() => submit()} disabled={busy || !login || !password}>
              {busy ? t("Входим…") : t("Войти в кабинет")}
            </button>
            {canRegister && <p className={styles.altLink}>{t("Нет аккаунта?")} <Link href="/register">{t("Создать аккаунт")}</Link></p>}
          </section>
        </div>

        <section className={styles.block} aria-labelledby="res-h">
          <h2 id="res-h" className={styles.blockTitle}>{t("О тренере")}</h2>
          <ul className={styles.facts}>
            <li className={styles.factWide}>
              <b>{SITE_INFO.yearsFrom}–{SITE_INFO.yearsTo}</b>
              <span>{t("годы работы тренера в БИЛ")}</span>
              <i className={styles.factBar} aria-hidden="true"><u style={{ width: "100%" }} /></i>
            </li>
          </ul>
        </section>

        <section className={styles.block} aria-labelledby="dates-h">
          <h2 id="dates-h" className={styles.blockTitle}>{t("Даты регистрации и экзаменов")}</h2>
          <ul className={styles.prices}>
            {EXAMS.map((e) => (
              <li key={e.key}>
                <h3>{e.title}</h3>
                <p className={styles.price}>{lang === "kk" ? e.exam.kk : e.exam.ru}</p>
                <p>{t("Экзамен")}</p>
                <p className={styles.dateApply}>{t("Регистрация: {d}", { d: lang === "kk" ? e.apply.kk : e.apply.ru })}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.block} aria-labelledby="price-h">
          <h2 id="price-h" className={styles.blockTitle}>{t("Форматы и цены")}</h2>
          <ul className={styles.prices}>
            <li><h3>{t("Офлайн")}</h3><p className={styles.price}>{nf(SITE_INFO.offlinePrice)} ₸ <small>{t("в месяц")}</small></p><p>{t("Занятия с преподавателем очно.")}</p><a className={styles.cardBtn} href={`https://wa.me/${SITE_INFO.phone.replace("+", "")}?text=${encodeURIComponent(t("Здравствуйте! Хочу записаться на офлайн-занятия."))}`} target="_blank" rel="noopener noreferrer">{t("Записаться")}</a></li>
            <li><h3>{t("Онлайн")}</h3><p className={styles.price}>{nf(SITE_INFO.onlinePrice)} ₸ <small>{t("в месяц")}</small></p><p>{t("Занятия с преподавателем онлайн.")}</p><a className={styles.cardBtn} href={`https://wa.me/${SITE_INFO.phone.replace("+", "")}?text=${encodeURIComponent(t("Здравствуйте! Хочу записаться на онлайн-занятия."))}`} target="_blank" rel="noopener noreferrer">{t("Записаться")}</a></li>
            {(plans.length ? plans : [{ id: "", title: t("Самостоятельное обучение"), months: 1, price: SITE_INFO.selfPriceFallback }]).map((p) => (
              <li key={p.id || "self"}>
                <h3>{p.title}</h3>
                <p className={styles.price}>{nf(p.price)} ₸ <small>{p.months === 1 ? t("в месяц") : t("за {m} мес.", { m: p.months })}</small></p>
                <p>{t("Доступ к сайту: теория, задачи и тесты с правильными решениями и ответами.")}</p>
                {canRegister
                  ? <Link className={styles.cardBtnPrimary} href={p.id ? `/register?plan=${p.id}` : "/register"}>{t("Купить доступ")}</Link>
                  : <a className={styles.cardBtnPrimary} href={`https://wa.me/${SITE_INFO.phone.replace("+", "")}?text=${encodeURIComponent(t("Здравствуйте! Хочу купить доступ к сайту: {p}.", { p: p.title }))}`} target="_blank" rel="noopener noreferrer">{t("Купить доступ")}</a>}
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.block} aria-labelledby="demo-h">
          <h2 id="demo-h" className={styles.blockTitle}>{t("Попробовать бесплатно")}</h2>
          <p className={styles.blockText}>{t("Демо-доступ: по одной теме, одному закреплению и одному тесту на каждый предмет.")}</p>
          <p className={styles.demoCreds}>{t("Логин")}: <b>{DEMO_LOGIN}</b> · {t("Пароль")}: <b>{DEMO_PASSWORD}</b></p>
          <button className={styles.buttonGhost} onClick={() => submit({ login: DEMO_LOGIN, password: DEMO_PASSWORD })} disabled={busy}>{t("Войти в демо")}</button>
        </section>

        <section className={styles.block} aria-labelledby="contact-h">
          <h2 id="contact-h" className={styles.blockTitle}>{t("Записаться и задать вопрос")}</h2>
          <p className={styles.phone}><a href={`tel:${SITE_INFO.phone}`}>{SITE_INFO.phoneView}</a></p>
          <div className={styles.actions}>
            <a className={styles.buttonLink} href={`tel:${SITE_INFO.phone}`}>{t("Позвонить")}</a>
            <a className={styles.buttonGhostLink} href={`https://wa.me/${SITE_INFO.phone.replace("+", "")}`} target="_blank" rel="noopener noreferrer">{t("Написать в WhatsApp")}</a>
          </div>
          <p className={styles.lead} style={{ marginTop: 12 }}>
            {t("Техподдержка (вход, оплата, ошибки на сайте) — WhatsApp")}{" "}
            <a href={`https://wa.me/${SUPPORT_WHATSAPP.phone}`} target="_blank" rel="noopener noreferrer">{SUPPORT_WHATSAPP.phoneView}</a>
          </p>
        </section>
      </div>
      <SupportButton />
    </main>
  );
}
