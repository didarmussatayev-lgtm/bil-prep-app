import "server-only";
import { prisma } from "@/lib/prisma";

/** Переписка ученик ↔ преподаватель. Одна ветка на ученика; readAt ставит другая сторона, когда открывает ветку. */

export const MESSAGE_MAX = 2000;
export const STUDENT_HOURLY_LIMIT = 30; // защита от случайного флуда

// Личные сообщения раньше хранились как Notice с userId — один раз переносим их в переписку.
let migrated: Promise<void> | null = null;
export function migrateLegacyNotices(): Promise<void> {
  migrated ??= (async () => {
    const old = await prisma.notice.findMany({ where: { userId: { not: null } }, select: { id: true, userId: true, body: true, link: true, createdAt: true, user: { select: { noticesSeenAt: true } } } });
    if (!old.length) return;
    await prisma.$transaction([
      prisma.message.createMany({
        data: old.map((n) => ({
          userId: n.userId!, fromStudent: false, body: n.body, link: n.link, createdAt: n.createdAt,
          readAt: n.user?.noticesSeenAt && n.user.noticesSeenAt >= n.createdAt ? n.user.noticesSeenAt : null,
        })),
      }),
      prisma.notice.deleteMany({ where: { id: { in: old.map((n) => n.id) } } }),
    ]);
  })().catch((e) => { migrated = null; console.error("[messages] migrate", e); });
  return migrated;
}

/** Непрочитанные ответы преподавателя у ученика. */
export async function unreadForStudent(userId: string) {
  await migrateLegacyNotices();
  return prisma.message.count({ where: { userId, fromStudent: false, readAt: null } });
}

/** Непрочитанные сообщения учеников у преподавателя. */
export async function unreadForAdmin() {
  await migrateLegacyNotices();
  return prisma.message.count({ where: { fromStudent: true, readAt: null } });
}

export type ThreadMessage = { id: string; fromStudent: boolean; body: string; link: string | null; createdAt: Date; readAt: Date | null };

/** Ветка ученика (последние 200, по времени). Открывшая сторона отмечает прочитанными сообщения другой стороны. */
export async function openThread(userId: string, viewer: "student" | "admin"): Promise<ThreadMessage[]> {
  await migrateLegacyNotices();
  await prisma.message.updateMany({ where: { userId, fromStudent: viewer === "admin", readAt: null }, data: { readAt: new Date() } });
  const rows = await prisma.message.findMany({
    where: { userId }, orderBy: { createdAt: "desc" }, take: 200,
    select: { id: true, fromStudent: true, body: true, link: true, createdAt: true, readAt: true },
  });
  return rows.reverse();
}
