"use client";
import { usePathname } from "next/navigation";
import { SITE_INFO, SUPPORT_WHATSAPP } from "@/lib/site-info";
import { useT } from "@/lib/i18n/client";
import styles from "./support.module.css";

/**
 * Кнопка «Поддержка»: открывает WhatsApp владельца с готовым приветствием.
 * variant="enroll" — для новых посетителей на главной странице: «Задать вопрос» на номер записи (а не техподдержки).
 */
export function SupportButton({ login, variant = "support" }: { login?: string; variant?: "support" | "enroll" }) {
  const t = useT();
  const path = usePathname() ?? "";
  // во время решения (закрепление, тест) кнопку не показываем — отвлекает и закрывает панель номеров;
  // в чате внизу поле ввода — кнопку поднимаем над ним
  const solving = /\/(practice|test)\/[^/]+$/.test(path);
  const raised = path === "/messages";
  const text = login ? t("Здравствуйте! Мой логин на AlMath: {login}. Вопрос:", { login }) : t("Здравствуйте! У меня вопрос по AlMath.");
  const href = `https://wa.me/${SUPPORT_WHATSAPP.phone}?text=${encodeURIComponent(text)}`;
  if (solving && variant === "support") return null;
  if (variant === "enroll") {
    const enroll = `https://wa.me/${SITE_INFO.phone.replace("+", "")}?text=${encodeURIComponent(t("Здравствуйте! Хочу узнать о подготовке."))}`;
    return (
      <a className={styles.fab} href={enroll} target="_blank" rel="noopener noreferrer" aria-label={t("Задать вопрос в WhatsApp")} title={`WhatsApp ${SITE_INFO.phoneView}`}>
        <WaIcon />
        <span className={styles.label}>{t("Задать вопрос")}</span>
      </a>
    );
  }
  return (
    <a className={`${styles.fab} ${raised ? styles.raised : ""}`} href={href} target="_blank" rel="noopener noreferrer"
      aria-label={t("Написать в поддержку в WhatsApp")} title={`${t("Поддержка")}: WhatsApp ${SUPPORT_WHATSAPP.phoneView}`}>
      <WaIcon />
      <span className={styles.label}>{t("Поддержка")}</span>
    </a>
  );
}

const WaIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.2.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" />
  </svg>
);
