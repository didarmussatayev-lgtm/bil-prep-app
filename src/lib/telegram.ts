// Уведомления админу в Telegram. Настройка — переменные окружения (на Railway: Variables):
//   TELEGRAM_BOT_TOKEN — токен бота от @BotFather (заявки «Не смог решить», достижения)
//   TELEGRAM_PAYMENTS_BOT_TOKEN — токен отдельного бота для оплат (кнопки «Подтверждаю / Отклонить»); принимается и под именем kaspi_telegram_bot; если не задан, используется TELEGRAM_BOT_TOKEN
//   TELEGRAM_CHAT_ID   — id чата (можно несколько через запятую, например два админа)
//   APP_URL            — адрес сайта для ссылки в сообщении (необязательно)
// Без переменных уведомления молча отключены. Отправка никогда не ломает основной запрос.

import { createHmac } from "node:crypto";

const API = () => process.env.TELEGRAM_API_BASE || "https://api.telegram.org"; // TELEGRAM_API_BASE — только для тестов

// токен платёжного бота: TELEGRAM_PAYMENTS_BOT_TOKEN, либо kaspi_telegram_bot / KASPI_TELEGRAM_BOT (как назван в Railway), иначе общий TELEGRAM_BOT_TOKEN
const paymentsToken = () =>
  process.env.TELEGRAM_PAYMENTS_BOT_TOKEN?.trim() || process.env.kaspi_telegram_bot?.trim() || process.env.KASPI_TELEGRAM_BOT?.trim() || process.env.TELEGRAM_BOT_TOKEN;
export const paymentsConfigured = () => !!paymentsToken() && chatIds().length > 0;

export const telegramConfigured = () => !!process.env.TELEGRAM_BOT_TOKEN && chatIds().length > 0;
export const chatIds = () => (process.env.TELEGRAM_CHAT_ID ?? "").split(",").map((s) => s.trim()).filter(Boolean);

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Отправляет HTML-сообщение всем админским чатам. Возвращает число доставленных; ошибки не бросает. */
export type TgButton = { text: string; data: string };

/** bot: "payments" — отправить отдельным ботом для оплат (TELEGRAM_PAYMENTS_BOT_TOKEN). */
export async function notifyAdmins(html: string, buttons?: TgButton[], bot: "main" | "payments" = "main"): Promise<{ sent: number; failed: number; error?: string }> {
  const token = bot === "payments" ? paymentsToken() : process.env.TELEGRAM_BOT_TOKEN;
  const ids = chatIds();
  if (!token || ids.length === 0) return { sent: 0, failed: 0, error: "not_configured" };
  let sent = 0, failed = 0, error: string | undefined;
  for (const chat_id of ids) {
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 7000);
      const res = await fetch(`${API()}/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id, text: html, parse_mode: "HTML", disable_web_page_preview: true,
          ...(buttons?.length ? { reply_markup: { inline_keyboard: [buttons.map((b) => ({ text: b.text, callback_data: b.data }))] } } : {}),
        }),
        signal: ctl.signal,
      });
      clearTimeout(timer);
      if (res.ok) sent += 1;
      else {
        failed += 1;
        const body = await res.json().catch(() => ({}));
        error = body?.description ?? `HTTP ${res.status}`;
        console.warn(`[telegram] chat ${chat_id}: ${error}`); // токен в лог не пишем
      }
    } catch (e) {
      failed += 1;
      error = (e as Error).name === "AbortError" ? "timeout" : "network";
      console.warn(`[telegram] chat ${chat_id}: ${error}`);
    }
  }
  return { sent, failed, error };
}

export type HelpNote = { taskId: string; topic: string; number: string | null; question: string; source: "practice" | "test"; note: string | null };
type HelpState = { total: number; open: Set<string> };

// Если ученик подряд отмечает несколько задач, шлём одно сообщение, а не по одному на каждую.
const BATCH_MS = 20_000;
const pending = new Map<string, { login: string; items: HelpNote[]; timer: ReturnType<typeof setTimeout> }>();

/** state — сколько заявок открыто всего и какие из этих задач ученик ещё не снял (за 20 секунд мог передумать или решить сам). */
export function queueHelpNotification(userId: string, login: string, item: HelpNote, state: (taskIds: string[]) => Promise<HelpState>) {
  if (!telegramConfigured()) return;
  const cur = pending.get(userId);
  if (cur) { cur.items = [...cur.items.filter((i) => i.taskId !== item.taskId), item]; return; }
  const entry = { login, items: [item], timer: setTimeout(async () => {
    pending.delete(userId);
    const st = await state(entry.items.map((i) => i.taskId)).catch(() => null);
    const isOpen = (i: HelpNote) => !st || st.open.has(i.taskId);
    const stillOpen = entry.items.filter(isOpen).length;
    const lines = entry.items.slice(0, 5).map((i) => {
      const q = i.question.replace(/\{([^{}]*)\}/g, "$1").trim().slice(0, 110);
      return `• ${esc(i.topic)}${i.number ? `, №${esc(i.number)}` : ""} (${i.source === "test" ? "тест" : "закрепление"})${isOpen(i) ? "" : " — <i>уже снята</i>"}` +
        `${q ? `\n  ${esc(q)}` : ""}${i.note ? `\n  💬 ${esc(i.note.slice(0, 160))}` : ""}`;
    });
    const more = entry.items.length > 5 ? `\n… и ещё ${entry.items.length - 5}` : "";
    const head = stillOpen === 0
      ? `↩️ <b>${esc(entry.login)}</b> — отметка «Не смог решить» уже снята (ученик передумал или решил сам). В «Заявках» её нет, но комментарий может пригодиться:`
      : `🙋 <b>${esc(entry.login)}</b> не смог решить (${stillOpen}):`;
    const total = st ? `\n\nВсего ждут разбора (все ученики): ${st.total}` : "";
    const link = process.env.APP_URL && stillOpen > 0 ? `\n\n${esc(process.env.APP_URL.replace(/\/$/, ""))}/admin/help` : "";
    void notifyAdmins(`${head}\n${lines.join("\n")}${more}${total}${link}`);
  }, BATCH_MS) };
  pending.set(userId, entry);
}

// Сообщения учеников преподавателю: несколько подряд от одного ученика — одним сообщением (окно 20 секунд).
const msgPending = new Map<string, { login: string; texts: string[]; timer: ReturnType<typeof setTimeout> }>();

export function queueStudentMessageNotification(userId: string, login: string, text: string) {
  if (!telegramConfigured()) return;
  const cur = msgPending.get(userId);
  if (cur) { cur.texts.push(text); return; }
  const entry = { login, texts: [text], timer: setTimeout(() => {
    msgPending.delete(userId);
    const lines = entry.texts.slice(-5).map((x) => `«${esc(x.slice(0, 400))}»`).join("\n");
    const link = process.env.APP_URL ? `\n\n${esc(process.env.APP_URL.replace(/\/$/, ""))}/admin/students/${userId}?tab=messages` : "";
    void notifyAdmins(`💬 <b>${esc(entry.login)}</b> написал(а) преподавателю:\n${lines}${link}`);
  }, BATCH_MS) };
  msgPending.set(userId, entry);
}

// Достижения учеников: одним сообщением на ученика (окно 20 секунд).
const achPending = new Map<string, { login: string; lines: string[]; timer: ReturnType<typeof setTimeout> }>();

export function queueAchievementNotification(userId: string, login: string, lines: string[]) {
  if (!telegramConfigured()) return;
  const cur = achPending.get(userId);
  if (cur) { cur.lines.push(...lines); return; }
  const entry = { login, lines: [...lines], timer: setTimeout(() => {
    achPending.delete(userId);
    void notifyAdmins(`🏆 <b>${esc(entry.login)}</b> получил:\n${[...new Set(entry.lines)].map((l) => `• ${esc(l)}`).join("\n")}`);
  }, BATCH_MS) };
  achPending.set(userId, entry);
}


/** Вызов Bot API платёжного бота (кнопки, ответы на нажатия, webhook). Токен в лог не пишем; ошибки не бросает. */
export async function tgCall(method: string, body: Record<string, unknown>): Promise<{ ok: boolean; description?: string; result?: unknown }> {
  const token = paymentsToken();
  if (!token) return { ok: false, description: "not_configured" };
  try {
    const res = await fetch(`${API()}/bot${token}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(7000) });
    return (await res.json().catch(() => ({ ok: false, description: `HTTP ${res.status}` }))) as { ok: boolean; description?: string; result?: unknown };
  } catch {
    return { ok: false, description: "network" };
  }
}

/** Секрет, которым Telegram подписывает запросы на наш webhook (заголовок X-Telegram-Bot-Api-Secret-Token). Выводится из токена бота. */
export function webhookSecret(): string {
  return createHmac("sha256", paymentsToken() ?? "").update("almath-telegram-webhook").digest("hex");
}
