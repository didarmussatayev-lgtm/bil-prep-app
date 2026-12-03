import "server-only";
import { prisma } from "@/lib/prisma";
import { hasParentData } from "@/lib/parents";

export type ParentRow = {
  id: string;
  login: string;
  createdAt: Date;
  parentName: string | null;
  childName: string | null;
  contactChannel: "whatsapp" | "telegram" | null;
  contactPhone: string | null;
  tariff: string | null; // указан вручную
  paidPlan: string | null; // тариф последней подтверждённой оплаты (если вручную не указан)
  accessUntil: Date | null;
  complete: boolean; // все обязательные поля заполнены
};

/** Все ученики с данными для отчётов родителям (демо-аккаунт не показываем). */
export async function loadParents(): Promise<ParentRow[]> {
  const users = await prisma.user.findMany({
    where: { role: "student", isDemo: false },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, login: true, createdAt: true, parentName: true, childName: true, contactChannel: true, contactPhone: true, tariff: true, accessUntil: true,
      payments: { where: { status: "paid" }, orderBy: { paidAt: "desc" }, take: 1, select: { plan: { select: { title: true } }, months: true } },
    },
  });
  return users.map((u) => {
    const p = u.payments[0];
    const paidPlan = p ? p.plan?.title ?? `${p.months} мес.` : null;
    return {
      id: u.id, login: u.login, createdAt: u.createdAt, parentName: u.parentName, childName: u.childName,
      contactChannel: u.contactChannel, contactPhone: u.contactPhone, tariff: u.tariff, paidPlan, accessUntil: u.accessUntil,
      complete: hasParentData(u) && !!(u.tariff || paidPlan),
    };
  });
}

export const tariffOf = (r: Pick<ParentRow, "tariff" | "paidPlan">) => r.tariff ?? (r.paidPlan ? `${r.paidPlan} (оплата)` : null);
