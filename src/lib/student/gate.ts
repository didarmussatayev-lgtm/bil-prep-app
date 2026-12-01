import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { paywallEnabled } from "@/lib/payments/config";
import { ensureTopicCounts } from "@/lib/student/topic-counts";

/**
 * Последовательное открытие материала для учеников, которые платят за доступ (freeAccess=false):
 *  • сначала открыта одна тема; следующая открывается, когда по текущей пройден тест на TOPIC_PASS_PERCENT%
 *    (если в теме нет тестовых вопросов — когда тема отмечена изученной);
 *  • когда пройдены все темы книги (предмет + уровень), открывается экзамен по книге;
 *    следующая книга открывается после экзамена на BOOK_EXAM_PASS_PERCENT% и выше.
 * Админы, демо-аккаунт и ученики с бесплатным доступом не ограничиваются. Без PAYWALL_ENABLED не работает.
 */
export const TOPIC_PASS_PERCENT = 60;
export const BOOK_EXAM_PASS_PERCENT = 90;

export type BookState = {
  subjectId: string;
  level: number;
  topicIds: string[];
  state: "locked" | "open" | "passed";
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
  const [topics, attempts, learnedRows] = await Promise.all([
    prisma.topic.findMany({
      where: { hidden: false },
      select: { id: true, order: true, testCount: true, section: { select: { subjectId: true, level: true, order: true } } },
    }),
    prisma.testAttempt.findMany({
      where: { userId, finishedAt: { not: null }, scope: { in: ["topic", "book"] } },
      select: { scope: true, topicId: true, subjectId: true, level: true, score: true, total: true },
    }),
    prisma.progress.findMany({ where: { userId, learnedAt: { not: null } }, select: { topicId: true } }),
  ]);

  const bestTopic = new Map<string, number>();
  const bestBook = new Map<string, number>();
  for (const a of attempts) {
    const p = pct(a.score, a.total);
    if (a.scope === "topic" && a.topicId) bestTopic.set(a.topicId, Math.max(bestTopic.get(a.topicId) ?? 0, p));
    if (a.scope === "book" && a.level !== null) bestBook.set(bookKey(a.subjectId, a.level), Math.max(bestBook.get(bookKey(a.subjectId, a.level)) ?? 0, p));
  }
  const learned = new Set(learnedRows.map((l) => l.topicId));
  const isDone = (t: { id: string; testCount: number | null }) => ((t.testCount ?? 0) > 0 ? (bestTopic.get(t.id) ?? -1) >= TOPIC_PASS_PERCENT : learned.has(t.id));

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
      let prevDone = prevBookPassed;
      for (const t of list) {
        const done = isDone(t);
        if (done) completed.add(t.id);
        if (prevDone || done) {
          unlocked.add(t.id);
          if (!done && next === null) next = t.id;
        }
        prevDone = done;
      }
      const allDone = list.every((t) => completed.has(t.id));
      const pool = list.reduce((n, t) => n + (t.testCount ?? 0), 0);
      const best = bestBook.get(bookKey(subjectId, level)) ?? null;
      const state: BookState["state"] = best !== null && best >= BOOK_EXAM_PASS_PERCENT ? "passed" : allDone ? (pool === 0 ? "passed" : "open") : "locked";
      books.set(bookKey(subjectId, level), { subjectId, level, topicIds: list.map((t) => t.id), state, bestPct: best, pool });
      prevBookPassed = state === "passed";
    }
    nextTopic.set(subjectId, next);
  }
  return { gated: true, unlocked, completed, books, nextTopic };
});
