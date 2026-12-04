"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLang, useT } from "@/lib/i18n/client";
import ui from "@/components/student/ui.module.css";
import styles from "./messages.module.css";

type Msg = { id: string; fromStudent: boolean; body: string; link: string | null; createdAt: string; readAt: string | null };

/** Переписка ученика с преподавателем; новые ответы подтягиваются раз в 15 секунд. */
export function StudentChat({ demo }: { demo: boolean }) {
  const t = useT();
  const lang = useLang();
  const [items, setItems] = useState<Msg[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const count = useRef(0);

  const load = useCallback(async () => {
    const r = await fetch("/api/messages").catch(() => null);
    if (!r?.ok) return;
    const d = await r.json();
    setItems(d.items);
  }, []);
  useEffect(() => { void load(); const id = setInterval(load, 15_000); return () => clearInterval(id); }, [load]);
  useEffect(() => {
    if (items && items.length !== count.current) { count.current = items.length; endRef.current?.scrollIntoView({ block: "end" }); }
  }, [items]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || t("Не получилось отправить, попробуйте ещё раз"));
      setText("");
      await load();
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }

  const time = (iso: string) => new Date(iso).toLocaleString(lang === "kk" ? "kk-KZ" : "ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <>
      {items === null ? <p className={styles.empty}>{t("Загрузка…")}</p> : items.length === 0 ? (
        <p className={ui.callout}>{t("Сообщений пока нет. Напишите, если что-то непонятно в теме или задаче, — преподаватель ответит здесь.")}</p>
      ) : (
        <ul className={styles.thread}>
          {items.map((m) => (
            <li key={m.id} className={`${styles.msg} ${m.fromStudent ? styles.mine : styles.theirs}`}>
              {!m.fromStudent && <span className={styles.who}>{t("Преподаватель")}</span>}
              {m.body}
              {m.link && <><br /><Link href={m.link} className={styles.link}>{t("Открыть")} →</Link></>}
              <span className={styles.meta}>{time(m.createdAt)}{m.fromStudent && (m.readAt ? ` · ${t("прочитано")}` : ` · ${t("отправлено")}`)}</span>
            </li>
          ))}
        </ul>
      )}
      <div ref={endRef} />
      {demo ? (
        <p className={ui.callout}>{t("В демо-доступе писать преподавателю нельзя")}</p>
      ) : (
        <form className={styles.form} onSubmit={send}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={1} placeholder={t("Ваше сообщение преподавателю")} aria-label={t("Ваше сообщение преподавателю")}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void send(); }} />
          <button className={ui.btn} type="submit" disabled={busy || !text.trim()}>{busy ? "…" : t("Отправить")}</button>
        </form>
      )}
      {error && <p className={`${ui.feedback} ${ui.feedbackErr}`} role="alert">{error}</p>}
    </>
  );
}
