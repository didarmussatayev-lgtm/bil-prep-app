import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { safeLink } from "@/lib/notices";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const PERSONAL_TITLE = "Сообщение от преподавателя";
const PERSONAL_TITLE_KK = "Мұғалімнен хабарлама";

/** Личные сообщения ученику: список (с отметкой «прочитано»). */
export async function GET(_: Request, { params }: Ctx) {
  const g = await requireAdmin(); if (g.error) return g.error;
  const { id } = await params;
  const u = await prisma.user.findFirst({ where: { id, role: "student" }, select: { noticesSeenAt: true } });
  if (!u) return NextResponse.json({ error: "Ученик не найден" }, { status: 404 });
  const items = await prisma.notice.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, body: true, link: true, createdAt: true } });
  return NextResponse.json(items.map((n) => ({ ...n, read: !!u.noticesSeenAt && u.noticesSeenAt >= n.createdAt })));
}

const schema = z.object({ text: z.string().trim().min(1).max(2000), link: z.string().max(300).optional() });

/** Написать ученику: сообщение появится у него в «Уведомлениях» (колокольчик в шапке). */
export async function POST(req: Request, { params }: Ctx) {
  const g = await requireAdmin(); if (g.error) return g.error;
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Напишите текст сообщения (до 2000 символов)" }, { status: 400 });
  const u = await prisma.user.findFirst({ where: { id, role: "student", isDemo: false }, select: { id: true } });
  if (!u) return NextResponse.json({ error: "Ученик не найден" }, { status: 404 });
  const link = parsed.data.link?.trim() ? safeLink(parsed.data.link) : null;
  if (parsed.data.link?.trim() && !link) return NextResponse.json({ error: "Ссылка — только на страницу этого сайта, например /bil/nis-math/practice" }, { status: 400 });
  const n = await prisma.notice.create({ data: { userId: id, title: PERSONAL_TITLE, titleKk: PERSONAL_TITLE_KK, body: parsed.data.text, link } });
  return NextResponse.json({ id: n.id });
}
