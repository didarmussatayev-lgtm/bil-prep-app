import Link from "next/link";
import { getNextStep } from "@/lib/student/next-step";
import { redirect } from "next/navigation";
import ui from "@/components/student/ui.module.css";
import styles from "@/components/notices/notices.module.css";
import { requireUser } from "@/lib/auth/guards";
import { getLang, getT } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n/content";
import { prisma } from "@/lib/prisma";
import { hasPendingFigure, parseFigures } from "@/lib/content/types";

export const dynamic = "force-dynamic";

const plain = (s: string, n: number) => {
  const v = s.replace(/\{([^{}]*)\}/g, "$1").replace(/[*_#>`]/g, "").replace(/\s+/g, " ").trim();
  return v.length > n ? v.slice(0, n - 1) + "…" : v;
};

/**
 * «Мои задачи на разбор»: всё, что ученик отметил «Не смог решить». Задача висит здесь, пока ученик не решит её сам
 * или преподаватель не отметит её разобранной (на онлайн- или офлайн-занятии).
 */
export default async function MyHelpPage() {
  const user = await requireUser();
  if (user.role !== "student") redirect("/");
  const [t, lang] = [await getT(), await getLang()];
  const rows = await prisma.helpRequest.findMany({
    where: { userId: user.id, OR: [{ status: "open" }, { resolvedAt: { gte: new Date(Date.now() - 30 * 86_400_000) } }] },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 200,
    select: {
      id: true, status: true, autoResolved: true, note: true, source: true, attemptId: true, createdAt: true,
      task: { select: { id: true, number: true, question: true, topicId: true, topic: { select: { title: true, i18n: true, slug: true, section: { select: { subject: { select: { slug: true } } } } } } } },
    },
  });

  // номер задачи в закреплении темы (как в ленте задач) — ссылка сразу на неё
  const topicIds = [...new Set(rows.filter((r) => r.source === "practice").map((r) => r.task.topicId))];
  const topicTasks = topicIds.length
    ? await prisma.task.findMany({ where: { topicId: { in: topicIds }, type: "open", hidden: false }, orderBy: { order: "asc" }, select: { id: true, topicId: true, imageParamsJson: true } })
    : [];
  const position = new Map<string, number>();
  for (const tid of topicIds) {
    topicTasks.filter((x) => x.topicId === tid && !hasPendingFigure(parseFigures(x.imageParamsJson))).forEach((x, i) => position.set(x.id, i + 1));
  }
  const attempts = await prisma.testAttempt.findMany({
    where: { userId: user.id, id: { in: rows.map((r) => r.attemptId).filter((x): x is string => !!x) } },
    select: { id: true, paperId: true, subject: { select: { slug: true } } },
  });
  const papers = await prisma.examPaper.findMany({ where: { id: { in: attempts.map((a) => a.paperId).filter((x): x is string => !!x) } }, select: { id: true, title: true, i18n: true } });
  const paperTitle = new Map(papers.map((p) => [p.id, pick(p.i18n, lang, "title", p.title)]));
  const attemptOf = new Map(attempts.map((a) => [a.id, { ...a, paperTitle: a.paperId ? paperTitle.get(a.paperId) : undefined }]));

  const open = rows.filter((r) => r.status === "open");
  const done = rows.filter((r) => r.status !== "open");
  const date = (d: Date) => d.toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU", { day: "numeric", month: "long" });

  const item = (r: (typeof rows)[number]) => {
    const a = r.attemptId ? attemptOf.get(r.attemptId) : undefined;
    const paper = r.task.topic.slug.startsWith("exam-papers-");
    const topic = paper ? (a?.paperTitle ? t("Пробный вариант «{v}»", { v: a.paperTitle }) : t("Пробный вариант")) : pick(r.task.topic.i18n, lang, "title", r.task.topic.title);
    const subj = r.task.topic.section.subject.slug;
    const href = r.source === "test" && a ? `/bil/${a.subject.slug}/test/${a.id}` : position.has(r.task.id) ? `/bil/${subj}/practice/${r.task.topicId}#${position.get(r.task.id)}` : null;
    const q = plain(r.task.question, 140);
    return (
      <li key={r.id} className={styles.item}>
        <div className={styles.itemHead}>
          <h2 className={styles.itemTitle}>{topic}{r.task.number ? `, №${r.task.number}` : ""} <span className={ui.muted} style={{ fontWeight: 500 }}>· {r.source === "test" ? t("тест") : t("закрепление")}</span></h2>
          <time className={styles.itemDate} dateTime={r.createdAt.toISOString()}>{date(r.createdAt)}</time>
        </div>
        <p className={styles.itemBody}>{q || t("Задача с рисунком")}</p>
        {r.note && <p className={styles.itemBody}>💬 {r.note}</p>}
        {r.status !== "open" && <p className={styles.itemBody}><b>{r.autoResolved ? t("✓ Решили сами") : t("✓ Разобрали с преподавателем")}</b></p>}
        {href && <Link href={href} className={styles.itemLink}>{r.status === "open" ? t("Вернуться к задаче") : t("Открыть задачу")} →</Link>}
      </li>
    );
  };

  return (
    <main className={ui.container}>
      <h1 className={ui.h1}>{t("Мои задачи на разбор")}</h1>
      <p className={ui.lead}>{t("Здесь задачи, которые вы отметили «Не смог решить». Они будут ждать вас здесь: вернитесь к ним, когда будете готовы, или обсудите с преподавателем на онлайн- или офлайн-занятии (если у вас такой тариф). Когда решите задачу сами, отметка снимется автоматически.")}</p>
      {open.length === 0 ? (
        <>
  <p className={ui.callout}>{t("Сейчас задач на разбор нет. Если какая-то задача не получается — нажмите под ней «🙋 Не смог решить».")}</p>
          <p><Link href={(await getNextStep(user.id))?.href ?? "/"} className={ui.btn}>{t("К задачам")} →</Link></p>
        </>
      ) : (
        <>
          <h2 className={ui.h2} style={{ margin: "20px 0 8px" }}>{t("Ждут разбора: {n}", { n: open.length })}</h2>
          <ul className={styles.list}>{open.map(item)}</ul>
        </>
      )}
      {done.length > 0 && (
        <>
          <h2 className={ui.h2} style={{ margin: "28px 0 8px" }}>{t("Разобрано за последний месяц")}</h2>
          <ul className={styles.list}>{done.map(item)}</ul>
        </>
      )}
      <p className={ui.muted} style={{ marginTop: 24 }}><Link href="/">{t("На главную")}</Link></p>
    </main>
  );
}
