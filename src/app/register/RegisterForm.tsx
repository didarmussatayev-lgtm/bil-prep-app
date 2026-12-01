"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "../login/login.module.css";
import { useT } from "@/lib/i18n/client";
import { LangSwitch } from "@/components/auth/LangSwitch";

export function RegisterForm() {
  const t = useT();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ login, password }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? t("Не удалось создать аккаунт. Попробуйте ещё раз.")); setBusy(false); return; }
      window.location.assign(data.redirectTo ?? "/account/subscription");
    } catch {
      setError(t("Нет связи с сервером. Проверьте интернет и повторите."));
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <header className={styles.top}>
          <Link href="/login" className={styles.brand} style={{ textDecoration: "none" }}>AlMath</Link>
          <LangSwitch />
        </header>
        <div className={styles.grid} style={{ minHeight: "auto" }}>
          <section className={styles.sheet} aria-labelledby="reg-h" style={{ justifySelf: "center" }}>
            <h1 id="reg-h" className={styles.formTitle}>{t("Создать аккаунт")}</h1>
            <p className={styles.lead}>{t("После создания аккаунта выберите тариф и оплатите доступ.")}</p>

            <label className={styles.field}>
              <span>{t("Логин")}</span>
              <input value={login} onChange={(e) => setLogin(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} autoComplete="username" autoCapitalize="none" autoFocus maxLength={32} />
            </label>
            <label className={styles.field}>
              <span>{t("Пароль")}</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} autoComplete="new-password" />
            </label>
            <p className={styles.lead} style={{ marginTop: -6 }}>{t("Логин: латиница и цифры, от 3 символов. Пароль: от 8 символов.")}</p>

            {error && <p className={styles.error} role="alert">{error}</p>}
            <button className={styles.button} onClick={submit} disabled={busy || login.trim().length < 3 || password.length < 8}>
              {busy ? t("Создаём…") : t("Создать аккаунт")}
            </button>
            <p className={styles.altLink}>{t("Уже есть аккаунт?")} <Link href="/login">{t("Войти")}</Link></p>
          </section>
        </div>
      </div>
    </main>
  );
}
