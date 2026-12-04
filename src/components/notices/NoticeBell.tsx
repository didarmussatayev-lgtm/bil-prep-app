"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/client";
import ui from "@/components/student/ui.module.css";
import styles from "./notices.module.css";

/**
 * Шапка ученика: чат с преподавателем и колокольчик уведомлений, у каждого — число непрочитанного.
 * Шапка не перерисовывается при переходах, поэтому числа берём с сервера на каждой смене страницы (и раз в минуту).
 */
export function NoticeBell() {
  const t = useT();
  const path = usePathname();
  const [n, setN] = useState({ unread: 0, messages: 0 });
  useEffect(() => {
    let off = false;
    const load = () => fetch("/api/notices/unread").then((r) => (r.ok ? r.json() : null)).then((d) => { if (!off && d) setN({ unread: d.unread ?? 0, messages: d.messages ?? 0 }); }).catch(() => {});
    void load();
    const timer = setInterval(load, 60_000);
    return () => { off = true; clearInterval(timer); };
  }, [path]);
  const chatLabel = n.messages > 0 ? t("Сообщения: новых {n}", { n: n.messages }) : t("Сообщения преподавателю");
  const bellLabel = n.unread > 0 ? t("Уведомления: новых {n}", { n: n.unread }) : t("Уведомления");
  const badge = (v: number) => v > 0 && <span className={styles.dot} aria-hidden="true">{v > 9 ? "9+" : v}</span>;
  return (
    <>
      <Link href="/messages" className={`${ui.iconBtn} ${ui.navLink} ${styles.bell}`} aria-label={chatLabel} title={chatLabel}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.7A8 8 0 1 1 21 12z" />
        </svg>
        <span className={ui.navText}>{t("Спросить учителя")}</span>
        {badge(n.messages)}
      </Link>
      <Link href="/notifications" className={`${ui.iconBtn} ${ui.navLink} ${styles.bell}`} aria-label={bellLabel} title={bellLabel}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        <span className={ui.navText}>{t("Уведомления")}</span>
        {badge(n.unread)}
      </Link>
    </>
  );
}
