"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { LangSwitch } from "./LangSwitch";
import { LogoutButton } from "./LogoutButton";
import { ThemeToggle } from "./ThemeToggle";
import styles from "./profile-menu.module.css";

/** Меню «Профиль» в шапке: разделы аккаунта, язык, тема, выход. Закрывается по клику снаружи, Esc и при переходе. */
export function ProfileMenu({ login, student, paywall }: { login: string; student: boolean; paywall: boolean }) {
  const t = useT();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div className={styles.wrap} ref={ref}>
      <button type="button" className={styles.btn} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)}>
        <span className={styles.init} aria-hidden="true">{login.slice(0, 1)}</span>
        <span className={styles.label}>{t("Профиль")}</span>
        <span className={styles.caret} aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className={styles.menu}>
          <p className={styles.who}>{login}</p>
          <nav aria-label={t("Профиль")}>
            {student && <Link href="/account/help">{t("Мои задачи на разбор")}</Link>}
            {student && <Link href="/achievements">{t("Мои достижения")}</Link>}
            {student && <Link href="/account/profile">{t("Данные для родителей")}</Link>}
            {student && paywall && <Link href="/account/subscription">{t("Доступ и оплата")}</Link>}
            <Link href="/account/password">{t("Смена пароля")}</Link>
          </nav>
          <div className={styles.row}>
            <LangSwitch />
            <ThemeToggle className={styles.theme} />
          </div>
          <LogoutButton className={styles.logout} />
        </div>
      )}
    </div>
  );
}
