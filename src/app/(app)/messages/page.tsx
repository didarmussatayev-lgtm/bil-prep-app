import Link from "next/link";
import { redirect } from "next/navigation";
import ui from "@/components/student/ui.module.css";
import { StudentChat } from "@/components/messages/StudentChat";
import { requireUser } from "@/lib/auth/guards";
import { getT } from "@/lib/i18n/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** «Сообщения»: переписка ученика с преподавателем. */
export default async function MessagesPage() {
  const user = await requireUser();
  if (user.role !== "student") redirect("/");
  const t = await getT();
  const u = await prisma.user.findUnique({ where: { id: user.id }, select: { isDemo: true } });
  return (
    <main className={ui.container}>
      <h1 className={ui.h1}>{t("Сообщения преподавателю")}</h1>
      <p className={ui.lead}>
        {t("Задайте вопрос по теме или задаче — преподаватель ответит здесь, а у значка чата в шапке появится число новых сообщений.")}{" "}
        <Link href="/account/help">{t("Мои задачи на разбор")}</Link>
      </p>
      <StudentChat demo={!!u?.isDemo} />
    </main>
  );
}
