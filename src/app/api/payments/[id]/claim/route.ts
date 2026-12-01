import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth/guards";
import { claimTransfer } from "@/lib/payments/service";

// POST /api/payments/:id/claim — ученик нажал «Я оплатил(а)» после перевода на Kaspi
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser("student");
    const sent = await claimTransfer((await params).id, user.id);
    return NextResponse.json({ ok: true, alreadySent: !sent });
  } catch (e) {
    return handleApiError(e);
  }
}
