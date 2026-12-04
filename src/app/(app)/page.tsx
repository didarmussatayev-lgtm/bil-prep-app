import Link from "next/link";
import ui from "@/components/student/ui.module.css";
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
          {summary && <TodayCard userId={user.id} summary={summary} />}
          {student && <HelpCard userId={user.id} />}
          <CourseCards userId={user.id} />
          <WeakPlaces userId={user.id} />
        </div>
        {summary && (
          <div className={ui.homeCol}>
            <ExamCard summary={summary} />
            <LevelCard summary={summary} />
            <ParentCard userId={user.id} />
            <AccessLine userId={user.id} />
          </div>
        )}
      </div>
    </main>
  );
}
