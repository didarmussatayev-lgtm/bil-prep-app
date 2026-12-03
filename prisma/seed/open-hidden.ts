/**
 * Разово открывает ученикам темы новых книг, которые раньше загружались скрытыми (hideNew), и печатает,
 * что в базе ещё скрыто от учеников. Запускается workflow «Open hidden content» (после слияния и вручную).
 *   DATABASE_URL=... npx tsx prisma/seed/open-hidden.ts            — открыть + отчёт
 *   DATABASE_URL=... REPORT_ONLY=1 npx tsx prisma/seed/open-hidden.ts — только отчёт
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
// разделы, которые загружались скрытыми
const FORMERLY_HIDDEN = ["kh-1", "kh-2", "kz5-1", "kz5-2", "rub2"];
const SERVICE = { slug: { startsWith: "exam-papers-" } }; // служебная тема пробных вариантов — скрыта всегда, так и задумано

async function main() {
  if (!process.env.REPORT_ONLY) {
    const r = await prisma.topic.updateMany({
      where: { hidden: true, section: { slug: { in: FORMERLY_HIDDEN } }, NOT: SERVICE },
      data: { hidden: false },
    });
    console.log(`Открыто тем в новых книгах: ${r.count}`);
  }

  const topics = await prisma.topic.findMany({
    where: { hidden: true, NOT: SERVICE },
    select: { title: true, section: { select: { title: true, subject: { select: { name: true } } } } },
    orderBy: [{ section: { subjectId: "asc" } }, { order: "asc" }],
  });
  const tasks = await prisma.task.groupBy({ by: ["topicId"], where: { hidden: true, topic: { NOT: SERVICE } }, _count: true });
  const taskTopics = await prisma.topic.findMany({ where: { id: { in: tasks.map((t) => t.topicId) } }, select: { id: true, title: true, section: { select: { title: true } } } });
  const papers = await prisma.examPaper.findMany({ where: { hidden: true }, select: { title: true, subject: { select: { name: true } } } });

  console.log(`\nСкрытые темы: ${topics.length}`);
  for (const t of topics) console.log(`  - ${t.section.subject.name} / ${t.section.title} / ${t.title}`);
  console.log(`\nСкрытые задачи: ${tasks.reduce((n, t) => n + t._count, 0)}`);
  for (const t of tasks) { const tp = taskTopics.find((x) => x.id === t.topicId); console.log(`  - ${tp?.section.title} / ${tp?.title}: ${t._count}`); }
  console.log(`\nСкрытые пробные варианты: ${papers.length}`);
  for (const p of papers) console.log(`  - ${p.subject.name} / ${p.title}`);
  if (!topics.length && !tasks.length && !papers.length) console.log("\nИТОГ: всё открыто для учеников.");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
