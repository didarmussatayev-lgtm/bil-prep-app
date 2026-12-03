import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth/guards";
import { unreadNotices } from "@/lib/notices";

export const dynamic = "force-dynamic";

// GET /api/notices/unread — число непрочитанных уведомлений для колокольчика
export async function GET() {
  try {
    const user = await requireApiUser();
    return NextResponse.json({ unread: user.role === "student" ? await unreadNotices(user.id) : 0 });
  } catch (e) {
    return handleApiError(e);
  }
}
