import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";

/**
 * Удалить выбранных учеников вместе с прогрессом, тестами, заявками и оплатами. POST { studentIds }
 * Админов и демо-аккаунт так удалить нельзя.
 */
export async function POST(req: Request) {
  const g = await requireAdmin(); if (g.error) return g.error;
  const body = await req.json().catch(() => null);
  const ids: string[] = Array.isArray(body?.studentIds) ? body.studentIds.filter((x: unknown) => typeof x === "string").slice(0, 500) : [];
  if (!ids.length) return NextResponse.json({ error: "Выберите учеников" }, { status: 400 });
  const res = await prisma.user.deleteMany({ where: { id: { in: ids }, role: "student", isDemo: false } });
  return NextResponse.json({ deleted: res.count, skipped: ids.length - res.count });
}
