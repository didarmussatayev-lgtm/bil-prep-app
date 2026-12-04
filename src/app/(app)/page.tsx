import Link from "next/link";
import ui from "@/components/student/ui.module.css";
import h from "@/components/student/home.module.css";
import { getT } from "@/lib/i18n/server";
import { requireUser } from "@/lib/auth/guards";
import { unreadForStudent } from "@/lib/messages";
import { getSummary } from "@/lib/gamification/engine";
import { AccessBanner } from "@/components/payments/AccessBanner";
import { WeakPlaces } from "@/components/student/WeakPlaces";
import { AccessLine, CourseCards, ExamCard, HelpCard, LevelCard, ParentCard, TodayCard } from "@/components/student/HomeCards";

/**
 * Главная кабинета. Слева: «Сегодня» (следующая тема, цель дня, кнопка) → задачи на разбор → курсы.
 * Справа: срок ближайшего экзамена, уровень с серией и достижениями, напоминание о данных родителя, срок доступа.
 * Ссылки на остальные разделы — в шапке и меню «Профиль».
 */
export default async function HomePage() {
  const user = await requireUser();
  const t = await getT();
  const student = user.role === "student";
  const [summary, newMessages] = student ? await Promise.all([getSummary(user.id), unreadForStudent(user.id)]) : [null, 0];

  return (
    <main className={`${ui.container} ${ui.containerWide}`}>
      <h1 className={ui.srOnly}>{t("Главная")}</h1>
      {student && <AccessBanner userId={user.id} />}
      {newMessages > 0 && (
        <p className={ui.callout}>
          💬 {t("Преподаватель ответил вам: новых сообщений {n}.", { n: newMessages })} <Link href="/messages">{t("Открыть переписку")} →</Link>
        </p>
      )}
      <div className={ui.homeGrid}>
        <div className={ui.homeCol}>
          {summary && <div className={h.oToday}><TodayCard userId={user.id} summary={summary} /></div>}
          {student && <div className={h.oHelp}><HelpCard userId={user.id} /></div>}
          <div className={h.oCourses}><CourseCards userId={user.id} /></div>
          <div className={h.oWeak}><WeakPlaces userId={user.id} /></div>
        </div>
        {summary && (
          <div className={ui.homeCol}>
            <div className={h.oExam}><ExamCard summary={summary} /></div>
            <div className={h.oLevel}><LevelCard summary={summary} /></div>
            <div className={h.oParent}><ParentCard userId={user.id} /></div>
            <div className={h.oAccess}><AccessLine userId={user.id} /></div>
          </div>
        )}
      </div>
    </main>
  );
}
