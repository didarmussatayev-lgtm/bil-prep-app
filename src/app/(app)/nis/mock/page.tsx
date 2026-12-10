import Link from "next/link";
import { Breadcrumbs } from "@/components/student/Breadcrumbs";
import { StartMockButton } from "@/components/student/StartMockButton";
import ui from "@/components/student/ui.module.css";
import { requireUser } from "@/lib/auth/guards";
import { getLang, getT } from "@/lib/i18n/server";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/student/format";
import { MOCK_MAX, MOCK_MINUTES, MOCK_SECTIONS, scoreMock } from "@/lib/student/nis-mock";
import { canOpenPapers, finishAttempt } from "@/lib/student/tests";

/** «Пробное по всем предметам»: один вариант в формате конкурса НИШ и ориентировочный балл с уровнем. */
export default async function NisMockPage() {
  const user = await requireUser();
  const [lang, t] = [await getLang(), await getT()];
  const today = await prisma.subject.findUnique({ where: { slug: "nis-today" }, select: { id: true } });
  const allowed = !!today && (await canOpenPapers(user.id, today.id));

  // просроченные попытки закрываем и считаем
  if (allowed) {
    const stale = await prisma.testAttempt.findMany({ where: { userId: user.id, scope: "mock", finishedAt: null, deadlineAt: { lte: new Date() } }, select: { id: true } });
    for (const a of stale) await finishAttempt(user.id, a.id);
  }
  const attempts = allowed
    ? await prisma.testAttempt.findMany({ where: { userId: user.id, scope: "mock" }, orderBy: { startedAt: "desc" }, take: 10, select: { id: true, questionIds: true, answers: true, startedAt: true, finishedAt: true } })
    : [];
  const open = attempts.find((a) => !a.finishedAt);
  const done = attempts.filter((a) => a.finishedAt);

  // баллы прошлых попыток считаем по правильным ответам
  const ids = [...new Set(done.flatMap((a) => a.questionIds as string[]))];
  const correct = new Map((await prisma.task.findMany({ where: { id: { in: ids } }, select: { id: true, correctOption: true } })).map((x) => [x.id, x.correctOption]));
  const results = done.map((a) => ({ a, r: scoreMock(a.questionIds as string[], (a.answers ?? {}) as Record<string, string>, (id) => correct.get(id)) }));

  return (
    <main className={ui.container}>
      <Breadcrumbs items={[{ label: "AlMath", href: "/" }, { label: t("Подготовка в НИШ"), href: "/nis" }, { label: t("Пробное по всем предметам") }]} />
      <h1 className={ui.h1}>{t("Пробное по всем предметам")}</h1>
      <p className={ui.lead}>{t("Сдайте один вариант по всем предметам конкурса НИШ и узнайте свой уровень: балл по каждому предмету, сильные и слабые разделы, что подтянуть.")}</p>

      <section className={ui.progressBlock}>
        <h2 className={ui.h2} style={{ marginTop: 0 }}>{t("Формат")}</h2>
        <ul className={ui.mockRows}>
          {MOCK_SECTIONS.map((s) => (
            <li key={s.key} className={ui.mockRow}>
              <span className={ui.mockName}>{t(s.title)}</span>
              <span className={ui.muted} style={{ margin: 0 }}>{t("Заданий: {n}", { n: s.count })}</span>
              <span className={ui.mockNum}>{t("до {n} б.", { n: s.max })}</span>
            </li>
          ))}
        </ul>
        <p className={ui.muted}>{t("Всего 180 заданий и {n} баллов, время — {m} минут (два дня по 120 минут, как на конкурсе). Таймер идёт без остановки, ответы сохраняются сами.", { n: MOCK_MAX, m: MOCK_MINUTES })}</p>
      </section>

      {allowed ? (
        <div style={{ margin: "20px 0" }}>
          <StartMockButton label={open ? t("Продолжить пробное") : t("Начать пробное")} />
        </div>
      ) : (
        <p className={ui.callout}>{t("Пробное по всем предметам открывается в полном доступе.")} <Link href="/account/subscription">{t("Доступ и оплата")}</Link></p>
      )}

      <p className={ui.muted}>
        {t("Формат взят из официальной памятки NIS (nis.edu.kz). Баллы ориентировочные: на конкурсе их считает институт Cito с учётом сложности заданий. Официальный порог для рейтинга: не менее 35% по математике и 40% по количественным характеристикам.")}
      </p>

      {results.length > 0 && (
        <>
          <h2 className={ui.h2}>{t("Ваши попытки")}</h2>
          <ul className={ui.historyList}>
            {results.map(({ a, r }) => (
              <li key={a.id}>
                <span>{formatDateTime(a.finishedAt!, lang)}</span>
                <Link href={`/bil/nis-today/test/${a.id}`}>{r.points} / {MOCK_MAX} · {t(r.level.title)}</Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
