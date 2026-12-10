import "server-only";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/auth/guards";
import { canOpenPapers } from "@/lib/student/tests";

/**
 * Комплексное пробное НИШ: все предметы конкурса одним вариантом и ориентировочный балл.
 *
 * Формат — по официальной памятке NIS (nis.edu.kz → Поступление → Образцы заданий):
 *   день 1: математика 40, количественные характеристики 60, естествознание 20 (120 минут);
 *   день 2: русский 20, казахский 20, английский 20 (120 минут); итого 180 заданий и 240 минут.
 * Состав варианта: математика, количественные характеристики и три языка — из «Комплексного пробного TODAY»
 * (nis-today, 6 тестов), естествознание — один из пяти вариантов предмета nis-science.
 *
 * Максимумы баллов по разделам (сумма 1500) заданы владельцем: математика 400, количественные 300, естествознание 200,
 * каждый язык 200. Баллы на сайте ориентировочные: на конкурсе их считает институт Cito с учётом сложности каждого
 * задания. Здесь балл раздела = доля верных ответов × максимум раздела.
 * Официально известно только: в рейтинг попадают набравшие не менее 35% по математике и 40% по количественным характеристикам.
 */
export const MOCK_MINUTES = 240;

export type MockSection = {
  key: "math" | "quant" | "science" | "rus" | "kaz" | "eng";
  title: string;
  count: number; // заданий в разделе
  max: number; // максимум баллов раздела (ориентировочная шкала)
  threshold?: number; // официальный порог конкурса, %
  subject: string; // предмет сайта, где можно подтянуть раздел
};

/** Порядок разделов = порядок вопросов в варианте. Сумма max = 1500, сумма count = 180. */
export const MOCK_SECTIONS: MockSection[] = [
  { key: "math", title: "Математика", count: 40, max: 400, threshold: 35, subject: "nis-math" },
  { key: "quant", title: "Количественные характеристики", count: 60, max: 300, threshold: 40, subject: "nis-math" },
  { key: "science", title: "Естествознание", count: 20, max: 200, subject: "nis-science" },
  { key: "rus", title: "Русский язык", count: 20, max: 200, subject: "nis-russian" },
  { key: "kaz", title: "Казахский язык", count: 20, max: 200, subject: "nis-kazakh" },
  { key: "eng", title: "Английский язык", count: 20, max: 200, subject: "nis-english" },
];
export const MOCK_MAX = MOCK_SECTIONS.reduce((n, s) => n + s.max, 0);

export type MockLevel = "start" | "middle" | "good" | "high";
const LEVELS: { min: number; key: MockLevel; title: string }[] = [
  { min: 80, key: "high", title: "Высокий уровень" },
  { min: 60, key: "good", title: "Хороший уровень" },
  { min: 40, key: "middle", title: "Средний уровень" },
  { min: 0, key: "start", title: "Начальный уровень" },
];

/** Результат по разделам: вопросы идут подряд в порядке MOCK_SECTIONS. */
export function scoreMock(ids: string[], answers: Record<string, string>, correctOf: (id: string) => string | null | undefined) {
  let from = 0;
  const sections = MOCK_SECTIONS.map((s) => {
    const part = ids.slice(from, from + s.count);
    from += s.count;
    const correct = part.filter((id) => !!answers[id] && answers[id] === correctOf(id)).length;
    const total = part.length;
    const percent = total ? Math.round((correct / total) * 100) : 0;
    const points = total ? Math.round((correct / total) * s.max) : 0;
    return { ...s, correct, total, percent, points, belowThreshold: s.threshold !== undefined && percent < s.threshold };
  });
  const points = sections.reduce((n, s) => n + s.points, 0);
  const percent = Math.round((points / MOCK_MAX) * 100);
  const level = LEVELS.find((l) => percent >= l.min)!;
  return { sections, points, percent, level, belowThreshold: sections.some((s) => s.belowThreshold) };
}

/** Создаёт попытку: следующий по порядку тест TODAY + следующий вариант естествознания. */
export async function startMockAttempt(userId: string) {
  const today = await prisma.subject.findUnique({ where: { slug: "nis-today" }, select: { id: true } });
  if (!today || !(await canOpenPapers(userId, today.id))) throw new ApiError(404, "Пробное недоступно");
  const open = await prisma.testAttempt.findFirst({ where: { userId, scope: "mock", finishedAt: null, OR: [{ deadlineAt: null }, { deadlineAt: { gt: new Date() } }] }, select: { id: true } });
  if (open) return open; // уже идёт — продолжаем её

  const [papers, sciPapers, done] = await Promise.all([
    prisma.examPaper.findMany({ where: { subjectId: today.id, hidden: false, groupKey: "training" }, orderBy: { order: "asc" }, select: { id: true, questionIds: true } }),
    prisma.examPaper.findMany({ where: { subject: { slug: "nis-science" }, hidden: false }, orderBy: { order: "asc" }, select: { questionIds: true } }),
    prisma.testAttempt.count({ where: { userId, scope: "mock" } }),
  ]);
  const paper = papers.length ? papers[done % papers.length] : null;
  const sci = sciPapers.length ? sciPapers[done % sciPapers.length] : null;
  if (!paper || !sci) throw new ApiError(404, "Комплексное пробное пока не загружено");

  const t = paper.questionIds as string[]; // 160: математика 40, количественные 60, русский 20, казахский 20, английский 20
  const s = (sci.questionIds as string[]).slice(0, 20);
  if (t.length !== 160 || s.length !== 20) throw new ApiError(500, "Состав пробного нарушен: сообщите администратору");
  const questionIds = [...t.slice(0, 100), ...s, ...t.slice(100)];

  return prisma.testAttempt.create({
    data: {
      userId, subjectId: today.id, scope: "mock", paperId: paper.id, questionIds, total: questionIds.length,
      deadlineAt: new Date(Date.now() + MOCK_MINUTES * 60_000),
    },
    select: { id: true },
  });
}
