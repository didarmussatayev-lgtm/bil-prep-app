import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/auth/guards";
import { getT } from "@/lib/i18n/server";
import { MESSAGE_MAX, STUDENT_HOURLY_LIMIT, openThread } from "@/lib/messages";
import { queueStudentMessageNotification } from "@/lib/telegram";

export const dynamic = "force-dynamic";

// GET /api/messages — переписка ученика с преподавателем (ответы преподавателя отмечаются прочитанными)
export async function GET() {
  try {
    const user = await requireApiUser("student");
    return NextResponse.json({ items: await openThread(user.id, "student") });
  } catch (e) {
    return handleApiError(e);
  }
}

const schema = z.object({ text: z.string().trim().min(1).max(MESSAGE_MAX) });

// POST /api/messages — ученик пишет преподавателю
export async function POST(req: Request) {
  try {
    const user = await requireApiUser("student");
    const t = await getT();
    const u = await prisma.user.findUnique({ where: { id: user.id }, select: { isDemo: true } });
    if (u?.isDemo) return NextResponse.json({ error: t("В демо-доступе писать преподавателю нельзя") }, { status: 403 });
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: t("Напишите сообщение (до 2000 символов)") }, { status: 400 });
    const recent = await prisma.message.count({ where: { userId: user.id, fromStudent: true, createdAt: { gt: new Date(Date.now() - 3_600_000) } } });
    if (recent >= STUDENT_HOURLY_LIMIT) return NextResponse.json({ error: t("Слишком много сообщений подряд. Попробуйте через час или напишите в WhatsApp поддержки.") }, { status: 429 });
    const m = await prisma.message.create({ data: { userId: user.id, fromStudent: true, body: parsed.data.text } });
    queueStudentMessageNotification(user.id, user.login, parsed.data.text);
    return NextResponse.json({ id: m.id });
  } catch (e) {
    return handleApiError(e);
  }
}
