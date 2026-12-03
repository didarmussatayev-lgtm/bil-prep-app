import { requireAdmin } from "@/lib/admin";
import { loadParents, tariffOf } from "@/lib/admin-parents";
import { CHANNEL_LABEL, contactLink, formatPhone } from "@/lib/parents";

export const dynamic = "force-dynamic";

// GET /api/admin/parents/export — CSV для Excel (UTF-8 с BOM, разделитель «;»)
export async function GET() {
  const g = await requireAdmin(); if (g.error) return g.error;
  const rows = await loadParents();
  const esc = (v: string) => (/[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const date = (d: Date | null) => (d ? d.toLocaleDateString("ru-RU", { timeZone: "Asia/Almaty" }) : "");
  const head = ["Имя родителя", "Имя ученика", "Логин", "Дата регистрации", "Тариф", "Доступ до", "Мессенджер", "Номер", "Ссылка"];
  const lines = rows.map((r) => [
    r.parentName ?? "", r.childName ?? "", r.login, date(r.createdAt), tariffOf(r) ?? "", date(r.accessUntil),
    r.contactChannel ? CHANNEL_LABEL[r.contactChannel] : "", formatPhone(r.contactPhone), contactLink(r.contactChannel, r.contactPhone) ?? "",
  ].map(esc).join(";"));
  const csv = "﻿" + [head.join(";"), ...lines].join("\r\n");
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="parents-${stamp}.csv"`, "Cache-Control": "no-store" },
  });
}
