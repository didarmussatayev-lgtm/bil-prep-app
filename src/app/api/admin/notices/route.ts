import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { safeLink } from "@/lib/notices";

export const dynamic = "force-dynamic";

// GET /api/admin/notices — последние уведомления ученикам
export async function GET() {
  const g = await requireAdmin(); if (g.error) return g.error;
  const items = await prisma.notice.findMany({ where: { userId: null }, orderBy: { createdAt: "desc" }, take: 100 });
  const students = await prisma.user.count({ where: { role: "student", isDemo: false } });
  return NextResponse.json({ items, students });
}

const schema = z.object({
  title: z.string().trim().min(3).max(140),
  body: z.string().trim().max(2000).default(""),
  titleKk: z.string().trim().max(140).optional(),
  bodyKk: z.string().trim().max(2000).optional(),
  link: z.string().max(300).optional(),
});

// POST /api/admin/notices — опубликовать уведомление: его сразу увидят все ученики (колокольчик в шапке)
export async function POST(req: Request) {
  const g = await requireAdmin(); if (g.error) return g.error;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Заголовок: от 3 до 140 символов" }, { status: 400 });
  const d = parsed.data;
  if (d.link?.trim() && !safeLink(d.link)) return NextResponse.json({ error: "Ссылка — только на страницу сайта, например /bil/nis-kazakh/learn" }, { status: 400 });
  const n = await prisma.notice.create({
    data: { title: d.title, body: d.body, titleKk: d.titleKk || null, bodyKk: d.bodyKk || null, link: safeLink(d.link) },
  });
  return NextResponse.json(n, { status: 201 });
}
