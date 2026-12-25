import { NextResponse } from "next/server";
import { getLang, getT } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n/content";
import { prisma } from "@/lib/prisma";
import { sectionFilter, topicFilter } from "@/lib/student/access";
import { handleApiError, requireApiUser } from "@/lib/auth/guards";
import { parseSteps } from "@/lib/solution-steps";
import { formatAnswer, type AnswerType } from "@/lib/student/answerCheck";

/** «Показать решение» — отдаёт разбор и эталонный ответ по запросу (не вместе с условием задачи). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const task = await prisma.task.findFirst({
      where: { id, topic: { AND: [await topicFilter(user.id)], section: await sectionFilter(user.id) } },
      select: { type: true, i18n: true, solutionText: true, solutionSteps: true, correctOption: true, answerType: true, correctAnswerJson: true },
    });
    if (!task) return NextResponse.json({ error: (await getT())("Задача не найдена") }, { status: 404 });

    const answer =
      task.type === "test_choice"
        ? task.correctOption
        : task.answerType
          ? formatAnswer(task.answerType as AnswerType, task.correctAnswerJson as any)
          : null;

    const lang = await getLang();
    // ручная сценка действует на языке оригинала; для казахского без своей сценки шаги выводятся из казахского текста
    const steps = lang === "ru" ? parseSteps(task.solutionSteps) : null;
    return NextResponse.json({ solutionText: pick(task.i18n, lang, "solution", task.solutionText ?? ""), answer, steps });
  } catch (e) {
    return handleApiError(e);
  }
}
