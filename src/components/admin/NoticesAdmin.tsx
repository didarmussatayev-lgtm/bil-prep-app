"use client";
import { useCallback, useEffect, useState } from "react";
import { call, ConfirmDialog } from "./common";

type Notice = { id: string; title: string; body: string; titleKk: string | null; bodyKk: string | null; link: string | null; createdAt: string };
const empty = { title: "", body: "", titleKk: "", bodyKk: "", link: "" };

/** «Уведомления ученикам»: что нового на сайте. Опубликованное сразу видно всем ученикам (колокольчик в шапке). */
export function NoticesAdmin() {
  const [items, setItems] = useState<Notice[]>([]);
  const [students, setStudents] = useState(0);
  const [f, setF] = useState(empty);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<Notice | null>(null);

  const load = useCallback(async () => {
    try { const d = await call("/api/admin/notices"); setItems(d.items); setStudents(d.students); } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setInfo("");
    try {
      await call("/api/admin/notices", "POST", f);
      setF(empty);
      setInfo(`Опубликовано. Увидят все ученики (${students}) — у них в шапке загорится колокольчик.`);
      await load();
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  async function remove(n: Notice) {
    setDel(null);
    try { await call(`/api/admin/notices/${n.id}`, "DELETE"); await load(); } catch (err) { setError((err as Error).message); }
  }
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <details className="card" style={{ marginBottom: 16 }}>
      <summary style={{ cursor: "pointer", fontWeight: 700, minHeight: 28 }}>🔔 Уведомления ученикам{items.length ? ` · ${items.length}` : ""}</summary>
      <p className="muted" style={{ margin: "8px 0" }}>Сообщите, что добавлено на сайт: новые темы, книги, пробные варианты. Ученики увидят его в личном кабинете (колокольчик в шапке).</p>
      <form onSubmit={publish}>
        <label htmlFor="nt-title">Заголовок</label>
        <input id="nt-title" value={f.title} onChange={set("title")} maxLength={140} required placeholder="Добавлен «Казахский язык 5 класс»" style={{ width: "100%" }} />
        <label htmlFor="nt-body">Текст</label>
        <textarea id="nt-body" value={f.body} onChange={set("body")} maxLength={2000} rows={3} placeholder="33 урока с теорией, задачами и тестами." style={{ width: "100%" }} />
        <label htmlFor="nt-link">Ссылка на страницу сайта (необязательно)</label>
        <input id="nt-link" value={f.link} onChange={set("link")} maxLength={300} placeholder="/bil/nis-kazakh/learn" style={{ width: "100%" }} />
        <details style={{ margin: "8px 0" }}>
          <summary style={{ cursor: "pointer" }}>На казахском (необязательно — иначе покажем русский текст)</summary>
          <label htmlFor="nt-tkk">Тақырып</label>
          <input id="nt-tkk" value={f.titleKk} onChange={set("titleKk")} maxLength={140} style={{ width: "100%" }} />
          <label htmlFor="nt-bkk">Мәтін</label>
          <textarea id="nt-bkk" value={f.bodyKk} onChange={set("bodyKk")} maxLength={2000} rows={3} style={{ width: "100%" }} />
        </details>
        <button className="primary" type="submit" disabled={busy || f.title.trim().length < 3}>{busy ? "Публикуем…" : "Опубликовать"}</button>
      </form>
      {error && <p className="err" role="alert">{error}</p>}
      {info && <p className="ok" role="status">{info}</p>}
      {items.length > 0 && (
        <ul className="stack" style={{ listStyle: "none", padding: 0, margin: "14px 0 0" }}>
          {items.map((n) => (
            <li key={n.id} className="item" style={{ display: "flex", gap: 10, alignItems: "flex-start", justifyContent: "space-between" }}>
              <div style={{ minWidth: 0 }}>
                <b>{n.title}</b>
                <div className="muted" style={{ fontSize: 13 }}>{new Date(n.createdAt).toLocaleString("ru-RU", { timeZone: "Asia/Almaty" })}{n.link ? ` · ${n.link}` : ""}{n.titleKk ? " · есть каз." : ""}</div>
              </div>
              <button className="sm" onClick={() => setDel(n)}>Удалить</button>
            </li>
          ))}
        </ul>
      )}
      {del && <ConfirmDialog title="Удалить уведомление?" text={`«${del.title}» исчезнет у всех учеников.`} confirmLabel="Удалить" onConfirm={() => remove(del)} onCancel={() => setDel(null)} />}
    </details>
  );
}
