import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth/guards";
import { unreadNotices } from "@/lib/notices";
import { unreadForStudent } from "@/lib/messages";

export const dynamic = "force-dynamic";

// GET /api/notices/unread — числа для шапки ученика: непрочитанные уведомления (колокольчик) и ответы преподавателя (чат)
export async function GET() {
  try {
    const user = await requireApiUser();
    if (user.role !== "student") return NextResponse.json({ unread: 0, messages: 0 });
    const [unread, messages] = await Promise.all([unreadNotices(user.id), unreadForStudent(user.id)]);
    return NextResponse.json({ unread, messages });
  } catch (e) {
    return handleApiError(e);
  }
}
