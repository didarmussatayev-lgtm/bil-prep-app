import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";

/** Удалить личное сообщение ученику (пропадёт у него из уведомлений). */
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string; msgId: string }> }) {
  const g = await requireAdmin(); if (g.error) return g.error;
  const { id, msgId } = await params;
  const r = await prisma.notice.deleteMany({ where: { id: msgId, userId: id } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Сообщение не найдено" }, { status: 404 });
}
