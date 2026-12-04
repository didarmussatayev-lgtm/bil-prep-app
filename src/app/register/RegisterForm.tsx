"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "../login/login.module.css";
import pay from "@/components/payments/pay.module.css";
import { useT } from "@/lib/i18n/client";
import { LangSwitch } from "@/components/auth/LangSwitch";
import { ParentFieldsInputs, emptyParentDraft, parentDraftReady } from "@/components/parents/ParentFieldsInputs";
import { SupportButton } from "@/components/support/SupportButton";

type Plan = { id: string; title: string; months: number; price: number };
const fmt = (n: number) => n.toLocaleString("ru-RU");

export function RegisterForm({ plans, initialPlan, phone, phoneView }: { plans: Plan[]; initialPlan?: string; phone: string; phoneView: string }) {
  const t = useT();
  const [planId, setPlanId] = useState(initialPlan ?? plans[0]?.id ?? "");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [parent, setParent] = useState(emptyParentDraft);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const plan = plans.find((p) => p.id === planId);

  async function copy() {
    try { await navigator.clipboard.writeText(phone); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* не поддерживается */ }
  }

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ login, password, planId: planId || undefined, ...parent }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? t("Не удалось отправить. Попробуйте ещё раз.")); setBusy(false); return; }
      window.location.assign(data.redirectTo ?? "/account/subscription");
    } catch {
      setError(t("Нет связи с сервером. Проверьте интернет и повторите."));
      setBusy(false);
    }
  }

  const ready = login.trim().length >= 3 && password.length >= 8 && !!plan && parentDraftReady(parent);

  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <header className={styles.top}>
          <Link href="/login" className={styles.brand} style={{ textDecoration: "none" }}>AlMath</Link>
          <LangSwitch />
        </header>
        <div className={styles.grid} style={{ minHeight: "auto" }}>
          <section className={styles.sheet} aria-labelledby="reg-h" style={{ justifySelf: "center", maxWidth: 480 }}>
            <h1 id="reg-h" className={styles.formTitle}>{t("Купить доступ")}</h1>

            {plans.length > 1 && (
              <div className={pay.plans} role="radiogroup" aria-label={t("Тариф")} style={{ marginBottom: 16 }}>
                {plans.map((p) => (
                  <label key={p.id} className={`${pay.plan} ${planId === p.id ? pay.planOn : ""}`}>
                    <input type="radio" name="plan" checked={planId === p.id} onChange={() => setPlanId(p.id)} />
                    <span className={pay.planTitle}>{p.title}</span>
                    <span className={pay.planPrice}>{fmt(p.price)} ₸</span>
                  </label>
                ))}
              </div>
            )}

            <ol className={pay.steps}>
              <li>
                {t("Переведите {n} ₸ в Kaspi на номер", { n: fmt(plan?.price ?? 0) })}{" "}
                <b className={pay.copyNum}>{phoneView}</b>{" "}
                <button type="button" className={pay.copyBtn} onClick={copy}>{copied ? t("Скопировано") : t("Скопировать")}</button>
              </li>
              <li>{t("Придумайте логин и пароль для входа и укажите логин в комментарии к переводу.")}</li>
              <li>{t("Нажмите «Я оплатил(а)». Мы проверим перевод и откроем доступ.")}</li>
            </ol>

            <label className={styles.field} style={{ marginTop: 18 }}>
              <span>{t("Логин")}</span>
              <input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoCapitalize="none" maxLength={32} />
            </label>
            <label className={styles.field}>
              <span>{t("Пароль")}</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ready && submit()} autoComplete="new-password" />
            </label>
            <p className={styles.lead} style={{ marginTop: -6 }}>{t("Логин: латиница и цифры, от 3 символов. Пароль: от 8 символов.")}</p>

            <h2 className={styles.formTitle} style={{ fontSize: "1.1rem", margin: "18px 0 6px" }}>{t("Данные для отчётов родителям")}</h2>
            <p className={styles.lead} style={{ marginTop: 0 }}>{t("Сюда будем присылать отчёт об успехах ученика за неделю.")}</p>
            <ParentFieldsInputs value={parent} onChange={setParent} fieldClass={styles.field} idPrefix="reg" />

            {error && <p className={styles.error} role="alert">{error}</p>}
            <button className={styles.button} onClick={submit} disabled={busy || !ready}>
              {busy ? t("Отправляем…") : t("Я оплатил(а)")}
            </button>
            <p className={styles.altLink}>{t("Уже есть аккаунт?")} <Link href="/login#login">{t("Войти")}</Link></p>
          </section>
        </div>
      </div>
      <SupportButton />
    </main>
  );
}
