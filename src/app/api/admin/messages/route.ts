import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { migrateLegacyNotices } from "@/lib/messages";

export const dynamic = "force-dynamic";

/** Все переписки: ученик, последнее сообщение, сколько непрочитанных от ученика. Сначала — где есть непрочитанные. */
export async function GET() {
  const g = await requireAdmin(); if (g.error) return g.error;
  await migrateLegacyNotices();
  const [last, unread] = await Promise.all([
    prisma.message.groupBy({ by: ["userId"], _max: { createdAt: true } }),
    prisma.message.groupBy({ by: ["userId"], where: { fromStudent: true, readAt: null }, _count: true }),
  ]);
  const unreadOf = new Map(unread.map((u) => [u.userId, u._count]));
  const users = await prisma.user.findMany({ where: { id: { in: last.map((l) => l.userId) } }, select: { id: true, login: true, childName: true } });
  const lastMsgs = await Promise.all(last.map((l) => prisma.message.findFirst({ where: { userId: l.userId }, orderBy: { createdAt: "desc" }, select: { body: true, fromStudent: true, createdAt: true } })));
  const items = last.map((l, i) => {
    const u = users.find((x) => x.id === l.userId);
    const m = lastMsgs[i];
    return { userId: l.userId, login: u?.login ?? "?", childName: u?.childName ?? null, unread: unreadOf.get(l.userId) ?? 0, last: m };
  }).sort((a, b) => (b.unread > 0 ? 1 : 0) - (a.unread > 0 ? 1 : 0) || +new Date(b.last?.createdAt ?? 0) - +new Date(a.last?.createdAt ?? 0));
  return NextResponse.json(items);
}
