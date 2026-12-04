import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { unreadForStudent } from "@/lib/messages";
import { ProgressBar } from "@/components/student/ProgressBar";
import ui from "@/components/student/ui.module.css";
import { getT } from "@/lib/i18n/server";
import { requireUser } from "@/lib/auth/guards";
import { GamiSummary } from "@/components/student/GamiSummary";
import { AccessBanner } from "@/components/payments/AccessBanner";
import { ParentDataBanner } from "@/components/parents/ParentDataBanner";
import { ContinueCard } from "@/components/student/ContinueCard";
import { paywallEnabled } from "@/lib/payments/config";
import { WeakPlaces } from "@/components/student/WeakPlaces";
import { getCourseTree, getOverallProgress, listSubjects } from "@/lib/student/progress";
import { NIS_SUBJECTS } from "@/lib/student/nav";

export default async function HomePage() {
  const user = await requireUser();
  const t = await getT();
  const p = await getOverallProgress(user.id);
  // «5 класс» — отдельная кнопка рядом с «Подготовкой в БИЛ»; показываем, только если ученику открыты его материалы
  const grade5 = (await listSubjects()).find((s) => s.slug === "grade5");
  const hasGrade5 = grade5 ? (await getCourseTree(grade5.id, user.id)).length > 0 : false;
  // «Подготовка в НИШ» — третья кнопка; тоже только если ученику открыт хотя бы один её предмет
  const nisSubjects = (await listSubjects()).filter((s) => NIS_SUBJECTS.includes(s.slug));
  const hasNis = (await Promise.all(nisSubjects.map(async (s) => (await getCourseTree(s.id, user.id)).length > 0))).some(Boolean);

  const openHelp = user.role === "student" ? await prisma.helpRequest.count({ where: { userId: user.id, status: "open" } }) : 0;
  const newMessages = user.role === "student" ? await unreadForStudent(user.id) : 0;

  return (
    <main className={`${ui.container} ${ui.containerWide}`}>
      <h1 className={ui.h1}>{t("Ваш прогресс")}</h1>

      {user.role === "student" && <ParentDataBanner userId={user.id} />}
      {user.role === "student" && <AccessBanner userId={user.id} />}
      {user.role === "student" && <ContinueCard userId={user.id} />}
      {newMessages > 0 && (
        <p className={ui.callout}>
          💬 {t("Преподаватель ответил вам: новых сообщений {n}.", { n: newMessages })}{" "}
          <Link href="/messages">{t("Открыть переписку")} →</Link>
        </p>
      )}
      {openHelp > 0 && (
        <p className={ui.callout}>
          🙋 {t("Задачи на разбор: {n}. Вернитесь к ним сами или обсудите с преподавателем на занятии.", { n: openHelp })}{" "}
          <Link href="/account/help">{t("Мои задачи на разбор")} →</Link>
        </p>
      )}

      {/* на компьютере — две колонки: слева прогресс и предметы, справа экзамены, серия и уровень */}
      <div className={ui.homeGrid}>
      <div className={ui.homeCol}>
      {p.topics === 0 ? (
        <p className={ui.callout}>{t("Учебные материалы пока не добавлены. Загляните позже.")}</p>
      ) : (
        <section className={ui.progressBlock} aria-label={t("Общий прогресс курса")}>
          <div className={ui.progressHead}>
            <span className={ui.bigPercent}>{p.percent}%</span>
            <span>{t("курса пройдено")}</span>
          </div>
          <ProgressBar value={p.percent} label={t("Общий прогресс курса")} />
          <p className={ui.muted}>
            {t("Изучено тем: {a} из {b}. Решено задач: {c} из {d}.", { a: p.learned, b: p.topics, c: p.solved, d: p.tasks })}
          </p>
        </section>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, margin: "0 0 20px" }}>
        <Link href="/bil" className={ui.btnLarge}>{t("Подготовка в БИЛ")}</Link>
        {hasGrade5 && <Link href="/bil/grade5" className={ui.btnLarge}>{grade5?.name}</Link>}
        {hasNis && <Link href="/nis" className={ui.btnLarge}>{t("Подготовка в НИШ")}</Link>}
      </div>

      <WeakPlaces userId={user.id} />
      </div>
      <div className={ui.homeCol}>
      {user.role === "student" && <GamiSummary userId={user.id} />}
      </div>
      </div>
      {user.role === "student" && (
        <p className={ui.muted}>
          <Link href="/messages">{t("Сообщения преподавателю")}</Link> · <Link href="/search">{t("Поиск по темам")}</Link> · <Link href="/account/help">{t("Мои задачи на разбор")}</Link> · <Link href="/account/profile">{t("Данные для родителей")}</Link> · <Link href="/account/password">{t("Смена пароля")}</Link>
          {paywallEnabled() && <> · <Link href="/account/subscription">{t("Доступ и оплата")}</Link></>}
        </p>
      )}
    </main>
  );
}
