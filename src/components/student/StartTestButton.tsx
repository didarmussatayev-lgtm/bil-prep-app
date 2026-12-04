"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/lib/i18n/client";
import ui from "./ui.module.css";

export function StartTestButton({
  subject,
  scope,
  sectionId,
  topicId,
  level,
  label,
  disabled,
  ghost = false,
}: {
  subject: string;
  scope: "topic" | "section" | "full" | "book";
  sectionId?: string;
  topicId?: string;
  level?: number; // для scope="book"
  label: string;
  disabled?: boolean;
  /** второстепенная кнопка (не зелёная) — когда на экране уже есть главное действие */
  ghost?: boolean;
}) {
  const router = useRouter();
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/tests/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, scope, sectionId, topicId, level }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? t("Не удалось начать тест"));
        setBusy(false);
        return;
      }
      router.push(`/bil/${subject}/test/${data.id}`);
    } catch {
      setError(t("Нет связи с сервером. Повторите позже."));
      setBusy(false);
    }
  }

  return (
    <div>
      <button className={ghost ? ui.btnGhost : ui.btn} onClick={start} disabled={disabled || busy}>
        {busy ? t("Готовим вопросы…") : label}
      </button>
      {error && <p className={ui.error} role="alert">{error}</p>}
    </div>
  );
}
