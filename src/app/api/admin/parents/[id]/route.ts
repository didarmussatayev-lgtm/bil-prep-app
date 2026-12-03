import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { CHANNELS, TARIFFS, normalizePhone } from "@/lib/parents";

const schema = z.object({
  parentName: z.string().trim().max(80),
  childName: z.string().trim().max(80),
  contactChannel: z.enum(CHANNELS).nullable(),
  contactPhone: z.string().max(40),
  tariff: z.enum(TARIFFS).nullable(),
});

// PATCH /api/admin/parents/[id] — админ правит данные для отчётов (пустая строка = очистить поле)
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await requireAdmin(); if (g.error) return g.error;
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Проверьте поля" }, { status: 400 });
  const d = parsed.data;
  const phone = d.contactPhone.trim() ? normalizePhone(d.contactPhone) : null;
  if (d.contactPhone.trim() && !phone) return NextResponse.json({ error: "Номер должен быть казахстанским: 8 7XX XXX XX XX" }, { status: 400 });
  const u = await prisma.user.findFirst({ where: { id, role: "student" }, select: { id: true } });
  if (!u) return NextResponse.json({ error: "Ученик не найден" }, { status: 404 });
  await prisma.user.update({
    where: { id: u.id },
    data: { parentName: d.parentName || null, childName: d.childName || null, contactChannel: d.contactChannel, contactPhone: phone, tariff: d.tariff },
  });
  return NextResponse.json({ ok: true });
}
