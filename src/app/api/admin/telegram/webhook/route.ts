import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { telegramConfigured, tgCall, webhookSecret } from "@/lib/telegram";

const publicOrigin = (req: Request) => {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  const proto = req.headers.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
};

// GET — подключены ли кнопки (webhook указывает на наш сайт)
export async function GET(req: Request) {
  const g = await requireAdmin(); if (g.error) return g.error;
  if (!telegramConfigured()) return NextResponse.json({ configured: false, active: false });
  const [info, me] = await Promise.all([tgCall("getWebhookInfo", {}), tgCall("getMe", {})]);
  const url = (info.result as { url?: string } | undefined)?.url ?? "";
  const bot = (me.result as { username?: string } | undefined)?.username ?? null;
  return NextResponse.json({ configured: true, active: url === `${publicOrigin(req)}/api/telegram/webhook`, bot, otherWebhook: !!url && url !== `${publicOrigin(req)}/api/telegram/webhook` });
}

// POST — подключить кнопки: сообщаем Telegram адрес нашего webhook и секрет
export async function POST(req: Request) {
  const g = await requireAdmin(); if (g.error) return g.error;
  if (!telegramConfigured()) return NextResponse.json({ ok: false, error: "Не заданы TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID" }, { status: 400 });
  const r = await tgCall("setWebhook", { url: `${publicOrigin(req)}/api/telegram/webhook`, secret_token: webhookSecret(), allowed_updates: ["callback_query"], drop_pending_updates: true });
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ ok: false, error: r.description ?? "Telegram не принял адрес" }, { status: 502 });
}

// DELETE — выключить кнопки: убрать webhook у бота (бот снова может читать события обычным способом)
export async function DELETE() {
  const g = await requireAdmin(); if (g.error) return g.error;
  const r = await tgCall("deleteWebhook", { drop_pending_updates: false });
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ ok: false, error: r.description ?? "Telegram не ответил" }, { status: 502 });
}
