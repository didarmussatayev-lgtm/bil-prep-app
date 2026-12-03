"use client";
import { useState } from "react";
import ui from "@/components/student/ui.module.css";
import { useT } from "@/lib/i18n/client";
import { ParentFieldsInputs, parentDraftReady, type ParentDraft } from "./ParentFieldsInputs";
import styles from "./parents.module.css";

/** Ученик (или родитель) заполняет данные для еженедельных отчётов. */
export function ProfileForm({ initial }: { initial: ParentDraft }) {
  const t = useT();
  const [v, setV] = useState(initial);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy"); setError("");
    try {
      const r = await fetch("/api/account/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d.error ?? t("Не удалось сохранить. Попробуйте ещё раз.")); setState("idle"); return; }
      setState("done");
    } catch {
      setError(t("Нет связи с сервером. Проверьте интернет и повторите.")); setState("idle");
    }
  }
  return (
    <form onSubmit={submit} className={styles.form}>
      <ParentFieldsInputs value={v} onChange={(x) => { setV(x); if (state === "done") setState("idle"); }} fieldClass={styles.field} idPrefix="me" />
      {error && <p role="alert" style={{ color: "var(--bad)" }}>{error}</p>}
      {state === "done" && <p role="status" style={{ color: "var(--ok)" }}>{t("Сохранено. Спасибо!")}</p>}
      <button type="submit" className={ui.btn} disabled={state === "busy" || !parentDraftReady(v)}>{state === "busy" ? t("Сохраняем…") : t("Сохранить")}</button>
    </form>
  );
}
