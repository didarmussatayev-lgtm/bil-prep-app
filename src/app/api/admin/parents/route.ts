import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { loadParents } from "@/lib/admin-parents";

export const dynamic = "force-dynamic";

// GET /api/admin/parents?q=&filter=all|missing — дашборд «Родители»: контакты для отчётов
export async function GET(req: Request) {
  const g = await requireAdmin(); if (g.error) return g.error;
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim().toLowerCase();
  const filter = sp.get("filter") ?? "all";
  const all = await loadParents();
  let rows = all;
  if (q) {
    const digits = q.replace(/\D/g, "");
    rows = rows.filter((r) =>
      r.login.includes(q) || (r.parentName ?? "").toLowerCase().includes(q) || (r.childName ?? "").toLowerCase().includes(q) ||
      (digits.length >= 3 && (r.contactPhone ?? "").includes(digits)));
  }
  if (filter === "missing") rows = rows.filter((r) => !r.complete);
  if (filter === "whatsapp" || filter === "telegram") rows = rows.filter((r) => r.contactChannel === filter);
  return NextResponse.json({ items: rows, total: all.length, missing: all.filter((r) => !r.complete).length });
}
