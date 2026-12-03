"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/client";
import ui from "@/components/student/ui.module.css";
import styles from "./notices.module.css";

/** Колокольчик в шапке: число непрочитанных уведомлений. Шапка не перерисовывается при переходах, поэтому число берём с сервера на каждой смене страницы. */
export function NoticeBell() {
  const t = useT();
  const path = usePathname();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let off = false;
    fetch("/api/notices/unread").then((r) => (r.ok ? r.json() : null)).then((d) => { if (!off && d) setUnread(d.unread ?? 0); }).catch(() => {});
    return () => { off = true; };
  }, [path]);
  const label = unread > 0 ? t("Уведомления: новых {n}", { n: unread }) : t("Уведомления");
  return (
    <Link href="/notifications" className={`${ui.iconBtn} ${styles.bell}`} aria-label={label} title={label}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" />
      </svg>
      {unread > 0 && <span className={styles.dot} aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
    </Link>
  );
}
