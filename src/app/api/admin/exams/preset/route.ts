import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { EXAMS } from "@/lib/site-info";

// POST /api/admin/exams/preset — загрузить даты экзаменов из src/lib/site-info.ts (НИШ, РФМШ, БИЛ).
// Существующие записи с теми же кодами обновляются, остальные даты не трогаются.
export async function POST() {
  const g = await requireAdmin(); if (g.error) return g.error;
  for (const e of EXAMS) {
    const date = new Date(`${e.countdown}T00:00:00Z`);
    await prisma.examTarget.upsert({ where: { key: e.key }, update: { title: e.title, date }, create: { key: e.key, title: e.title, date } });
  }
  return NextResponse.json({ ok: true, count: EXAMS.length });
}
