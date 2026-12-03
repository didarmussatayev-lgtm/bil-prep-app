import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";

// DELETE /api/admin/notices/[id] — убрать уведомление у всех учеников
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await requireAdmin(); if (g.error) return g.error;
  const { id } = await params;
  await prisma.notice.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
