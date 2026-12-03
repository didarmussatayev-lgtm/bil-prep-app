import Link from "next/link";
import ui from "@/components/student/ui.module.css";
import { prisma } from "@/lib/prisma";
import { getT } from "@/lib/i18n/server";
import { hasParentData } from "@/lib/parents";
import styles from "./parents.module.css";

/** Напоминание на главной, пока не заполнены данные для отчётов родителям. */
export async function ParentDataBanner({ userId }: { userId: string }) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { parentName: true, childName: true, contactChannel: true, contactPhone: true, isDemo: true } });
  if (!u || u.isDemo || hasParentData(u)) return null;
  const t = await getT();
  return (
    <div className={styles.banner} role="note">
      <p>{t("Укажите имя родителя и номер WhatsApp или Telegram — туда будем присылать отчёт за неделю.")}</p>
      <Link href="/account/profile" className={ui.btn}>{t("Заполнить")}</Link>
    </div>
  );
}
