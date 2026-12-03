"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { call } from "./common";
import { CHANNEL_LABEL, TARIFFS, contactLink, formatPhone, type Channel } from "@/lib/parents";

type Row = {
  id: string; login: string; createdAt: string; parentName: string | null; childName: string | null;
  contactChannel: Channel | null; contactPhone: string | null; tariff: string | null; paidPlan: string | null;
  accessUntil: string | null; complete: boolean;
};
type Data = { items: Row[]; total: number; missing: number };
type Draft = { parentName: string; childName: string; contactChannel: Channel | ""; contactPhone: string; tariff: string };

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("ru-RU", { timeZone: "Asia/Almaty" }) : "—");
const tariffOf = (r: Row) => r.tariff ?? (r.paidPlan ? `${r.paidPlan} (оплата)` : null);
const Missing = () => <span className="tag warn">не указано</span>;

/** Дашборд «Родители»: кому и куда отправлять еженедельные отчёты. */
export function ParentsView() {
  const [q, setQ] = useState("");
  const [qd, setQd] = useState("");
  const [filter, setFilter] = useState("all");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState<{ id: string; login: string; d: Draft } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { const t = setTimeout(() => setQd(q), 250); return () => clearTimeout(t); }, [q]);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const n = ++seq.current;
    try {
      const d = await call(`/api/admin/parents?${new URLSearchParams({ q: qd, filter })}`);
      if (n === seq.current) { setData(d); setError(""); }
    } catch (e) { if (n === seq.current) setError((e as Error).message); }
  }, [qd, filter]);
  useEffect(() => { void load(); }, [load]);

  const open = (r: Row) => setEdit({
    id: r.id, login: r.login,
    d: { parentName: r.parentName ?? "", childName: r.childName ?? "", contactChannel: r.contactChannel ?? "", contactPhone: formatPhone(r.contactPhone), tariff: r.tariff ?? "" },
  });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    setSaving(true);
    try {
      const d = edit.d;
      await call(`/api/admin/parents/${edit.id}`, "PATCH", { ...d, contactChannel: d.contactChannel || null, tariff: d.tariff || null });
      setEdit(null);
      await load();
    } catch (err) { setError((err as Error).message); }
    setSaving(false);
  }

  const contact = (r: Row) => {
    const href = contactLink(r.contactChannel, r.contactPhone);
    if (!href || !r.contactChannel) return <Missing />;
    return <a href={href} target="_blank" rel="noopener noreferrer">{CHANNEL_LABEL[r.contactChannel]} · {formatPhone(r.contactPhone)}</a>;
  };
  const val = (v: string | null) => v ?? <Missing />;
  const items = data?.items ?? [];
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setEdit((x) => (x ? { ...x, d: { ...x.d, [k]: v } } : x));

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <h1 style={{ margin: 0 }}>Родители{data ? ` · ${data.total}` : ""}</h1>
        <a className="sm" href="/api/admin/parents/export" download>Скачать для Excel (CSV)</a>
      </div>
      <p className="muted" style={{ margin: "6px 0 12px" }}>
        Контакты для еженедельных отчётов родителям. Обязательно: имя родителя, имя ученика, тариф и номер WhatsApp или Telegram.
        {data && data.missing > 0 && <> Не заполнено у <b>{data.missing}</b> — нажмите «Изменить» или попросите ученика заполнить данные в личном кабинете.</>}
      </p>
      {error && <p className="err" role="alert">{error}</p>}

      {edit && (
        <form className="card" onSubmit={save} style={{ marginBottom: 12 }} aria-label={`Данные ученика ${edit.login}`}>
          <b>{edit.login}</b>
          <label htmlFor="pe-parent">Имя родителя</label>
          <input id="pe-parent" value={edit.d.parentName} onChange={(e) => set("parentName", e.target.value)} maxLength={80} style={{ width: "100%" }} />
          <label htmlFor="pe-child">Имя ученика</label>
          <input id="pe-child" value={edit.d.childName} onChange={(e) => set("childName", e.target.value)} maxLength={80} style={{ width: "100%" }} />
          <label htmlFor="pe-chan">Мессенджер</label>
          <select id="pe-chan" value={edit.d.contactChannel} onChange={(e) => set("contactChannel", e.target.value as Channel | "")} style={{ width: "100%" }}>
            <option value="">—</option><option value="whatsapp">WhatsApp</option><option value="telegram">Telegram</option>
          </select>
          <label htmlFor="pe-phone">Номер</label>
          <input id="pe-phone" type="tel" value={edit.d.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} placeholder="8 747 123 45 67" maxLength={40} style={{ width: "100%" }} />
          <label htmlFor="pe-tariff">Тариф</label>
          <select id="pe-tariff" value={edit.d.tariff} onChange={(e) => set("tariff", e.target.value)} style={{ width: "100%" }}>
            <option value="">— (по последней оплате)</option>
            {TARIFFS.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
          <div className="row" style={{ marginTop: 10 }}>
            <button className="primary" type="submit" disabled={saving}>{saving ? "Сохраняем…" : "Сохранить"}</button>
            <button type="button" onClick={() => setEdit(null)}>Отмена</button>
          </div>
        </form>
      )}

      <div className="row">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск: логин, имя, номер" aria-label="Поиск" style={{ flex: 1 }} />
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Фильтр">
          <option value="all">Все</option>
          <option value="missing">Не заполнено</option>
          <option value="whatsapp">WhatsApp</option>
          <option value="telegram">Telegram</option>
        </select>
      </div>

      <div className="pwrap">
        <table className="ptable">
          <thead>
            <tr><th>Имя родителя</th><th>Имя ученика</th><th>Логин</th><th>Регистрация</th><th>Тариф</th><th>WhatsApp / Telegram</th><th /></tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r.id} className={r.complete ? "" : "miss"}>
                <td>{val(r.parentName)}</td>
                <td>{val(r.childName)}</td>
                <td><Link href={`/admin/students/${r.id}`}>{r.login}</Link></td>
                <td>{date(r.createdAt)}</td>
                <td>{tariffOf(r) ?? <Missing />}{r.accessUntil && <div className="muted" style={{ fontSize: 12 }}>до {date(r.accessUntil)}</div>}</td>
                <td>{contact(r)}</td>
                <td><button className="sm" onClick={() => open(r)}>Изменить</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="pcards">
        {items.map((r) => (
          <div key={r.id} className="card">
            <div className="head" style={{ justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <b>{r.childName ?? r.login}</b>
              {!r.complete && <span className="tag warn">не всё заполнено</span>}
            </div>
            <div className="meta" style={{ display: "grid", gap: 4, marginTop: 6 }}>
              <span>Родитель: {val(r.parentName)}</span>
              <span>Логин: <Link href={`/admin/students/${r.id}`}>{r.login}</Link> · с {date(r.createdAt)}</span>
              <span>Тариф: {tariffOf(r) ?? <Missing />}</span>
              <span>{contact(r)}</span>
            </div>
            <button className="sm" style={{ marginTop: 8 }} onClick={() => open(r)}>Изменить</button>
          </div>
        ))}
      </div>

      {data && items.length === 0 && <p className="card muted">Никого не найдено.</p>}
      <p className="muted" style={{ marginTop: 16, fontSize: 13 }}>Еженедельные отчёты будут уходить на эти номера — здесь же появится их отправка.</p>
    </>
  );
}
