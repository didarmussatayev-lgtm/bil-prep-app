import "server-only";
import { prisma } from "@/lib/prisma";

/** Уведомления ученика: общие (для всех) и личные сообщения преподавателя ему. */
export const noticesFor = (userId: string) => ({ OR: [{ userId: null }, { userId }] });

/** Сколько уведомлений опубликовано после того, как ученик последний раз открывал список (новый ученик видит только свежие — за 30 дней). */
export async function unreadNotices(userId: string): Promise<number> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { noticesSeenAt: true } });
  if (!u) return 0;
  const since = u.noticesSeenAt ?? new Date(Date.now() - 30 * 86_400_000);
  return prisma.notice.count({ where: { createdAt: { gt: since }, ...noticesFor(userId) } });
}

/** Безопасная внутренняя ссылка: только пути сайта, без внешних адресов. */
export function safeLink(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim();
  if (!v) return null;
  try {
    const u = new URL(v, "https://x.local");
    if (u.origin !== "https://x.local") return null; // внешний адрес
    return (u.pathname + u.search + u.hash).slice(0, 300);
  } catch {
    return null;
  }
}
