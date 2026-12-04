import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { safeLink } from "@/lib/notices";
import { MESSAGE_MAX, openThread } from "@/lib/messages";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

/** Переписка с учеником (сообщения ученика отмечаются прочитанными). */
export async function GET(_: Request, { params }: Ctx) {
  const g = await requireAdmin(); if (g.error) return g.error;
  const { id } = await params;
  const u = await prisma.user.findFirst({ where: { id, role: "student" }, select: { id: true } });
  if (!u) return NextResponse.json({ error: "Ученик не найден" }, { status: 404 });
  return NextResponse.json(await openThread(id, "admin"));
}

const schema = z.object({ text: z.string().trim().min(1).max(MESSAGE_MAX), link: z.string().max(300).optional() });

/** Ответить / написать ученику: сообщение появится у него в «Сообщениях» (значок чата в шапке). */
export async function POST(req: Request, { params }: Ctx) {
  const g = await requireAdmin(); if (g.error) return g.error;
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Напишите текст сообщения (до 2000 символов)" }, { status: 400 });
  const u = await prisma.user.findFirst({ where: { id, role: "student", isDemo: false }, select: { id: true } });
  if (!u) return NextResponse.json({ error: "Ученик не найден" }, { status: 404 });
  const link = parsed.data.link?.trim() ? safeLink(parsed.data.link) : null;
  if (parsed.data.link?.trim() && !link) return NextResponse.json({ error: "Ссылка — только на страницу этого сайта, например /bil/nis-math/practice" }, { status: 400 });
  const m = await prisma.message.create({ data: { userId: id, fromStudent: false, body: parsed.data.text, link } });
  return NextResponse.json({ id: m.id });
}
