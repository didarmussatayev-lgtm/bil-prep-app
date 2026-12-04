import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { getLang } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n/content";
import { hasPendingFigure, parseFigures } from "@/lib/content/types";
import { getAccess, sectionFilter, topicFilter } from "@/lib/student/access";
import { getGate } from "@/lib/student/gate";
import { NIS_SUBJECTS } from "@/lib/student/nav";
import { flattenTopics, getCourseTree } from "@/lib/student/progress";

export type CourseKey = "bil" | "nis" | "grade5";
export const courseOf = (slug: string): CourseKey => (NIS_SUBJECTS.includes(slug) ? "nis" : slug === "grade5" ? "grade5" : "bil");

/** Минут на одну задачу — для подписи «около N минут». */
export const MINUTES_PER_TASK = 3;

export type NextStep = {
  kind: "test" | "practice" | "learn" | "locked";
  course: CourseKey;
  subject: string; // название предмета без «(НИШ)»
  title: string; // тема (или предмет теста)
  href: string;
  tasksLeft: number; // сколько задач закрепления осталось в этой теме
};

const cleanName = (s: string) => s.replace(/\s*\([^)]*\)\s*$/, "");

/** Задачи закрепления темы в том же порядке и с тем же фильтром, что на странице закрепления (номер в #hash совпадает). */
async function practiceTasks(topicId: string) {
  const rows = await prisma.task.findMany({
    where: { topicId, type: "open", hidden: false },
    orderBy: { order: "asc" },
    select: { id: true, imageParamsJson: true },
  });
  return rows.filter((t) => !hasPendingFigure(parseFigures(t.imageParamsJson))).map((t) => t.id);
}

async function solvedOf(userId: string, ids: string[]) {
  const rows = await prisma.taskResult.findMany({ where: { userId, taskId: { in: ids }, correct: true }, select: { taskId: true } });
  return new Set(rows.map((r) => r.taskId));
}

/**
 * Что делать ученику дальше — для блока «Сегодня» на главной:
 * незавершённый тест → первая нерешённая задача темы, где остановился → следующая тема курса → первая тема.
 */
export const getNextStep = cache(async function getNextStep(userId: string): Promise<NextStep | null> {
  const [lang, access] = await Promise.all([getLang(), getAccess(userId)]);
  if (access.restricted && access.books.length === 0 && !access.topicIds) return null;
  const now = new Date();

  const open = await prisma.testAttempt.findFirst({
    where: { userId, finishedAt: null, OR: [{ deadlineAt: null }, { deadlineAt: { gt: now } }] },
    orderBy: { startedAt: "desc" },
    include: { subject: { select: { slug: true, name: true, i18n: true } } },
  });
  if (open) {
    const answered = Object.keys((open.answers as Record<string, unknown>) ?? {}).length;
    const name = cleanName(pick(open.subject.i18n, lang, "name", open.subject.name));
    return { kind: "test", course: courseOf(open.subject.slug), subject: name, title: name, href: `/bil/${open.subject.slug}/test/${open.id}`, tasksLeft: Math.max(0, open.total - answered) };
  }

  const [sf, tf] = await Promise.all([sectionFilter(userId), topicFilter(userId)]);
  const topicSel = { id: true, title: true, i18n: true, section: { select: { subject: { select: { id: true, slug: true, name: true, i18n: true } } } } } as const;
  type T = { id: string; title: string; i18n: unknown; section: { subject: { id: string; slug: string; name: string; i18n: unknown } } };
  const make = (tp: T, kind: NextStep["kind"], href: string, tasksLeft: number): NextStep => ({
    kind,
    course: courseOf(tp.section.subject.slug),
    subject: cleanName(pick(tp.section.subject.i18n, lang, "name", tp.section.subject.name)),
    title: pick(tp.i18n, lang, "title", tp.title),
    href,
    tasksLeft,
  });

  // тема, в которой ученик решал последним
  const last = await prisma.taskAttempt.findFirst({ where: { userId }, orderBy: { createdAt: "desc" }, select: { topicId: true } });
  const cur = last ? await prisma.topic.findFirst({ where: { id: last.topicId, hidden: false, AND: [tf], section: sf }, select: topicSel }) : null;
  if (cur) {
    const slug = cur.section.subject.slug;
    const ids = await practiceTasks(cur.id);
    const solved = await solvedOf(userId, ids);
    const first = ids.findIndex((id) => !solved.has(id));
    if (first >= 0) return make(cur, "practice", `/bil/${slug}/practice/${cur.id}#${first + 1}`, ids.length - solved.size);

    // тема дорешана — следующая тема того же предмета
    const rows = flattenTopics(await getCourseTree(cur.section.subject.id, userId));
    const idx = rows.findIndex((r) => r.id === cur.id);
    const after = rows.slice(idx + 1);
    const nextRow = after.find((r) => !r.learned || r.practiceSolved < r.practiceTotal);
    if (nextRow && !nextRow.locked) {
      const tp = await prisma.topic.findUnique({ where: { id: nextRow.id }, select: topicSel });
      if (tp) return make(tp, "learn", `/bil/${slug}/learn/${tp.id}`, nextRow.practiceTotal - nextRow.practiceSolved);
    }
    // следующая закрыта до теста по текущей
    if (nextRow?.locked) return make(cur, "locked", `/bil/${slug}/practice/${cur.id}`, 0);
  }

  // ещё не решал — первая открытая и не изученная тема (математика первой)
  const gate = await getGate(userId);
  const gatedId = gate.gated ? ([...gate.nextTopic.values()].find(Boolean) ?? null) : null;
  if (gate.gated && !gatedId) return null;
  const learned = await prisma.progress.findMany({ where: { userId, learnedAt: { not: null } }, select: { topicId: true } });
  const where = gatedId ? { id: gatedId } : { hidden: false, AND: [tf], section: sf, id: { notIn: learned.map((l) => l.topicId) } };
  const next =
    (await prisma.topic.findFirst({ where: gatedId ? where : { ...where, section: { ...sf, subject: { slug: { in: ["math", "nis-math"] } } } }, orderBy: [{ section: { subject: { order: "asc" } } }, { section: { order: "asc" } }, { order: "asc" }], select: topicSel })) ??
    (gatedId ? null : await prisma.topic.findFirst({ where, orderBy: [{ section: { subject: { order: "asc" } } }, { section: { order: "asc" } }, { order: "asc" }], select: topicSel }));
  if (!next) return null;
  const ids = await practiceTasks(next.id);
  const solved = await solvedOf(userId, ids);
  return make(next, "learn", `/bil/${next.section.subject.slug}/learn/${next.id}`, ids.length - solved.size);
});
