import Link from "next/link";
import { GamificationHost } from "@/components/student/GamificationHost";
import { ProfileMenu } from "@/components/auth/ProfileMenu";
import { paywallEnabled } from "@/lib/payments/config";
import { SessionWatcher } from "@/components/auth/SessionWatcher";
import { NoticeBell } from "@/components/notices/NoticeBell";
import { SupportButton } from "@/components/support/SupportButton";
import ui from "@/components/student/ui.module.css";
import { getT } from "@/lib/i18n/server";
import { requireSession } from "@/lib/auth/guards";

// Заменяет layout из шага 3: та же проверка сессии + оформление и шапка.
// ВАЖНО: layout не перерисовывается при переходах внутри него, поэтому каждая page.tsx
// сама вызывает requireUser().
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, expiresAt } = await requireSession();

  const t = await getT();
  return (
    <div className={ui.shell}>
      <header className={ui.header}>
        <Link href="/" className={ui.brand}>AlMath</Link>
        <div className={ui.headerRight}>
          <Link href="/search" className={`${ui.iconBtn} ${ui.navLink} ${ui.searchBtn}`} aria-label={t("Поиск тем")} title={t("Поиск тем")}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <span className={ui.navText}>{t("Поиск тем")}</span>
          </Link>
          {user.role === "student" && <NoticeBell />}
          {user.role === "student" && <GamificationHost />}
          <ProfileMenu login={user.login} student={user.role === "student"} paywall={paywallEnabled()} />
        </div>
      </header>
      <SessionWatcher expiresAt={expiresAt.toISOString()} />
      {children}
      {user.role === "student" && <SupportButton login={user.login} />}
    </div>
  );
}
