import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/student/Breadcrumbs";
import { KkNote } from "@/components/student/KkNote";
import { StartTestButton } from "@/components/student/StartTestButton";
import ui from "@/components/student/ui.module.css";
import { PracticeRunner } from "@/components/tasks/PracticeRunner";
import { getLang, getT } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n/content";
import { prisma } from "@/lib/prisma";
import { sectionFilter, topicFilter } from "@/lib/student/access";
import { bilCrumb } from "@/lib/student/nav";
import { requireUser } from "@/lib/auth/guards";
import { hasPendingFigure, parseFigures, toPublicTask } from "@/lib/content/types";
import { flattenTopics, getCourseTree, getSubjectBySlug } from "@/lib/student/progress";
import { TEST_CONFIG } from "@/lib/student/tests";
import { TOPIC_PASS_PERCENT, getGate } from "@/lib/student/gate";

export default async function TopicPracticePage({
  params,
}: {
  params: Promise<{ subject: string; topicId: string }>;
}) {
  const user = await requireUser();
  const [lang, t] = [await getLang(), await getT()];
  const { subject: slug, topicId } = await params;

  const subject = await getSubjectBySlug(slug);
  if (!subject) notFound();

  const topic = await prisma.topic.findFirst({
    where: { id: topicId, hidden: false, AND: [await topicFilter(user.id)], section: { subjectId: subject.id, ...(await sectionFilter(user.id)) } },
    select: { id: true, title: true, i18n: true },
  });
  if (!topic) notFound();

  // Только поля БЕЗ ответа и решения — правильные ответы в браузер не уходят.
  // Задачи, для которых рисунок ещё не сделан (kind="placeholder"), скрываем от учеников.
  const allTasks = await prisma.task.findMany({
    where: { topicId: topic.id, type: "open", hidden: false },
    orderBy: { order: "asc" },
    select: { id: true, topicId: true, type: true, question: true, options: true, answerType: true, imageParamsJson: true, i18n: true },
  });
  const tasks = allTasks.filter((t) => !hasPendingFigure(parseFigures(t.imageParamsJson)));
  const results = await prisma.taskResult.findMany({
    where: { userId: user.id, taskId: { in: tasks.map((t) => t.id) }, correct: true },
    select: { taskId: true, lastAnswer: true },
  });
  const savedAnswers = Object.fromEntries(results.filter((r) => r.lastAnswer != null).map((r) => [r.taskId, r.lastAnswer]));
  const solved = new Set(results.map((r) => r.taskId));
  const helpRows = await prisma.helpRequest.findMany({
    where: { userId: user.id, status: "open", taskId: { in: tasks.map((t) => t.id) } },
    select: { taskId: true },
  });
  const flagged = new Set(helpRows.map((h) => h.taskId));

  const title = pick(topic.i18n, lang, "title", topic.title);
  const rows = flattenTopics(await getCourseTree(subject.id, user.id));
  const idx = rows.findIndex((t) => t.id === topic.id);
  const row = rows[idx];
  // следующая тема курса — для кнопки после последней задачи
  const nextRow = idx >= 0 ? rows[idx + 1] : undefined;
  const next = nextRow
    ? nextRow.locked
      ? { title: nextRow.title, href: null, lockedNote: t("Откроется, когда пройдёте тест по этой теме не меньше чем на {p}%.", { p: TOPIC_PASS_PERCENT }) }
      : { title: nextRow.title, href: `/bil/${slug}/learn/${nextRow.id}` }
    : null;
  const testQuestions = Math.min(row?.testTotal ?? 0, TEST_CONFIG.topic.questions);

  return (
    <main className={ui.container}>
      <Breadcrumbs
        items={[
          ...bilCrumb(slug, t),
          { label: subject.name, href: `/bil/${slug}` },
          { label: t("Закрепление"), href: `/bil/${slug}/practice` },
          { label: title },
        ]}
      />
      <h1 className={ui.h1}>{title}</h1>
      {lang === "kk" && <KkNote />}
      {tasks.length === 0 ? (
        <p className={ui.callout}>{t("Задач по этой теме пока нет.")}</p>
      ) : (
        <PracticeRunner
          tasks={tasks.map((t) => toPublicTask(t, lang))}
          solvedIds={tasks.filter((t) => solved.has(t.id)).map((t) => t.id)}
          flaggedIds={tasks.filter((t) => flagged.has(t.id)).map((t) => t.id)}
          savedAnswers={savedAnswers}
          next={next}
        />
      )}
      {/* тест — после задач: сначала закрепление, потом проверка */}
      {testQuestions > 0 && (
        <section className={ui.testLine}>
          <p>
            <strong>{t("Тест по теме")}</strong> · {t("Вопросов: {n}. Без таймера, разбор — после завершения.", { n: testQuestions })}
            {(await getGate(user.id)).gated && <> {t("Чтобы открыть следующую тему, наберите не менее {p}%.", { p: TOPIC_PASS_PERCENT })}</>}
          </p>
          <StartTestButton subject={slug} scope="topic" topicId={topic.id} label={t("Пройти тест по теме")} ghost />
        </section>
      )}

    </main>
  );
}
