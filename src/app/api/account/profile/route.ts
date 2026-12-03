import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, handleApiError, requireApiUser } from "@/lib/auth/guards";
import { PARENT_FIELDS_ERROR, parentFieldsSchema } from "@/lib/parents";

// POST /api/account/profile { parentName, childName, contactChannel, contactPhone } — ученик сам заполняет данные для отчётов родителям
export async function POST(req: Request) {
  try {
    const user = await requireApiUser("student");
    const row = await prisma.user.findUnique({ where: { id: user.id }, select: { isDemo: true } });
    if (row?.isDemo) throw new ApiError(403, "В демо-доступе данные не сохраняются");
    const parsed = parentFieldsSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, PARENT_FIELDS_ERROR);
    await prisma.user.update({ where: { id: user.id }, data: parsed.data });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleApiError(e);
  }
}
