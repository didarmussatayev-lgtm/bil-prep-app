import Link from "next/link";
import { getNextStep } from "@/lib/student/next-step";
import ui from "@/components/student/ui.module.css";
import styles from "@/components/notices/notices.module.css";
import { requireUser } from "@/lib/auth/guards";
import { getLang, getT } from "@/lib/i18n/server";
import { prisma } from "@/lib/prisma";
import { noticesFor } from "@/lib/notices";

export const dynamic = "force-dynamic";

/** «Уведомления»: что нового добавлено на сайт. Открытие страницы отмечает всё прочитанным. */
export default async function NotificationsPage() {
  const user = await requireUser();
  const t = await getT();
  const lang = await getLang();
  const [me, notices] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { noticesSeenAt: true } }),
    prisma.notice.findMany({ where: noticesFor(user.id), orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  const seen = me?.noticesSeenAt ?? new Date(Date.now() - 30 * 86_400_000);
  if (user.role === "student") await prisma.user.update({ where: { id: user.id }, data: { noticesSeenAt: new Date() } });
  const date = (d: Date) => d.toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU", { day: "numeric", month: "long", year: "numeric" });

  return (
    <main className={ui.container}>
      <h1 className={ui.h1}>{t("Уведомления")}</h1>
      <p className={ui.lead}>{t("Здесь появляется всё новое, что добавлено на сайт: темы, книги, пробные варианты.")}{" "}<Link href="/messages">{t("Переписка с преподавателем")} →</Link></p>
      {notices.length === 0 ? (
        <>
  <p className={ui.callout}>{t("Пока уведомлений нет.")}</p>
          <p><Link href={(await getNextStep(user.id))?.href ?? "/"} className={ui.btn}>{t("К задачам")} →</Link></p>
        </>
      ) : (
        <ul className={styles.list}>
          {notices.map((n) => {
            const isNew = n.createdAt > seen;
            const title = (lang === "kk" && n.titleKk) || n.title;
            const body = (lang === "kk" && n.bodyKk) || n.body;
            return (
              <li key={n.id} className={`${styles.item} ${isNew ? styles.itemNew : ""} ${n.userId ? styles.itemPersonal : ""}`}>
                <div className={styles.itemHead}>
                  <h2 className={styles.itemTitle}>{isNew && <span className={styles.newTag}>{t("Новое")}</span>}{n.userId && <span className={styles.personalTag}>{t("Лично вам")}</span>}{title}</h2>
                  <time className={styles.itemDate} dateTime={n.createdAt.toISOString()}>{date(n.createdAt)}</time>
                </div>
                {body && <p className={styles.itemBody} style={{ whiteSpace: "pre-wrap" }}>{body}</p>}
                {n.link && <Link href={n.link} className={styles.itemLink}>{t("Открыть")} →</Link>}
              </li>
            );
          })}
        </ul>
      )}
      <p className={ui.muted} style={{ marginTop: 24 }}><Link href="/">{t("На главную")}</Link></p>
    </main>
  );
}
