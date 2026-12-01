"use client";
import { useEffect, useState } from "react";
import { call } from "./common";

/** Статус уведомлений в Telegram и кнопка «Проверить» (после смены токена или chat id). */
export function TelegramStatus() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [buttons, setButtons] = useState<boolean | null>(null);
  const [bot, setBot] = useState<string | null>(null);
  const [other, setOther] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  useEffect(() => {
    call("/api/admin/telegram").then((d) => setConfigured(d.configured)).catch(() => setConfigured(false));
    call("/api/admin/telegram/webhook").then((d) => { setButtons(!!d.active); setBot(d.bot ?? null); setOther(!!d.otherWebhook); setLastError(d.lastError ?? null); }).catch(() => setButtons(false));
  }, []);
  async function testPayments() {
    setBusy(true); setMsg("");
    try { await call("/api/admin/telegram/webhook", "PUT"); setMsg("Сообщение от платёжного бота отправлено — проверьте Telegram."); }
    catch (e) { setMsg(`Не получилось: ${(e as Error).message}`); }
    setBusy(false);
  }
  async function disableButtons() {
    if (!confirm("Выключить кнопки в Telegram? Сообщения будут приходить без кнопок.")) return;
    setBusy(true); setMsg("");
    try { await call("/api/admin/telegram/webhook", "DELETE"); setButtons(false); setOther(false); setMsg("Кнопки выключены."); }
    catch (e) { setMsg(`Не получилось: ${(e as Error).message}`); }
    setBusy(false);
  }
  async function enableButtons() {
    setBusy(true); setMsg("");
    try { await call("/api/admin/telegram/webhook", "POST"); setButtons(true); setMsg("Кнопки включены: под сообщением об оплате появятся «Подтверждаю» и «Отклонить»."); }
    catch (e) { setMsg(`Не получилось: ${(e as Error).message}`); }
    setBusy(false);
  }
  if (configured === null) return null;
  async function test() {
    setBusy(true); setMsg("");
    try { await call("/api/admin/telegram", "POST"); setMsg("Сообщение отправлено — проверьте Telegram."); }
    catch (e) { setMsg(`Не получилось: ${(e as Error).message}`); }
    setBusy(false);
  }
  return (
    <div className="card" style={{ marginTop: 18 }}>
      <b>🔔 Уведомления в Telegram: {configured ? <span className="ok">подключены</span> : <span className="err">не настроены</span>}</b>
      <p className="muted" style={{ margin: "4px 0 8px", fontSize: 14 }}>
        {configured ? "Новые заявки «Не смог решить» приходят в чат (несколько подряд от одного ученика — одним сообщением)." : "Задайте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID в переменных окружения Railway."}
      </p>
      {configured && <button className="sm" onClick={test} disabled={busy}>{busy ? "Отправляем…" : "Отправить тестовое сообщение"}</button>}
      {configured && (
        <p style={{ margin: "10px 0 0" }}>
          Платёжный бот (оплаты и кнопки): <b>{bot ? `@${bot}` : "не удалось определить"}</b>. Токен берётся из переменной kaspi_telegram_bot (или TELEGRAM_PAYMENTS_BOT_TOKEN), а если их нет — из TELEGRAM_BOT_TOKEN.{" "}<button className="sm" onClick={testPayments} disabled={busy}>Проверить платёжный бот</button>
        </p>
      )}
      {configured && (
        <p style={{ margin: "10px 0 0" }}>
          Кнопки «Подтверждаю / Отклонить» в Telegram: {buttons ? <span className="ok">включены</span> : <span className="err">выключены</span>}{" "}
          {!buttons && <button className="sm primary" onClick={enableButtons} disabled={busy}>Включить кнопки</button>}{" "}
          {buttons && <button className="sm" onClick={enableButtons} disabled={busy}>Обновить подключение</button>}{" "}
          {buttons && <button className="sm" onClick={disableButtons} disabled={busy}>Выключить кнопки</button>}
          {lastError && <span className="err" style={{ display: "block", marginTop: 4, fontSize: 13 }}>Telegram не смог доставить нажатие: {lastError}. Нажмите «Выключить кнопки», затем «Включить кнопки».</span>}
          {other && !buttons && <span className="muted" style={{ display: "block", marginTop: 4, fontSize: 13 }}>У этого бота уже стоит чужой адрес приёма. «Включить кнопки» заменит его: убедитесь, что бот не используется в другом проекте.</span>}
        </p>
      )}
      {msg && <p role="status" style={{ margin: "8px 0 0" }}>{msg}</p>}
    </div>
  );
}
