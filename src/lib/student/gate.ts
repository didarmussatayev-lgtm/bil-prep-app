import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { paywallEnabled } from "@/lib/payments/config";
import { ensureTopicCounts } from "@/lib/student/topic-counts";

/**
 * Последовательное открытие материала для учеников, которые платят за доступ (freeAccess=false):
 *  • сначала открыта одна тема; следующая открывается, когда по текущей пройден тест на TOPIC_PASS_PERCENT%
 *    (если в теме нет тестовых вопросов — когда тема отмечена изученной или решены все её задачи закрепления);
 *  • экзамены по книгам (предмет + уровень) идут по порядку: открыт только экзамен первой книги, проходить все темы
 *    перед ним не нужно; сдан на BOOK_EXAM_PASS_PERCENT% и выше — открываются все темы этой книги, первая тема
 *    следующей книги и её экзамен. (Книга без тестовых вопросов проходится по темам.)
 * Админы, демо-аккаунт и ученики с бесплатным доступом не ограничиваются. Без PAYWALL_ENABLED не работает.
 */
export const TOPIC_PASS_PERCENT = 60;
export const BOOK_EXAM_PASS_PERCENT = 90;

export type BookState = {
  subjectId: string;
  level: number;
  topicIds: string[];
  state: "locked" | "open" | "passed";
  lockedBy?: "previous" | "no-questions"; // почему закрыт: ждёт экзамен предыдущей книги / в книге нет тестовых вопросов
  bestPct: number | null; // лучший результат экзамена
  pool: number; // сколько тестовых вопросов в книге
};

export type Gate = {
  gated: boolean;
  unlocked: Set<string>;
  completed: Set<string>;
  books: Map<string, BookState>; // ключ `${subjectId}:${level}`
  nextTopic: Map<string, string | null>; // subjectId → первая открытая и ещё не пройденная тема
};

export const bookKey = (subjectId: string, level: number) => `${subjectId}:${level}`;
const NOT_GATED: Gate = { gated: false, unlocked: new Set(), completed: new Set(), books: new Map(), nextTopic: new Map() };
const pct = (score: number | null, total: number) => (total > 0 && score !== null ? Math.round((score / total) * 100) : 0);

export const getGate = cache(async (userId: string): Promise<Gate> => {
  if (!paywallEnabled()) return NOT_GATED;
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, isDemo: true, freeAccess: true } });
  if (!u || u.role !== "student" || u.isDemo || u.freeAccess) return NOT_GATED;

  await ensureTopicCounts();
  const [topics, attempts, learnedRows, solvedRows] = await Promise.all([
    prisma.topic.findMany({
      where: { hidden: false },
      select: { id: true, order: true, testCount: true, practiceCount: true, section: { select: { subjectId: true, level: true, order: true } } },
    }),
    prisma.testAttempt.findMany({
      where: { userId, finishedAt: { not: null }, scope: { in: ["topic", "book"] } },
      select: { scope: true, topicId: true, subjectId: true, level: true, score: true, total: true },
    }),
    prisma.progress.findMany({ where: { userId, learnedAt: { not: null } }, select: { topicId: true } }),
    prisma.taskResult.findMany({ where: { userId, correct: true, task: { hidden: false, type: "open" } }, select: { task: { select: { topicId: true } } } }),
  ]);

  const bestTopic = new Map<string, number>();
  const bestBook = new Map<string, number>();
  for (const a of attempts) {
    const p = pct(a.score, a.total);
    if (a.scope === "topic" && a.topicId) bestTopic.set(a.topicId, Math.max(bestTopic.get(a.topicId) ?? 0, p));
    if (a.scope === "book" && a.level !== null) bestBook.set(bookKey(a.subjectId, a.level), Math.max(bestBook.get(bookKey(a.subjectId, a.level)) ?? 0, p));
  }
  const learned = new Set(learnedRows.map((l) => l.topicId));
  const solved = new Map<string, number>();
  for (const r of solvedRows) solved.set(r.task.topicId, (solved.get(r.task.topicId) ?? 0) + 1);
  // тема без теста засчитывается «Изучено» или когда решены все задачи закрепления (в списке она уже «Пройдено»)
  const isDone = (t: { id: string; testCount: number | null; practiceCount: number | null }) =>
    (t.testCount ?? 0) > 0
      ? (bestTopic.get(t.id) ?? -1) >= TOPIC_PASS_PERCENT
      : learned.has(t.id) || ((t.practiceCount ?? 0) > 0 && (solved.get(t.id) ?? 0) >= (t.practiceCount ?? 0));

  // предмет → уровень → темы по порядку
  type T = (typeof topics)[number];
  const bySubject = new Map<string, Map<number, T[]>>();
  for (const t of topics) {
    const levels = bySubject.get(t.section.subjectId) ?? new Map<number, T[]>();
    levels.set(t.section.level, [...(levels.get(t.section.level) ?? []), t]);
    bySubject.set(t.section.subjectId, levels);
  }

  const unlocked = new Set<string>();
  const completed = new Set<string>();
  const books = new Map<string, BookState>();
  const nextTopic = new Map<string, string | null>();

  for (const [subjectId, levels] of bySubject) {
    let prevBookPassed = true;
    let next: string | null = null;
    for (const level of [...levels.keys()].sort((a, b) => a - b)) {
      const list = levels.get(level)!.sort((a, b) => a.section.order - b.section.order || a.order - b.order);
      const best = bestBook.get(bookKey(subjectId, level)) ?? null;
      const passedByExam = best !== null && best >= BOOK_EXAM_PASS_PERCENT; // экзамен сдан: вся книга открыта и засчитана
      let prevDone = prevBookPassed;
      for (const t of list) {
        const done = passedByExam || isDone(t);
        if (done) completed.add(t.id);
        if (prevDone || done) {
          unlocked.add(t.id);
          if (!done && next === null) next = t.id;
        }
        prevDone = done;
      }
      const allDone = list.every((t) => completed.has(t.id));
      const pool = list.reduce((n, t) => n + (t.testCount ?? 0), 0);
      // экзамены по порядку: открыт экзамен первой книги и тех, чья предыдущая книга сдана; без вопросов — книга проходится по темам
      let state: BookState["state"];
      let lockedBy: BookState["lockedBy"];
      if (passedByExam) state = "passed";
      else if (!prevBookPassed) { state = "locked"; lockedBy = "previous"; }
      else if (pool > 0) state = "open";
      else if (allDone) state = "passed";
      else { state = "locked"; lockedBy = "no-questions"; }
      books.set(bookKey(subjectId, level), { subjectId, level, topicIds: list.map((t) => t.id), state, lockedBy, bestPct: best, pool });
      prevBookPassed = state === "passed";
    }
    nextTopic.set(subjectId, next);
  }
  return { gated: true, unlocked, completed, books, nextTopic };
});


/** Порог для пробных вариантов: следующий вариант открывается при результате от PAPER_PASS_PERCENT %. */
export const PAPER_PASS_PERCENT = 90;

export type PaperGate = { gated: boolean; unlocked: Set<string>; best: Map<string, number> };

/**
 * Пробные варианты предмета для платного ученика открываются по одному: внутри группы (тренировочные / прошлогодние)
 * по порядку, следующий — когда в предыдущем набрано PAPER_PASS_PERCENT % и больше. Засчитывается режим «Экзамен»
 * (с таймером); у варианта без таймера — любая завершённая попытка. Тренировка варианта с таймером не засчитывается:
 * вопросы фиксированы, и иначе их можно было бы выучить без ограничений.
 */
export const getPaperGate = cache(async (userId: string, subjectId: string): Promise<PaperGate> => {
  const g = await getGate(userId);
  if (!g.gated) return { gated: false, unlocked: new Set(), best: new Map() };
  const [papers, attempts] = await Promise.all([
    prisma.examPaper.findMany({ where: { subjectId, hidden: false }, orderBy: [{ groupKey: "asc" }, { order: "asc" }], select: { id: true, groupKey: true, timeLimitSeconds: true } }),
    prisma.testAttempt.findMany({ where: { userId, subjectId, scope: "paper", finishedAt: { not: null } }, select: { paperId: true, deadlineAt: true, score: true, total: true } }),
  ]);
  const limit = new Map(papers.map((p) => [p.id, p.timeLimitSeconds]));
  const best = new Map<string, number>();
  for (const a of attempts) {
    if (!a.paperId) continue;
    const counts = limit.get(a.paperId) ? a.deadlineAt !== null : true;
    if (!counts) continue;
    best.set(a.paperId, Math.max(best.get(a.paperId) ?? 0, pct(a.score, a.total)));
  }
  const unlocked = new Set<string>();
  let prevGroup = "";
  let prevPassed = true;
  for (const p of papers) {
    if (p.groupKey !== prevGroup) { prevGroup = p.groupKey; prevPassed = true; }
    const done = (best.get(p.id) ?? -1) >= PAPER_PASS_PERCENT;
    if (prevPassed || done) unlocked.add(p.id);
    prevPassed = done;
  }
  return { gated: true, unlocked, best };
});
