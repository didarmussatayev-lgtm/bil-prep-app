import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { settle } from "@/lib/payments/service";
import { prisma } from "@/lib/prisma";
import { chatIds, esc, tgCall, webhookSecret } from "@/lib/telegram";

// POST /api/telegram/webhook — Telegram присылает сюда нажатия кнопок «Подтверждаю / Отклонить» под сообщением об оплате.
// Публичный путь (см. middleware): защита — секретный заголовок от Telegram и список разрешённых чатов (TELEGRAM_CHAT_ID).
export async function POST(req: Request) {
  const got = Buffer.from(req.headers.get("x-telegram-bot-api-secret-token") ?? "");
  const want = Buffer.from(webhookSecret());
  if (got.length !== want.length || !timingSafeEqual(got, want)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const update = (await req.json().catch(() => null)) as {
    callback_query?: { id: string; data?: string; message?: { message_id: number; chat: { id: number | string }; text?: string } };
  } | null;
  const cq = update?.callback_query;
  if (!cq?.data || !cq.message) return NextResponse.json({ ok: true });

  const chatId = String(cq.message.chat.id);
  if (!chatIds().includes(chatId)) {
    await tgCall("answerCallbackQuery", { callback_query_id: cq.id, text: "Нет доступа", show_alert: true });
    return NextResponse.json({ ok: true });
  }

  const m = /^pay:(ok|no):([\w-]{10,40})$/.exec(cq.data);
  if (!m) {
    await tgCall("answerCallbackQuery", { callback_query_id: cq.id });
    return NextResponse.json({ ok: true });
  }
  const [, action, paymentId] = m;

  const p = await prisma.payment.findUnique({ where: { id: paymentId }, select: { id: true, status: true, method: true, user: { select: { login: true } } } });
  let line: string;
  if (!p || p.method !== "transfer") line = "⚠️ Платёж не найден";
  else if (p.status === "paid") line = "✅ Уже подтверждён";
  else if (p.status !== "pending" && p.status !== "lost") line = "❌ Уже обработан (отклонён)";
  else {
    const done = await settle(p.id, action === "ok" ? "paid" : "failed", { note: action === "ok" ? "Подтверждено через Telegram" : "Отклонено через Telegram" });
    line = !done ? "⚠️ Уже обработан" : action === "ok" ? "✅ Подтверждено: доступ открыт" : "❌ Отклонено";
  }

  await tgCall("answerCallbackQuery", { callback_query_id: cq.id, text: line.replace(/^\S+\s/, "") });
  // убираем кнопки и дописываем результат в то же сообщение
  const text = (cq.message.text ?? "") + `\n\n<b>${esc(line)}</b>`;
  await tgCall("editMessageText", { chat_id: cq.message.chat.id, message_id: cq.message.message_id, text, parse_mode: "HTML", reply_markup: { inline_keyboard: [] } });
  return NextResponse.json({ ok: true });
}
