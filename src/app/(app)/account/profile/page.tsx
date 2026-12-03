import Link from "next/link";
import { redirect } from "next/navigation";
import ui from "@/components/student/ui.module.css";
import { ProfileForm } from "@/components/parents/ProfileForm";
import { requireUser } from "@/lib/auth/guards";
import { getT } from "@/lib/i18n/server";
import { prisma } from "@/lib/prisma";
import { formatPhone } from "@/lib/parents";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireUser();
  if (user.role !== "student") redirect("/");
  const t = await getT();
  const u = await prisma.user.findUnique({ where: { id: user.id }, select: { parentName: true, childName: true, contactChannel: true, contactPhone: true, isDemo: true } });
  return (
    <main className={ui.container}>
      <h1 className={ui.h1}>{t("Данные для родителей")}</h1>
      <p className={ui.lead}>{t("Раз в неделю будем присылать родителю отчёт: что пройдено, какие темы даются трудно. Укажите, кому и куда его отправлять.")}</p>
      {u?.isDemo ? (
        <p className={ui.callout}>{t("В демо-доступе эти данные не заполняются.")}</p>
      ) : (
        <ProfileForm initial={{ parentName: u?.parentName ?? "", childName: u?.childName ?? "", contactChannel: u?.contactChannel ?? "whatsapp", contactPhone: formatPhone(u?.contactPhone) }} />
      )}
      <p className={ui.muted} style={{ marginTop: 20 }}><Link href="/">{t("На главную")}</Link></p>
    </main>
  );
}
