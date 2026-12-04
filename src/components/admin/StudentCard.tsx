"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AccessEditor } from "./AccessEditor";
import { PdfButtons } from "./PdfButtons";
import { WeakList, Weeks, type Week } from "./Reports";
import { ago, call, ConfirmDialog, fmtDateTime, Pct } from "./common";

type Topic = { id: string; title: string; learned: boolean; practiceSolved: number; practiceTotal: number; lastAttemptAt: string | null };
type Detail = {
  user: { id: string; login: string; createdAt: string; online: boolean; lastActiveAt: string | null; restricted: boolean; books: string[] };
  gamification: { xp: number; level: number; streak: number; atRisk: boolean; todayPoints: number; goal: number; items: { key: string; icon: string; title: string; desc: string; earnedAt: string }[] };
  pace: { recent: number; prevAvg: number; slowing: boolean } | null;
  logins: { id: string; ip: string | null; device: string; kicked: boolean; createdAt: string }[];
  sharedSignals: { devices: number; kicks: number; ips: number };
  summary: { topics: number; learned: number; tasks: number; solved: number; percent: number } | undefined;
  sections: { id: string; title: string; level: number; closed: boolean; topics: Topic[] }[];
  attempts: { id: string; scope: string; score: number; total: number; percent: number; finishedAt: string; title: string | null; weak: string[] }[];
  practiceMistakes: { taskId: string; number: string | null; topic: string; question: string; attempts: number; date: string }[];
  testMistakes: { taskId: string; topic: string; question: string; mine: string | null; correct: string | null; date: string }[];
  unreadMessages: number;
  help: { id: string; note: string | null; status: "open" | "resolved"; autoResolved: boolean; createdAt: string; number: string | null; topic: string; question: string }[];
};

const TABS = [
    ["progress", "Прогресс"], ["weak", "Слабые места"], ["activity", "Активность"], ["achievements", "Достижения"], ["logins", "Входы"], ["tests", "Тесты"], ["mistakes", "Ошибки"], ["help", "Не смог решить"], ["messages", "Чат"], ["notes", "Заметки"], ["access", "Доступ"],
] as const;
const SCOPE: Record<string, string> = { topic: "Тест по теме", section: "Тест по разделу", full: "Сборный тест" };

export function StudentCard({ id, initialTab }: { id: string; initialTab: string }) {
  const router = useRouter();
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState(TABS.some(([k]) => k === initialTab) ? initialTab : "progress");

  const load = useCallback(() => call(`/api/admin/students/${id}/detail`).then(setD).catch((e) => setError(e.message)), [id]);
  useEffect(() => { void load(); }, [load]);

  if (error) return <p className="err">{error}</p>;
  if (!d) return <p className="muted">Загрузка…</p>;
  const openHelp = d.help.filter((h) => h.status === "open").length;

  return (
    <>
      <p style={{ margin: "0 0 8px" }}><Link href="/admin/students">← Все ученики</Link></p>
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="head" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className={`dot ${d.user.online ? "on" : ""}`} />
          <h1 style={{ margin: 0 }}>{d.user.login}</h1>
        </div>
        <div className="meta" style={{ margin: "4px 0 10px" }}>
          <span>Заходил: {ago(d.user.lastActiveAt)}</span>
          <span>Создан: {new Date(d.user.createdAt).toLocaleDateString("ru-RU")}</span>
        </div>
        {d.summary && (
          <>
            <Pct value={d.summary.percent} />
            <p className="muted" style={{ margin: "6px 0 0" }}>Тем: {d.summary.learned} из {d.summary.topics} · задач: {d.summary.solved} из {d.summary.tasks}</p>
          </>
        )}
        <PdfButtons studentId={id} />
      </div>

      <div className="subtabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
            {label}{k === "help" && openHelp > 0 ? ` (${openHelp})` : ""}{k === "messages" && d.unreadMessages > 0 ? ` (${d.unreadMessages})` : ""}
          </button>
        ))}
      </div>

      {tab === "progress" && <ProgressTab d={d} />}
      {tab === "weak" && <WeakTab id={id} />}
      {tab === "activity" && <ActivityTab id={id} slowing={d.pace} />}
      {tab === "achievements" && <AchievementsTab d={d} />}
      {tab === "logins" && <LoginsTab d={d} />}
      {tab === "tests" && <TestsTab d={d} />}
      {tab === "mistakes" && <MistakesTab d={d} />}
      {tab === "help" && <HelpTab d={d} reload={load} />}
      {tab === "messages" && <MessagesTab id={id} login={d.user.login} />}
      {tab === "notes" && <NotesTab id={id} />}
      {tab === "access" && (
        <>
          <h2 style={{ marginTop: 0 }}>Доступ к книгам</h2>
          <AccessEditor studentId={id} />
          <Account d={d} onDeleted={() => router.push("/admin/students")} reload={load} />
        </>
      )}
    </>
  );
}

function ProgressTab({ d }: { d: Detail }) {
  return (
    <div className="stack">
      {d.sections.map((s) => (
        <details key={s.id} className="card" open={!s.closed && s.topics.some((t) => t.learned || t.practiceSolved > 0)}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>
            {s.title} {s.closed && <span className="tag">закрыто</span>}
            <span className="muted" style={{ fontWeight: 400 }}> · {s.topics.filter((t) => t.learned).length}/{s.topics.length}</span>
          </summary>
          <div className="stack" style={{ marginTop: 10, opacity: s.closed ? 0.55 : 1 }}>
            {s.topics.map((t) => (
              <div key={t.id} style={{ borderTop: "1px solid var(--line)", paddingTop: 8 }}>
                <div>{t.title}</div>
                <div className="meta">
                  <span className={t.learned ? "ok" : ""}>{t.learned ? "✓ изучена" : "не изучена"}</span>
                  <span>{t.practiceTotal ? `задач ${t.practiceSolved}/${t.practiceTotal}` : "задач нет"}</span>
                  {t.lastAttemptAt && <span>{ago(t.lastAttemptAt)}</span>}
                </div>
              </div>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}

function TestsTab({ d }: { d: Detail }) {
  if (!d.attempts.length) return <p className="card muted">Тестов ещё не было.</p>;
  return (
    <div className="stack">
      {d.attempts.map((a) => (
        <div key={a.id} className="card">
          <div className="head" style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <b>{a.title ?? SCOPE[a.scope] ?? a.scope}</b>
            <span className={`tag ${a.percent >= 60 ? "good" : "bad"}`}>{a.score} из {a.total} · {a.percent}%</span>
          </div>
          <div className="meta"><span>{fmtDateTime(a.finishedAt)}</span></div>
          {a.weak.length > 0 && <p style={{ margin: "6px 0 0" }}><span className="muted">Слабые темы: </span>{a.weak.join("; ")}</p>}
        </div>
      ))}
    </div>
  );
}

function MistakesTab({ d }: { d: Detail }) {
  return (
    <>
      <h2 style={{ marginTop: 0 }}>Закрепление: не решены</h2>
      {d.practiceMistakes.length === 0 ? <p className="card muted">Нерешённых задач с попытками нет.</p> : (
        <div className="stack">
          {d.practiceMistakes.map((m) => (
            <div key={m.taskId} className="card">
              <div className="muted">{m.topic}</div>
              <div>{m.number ? <b>№{m.number}. </b> : null}{m.question}</div>
              <div className="meta" style={{ marginTop: 4 }}><span className="tag bad">попыток: {m.attempts}</span><span>{ago(m.date)}</span></div>
            </div>
          ))}
        </div>
      )}
      <h2>Тесты: неверные ответы (последние 10 тестов)</h2>
      {d.testMistakes.length === 0 ? <p className="card muted">Ошибок нет.</p> : (
        <div className="stack">
          {d.testMistakes.map((m, i) => (
            <div key={m.taskId + i} className="card">
              <div className="muted">{m.topic}</div>
              <div>{m.question}</div>
              <div className="meta" style={{ marginTop: 4 }}>
                <span className="tag bad">ответил: {m.mine ?? "нет ответа"}</span>
                <span className="tag good">верно: {m.correct}</span>
                <span>{fmtDateTime(m.date)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function HelpTab({ d, reload }: { d: Detail; reload: () => void }) {
  const [err, setErr] = useState("");
  async function set(id: string, status: "open" | "resolved") {
    try { await call(`/api/admin/help/${id}`, "PATCH", { status }); reload(); } catch (e) { setErr((e as Error).message); }
  }
  if (!d.help.length) return <p className="card muted">Заявок «Не смог решить» нет.</p>;
  return (
    <div className="stack">
      {err && <p className="err">{err}</p>}
      {d.help.map((h) => (
        <div key={h.id} className="card">
          <div className="head" style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <span className="muted">{h.topic}</span>
            <span className={`tag ${h.status === "open" ? "warn" : "good"}`}>{h.status === "open" ? "ждёт разбора" : h.autoResolved ? "решил сам" : "разобрано"}</span>
          </div>
          <div>{h.number ? <b>№{h.number}. </b> : null}{h.question}</div>
          {h.note && <p className="muted" style={{ margin: "4px 0" }}>«{h.note}»</p>}
          <div className="row" style={{ margin: "8px 0 0" }}>
            <span className="muted grow">{fmtDateTime(h.createdAt)}</span>
            {h.status === "open"
              ? <button className="primary sm" onClick={() => set(h.id, "resolved")}>Разобрано</button>
              : <button className="sm" onClick={() => set(h.id, "open")}>Вернуть</button>}
          </div>
        </div>
      ))}
    </div>
  );
}

function Account({ d, onDeleted, reload }: { d: Detail; onDeleted: () => void; reload: () => void }) {
  const [creds, setCreds] = useState<{ password: string } | null>(null);
  const [confirm, setConfirm] = useState<"password" | "delete" | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const run = async (fn: () => Promise<void>) => { setErr(""); try { await fn(); } catch (e) { setErr((e as Error).message); } };

  return (
    <>
      <h2>Аккаунт</h2>
      {creds && (
        <div className="notice" role="status">
          Новый пароль для <b>{d.user.login}</b>: <code>{creds.password}</code>
          <div className="muted">Виден только сейчас — скопируйте и передайте ученику.</div>
          <div className="row" style={{ margin: "8px 0 0" }}>
            <button onClick={() => navigator.clipboard?.writeText(`Логин: ${d.user.login}\nПароль: ${creds.password}`)}>Копировать</button>
            <button onClick={() => setCreds(null)}>Закрыть</button>
          </div>
        </div>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}
      <div className="stack">
        <button onClick={() => setConfirm("password")}>Сбросить пароль</button>
        <button disabled={!d.user.online} onClick={() => run(async () => { await call(`/api/admin/students/${d.user.id}/logout`, "POST"); setMsg("Ученик вышел из сессии"); reload(); })}>
          Выйти из сессии{d.user.online ? "" : " (сессии нет)"}
        </button>
        <button className="danger" onClick={() => setConfirm("delete")}>Удалить ученика</button>
      </div>
      {confirm === "password" && (
        <ConfirmDialog title="Сбросить пароль?" text="Старый пароль перестанет работать, ученик выйдет на всех устройствах. Новый пароль покажем один раз." confirmLabel="Сбросить"
          onCancel={() => setConfirm(null)}
          onConfirm={() => { setConfirm(null); void run(async () => { const c = await call(`/api/admin/students/${d.user.id}/password`, "POST"); setCreds({ password: c.password }); reload(); }); }} />
      )}
      {confirm === "delete" && (
        <ConfirmDialog title={`Удалить ${d.user.login}?`} text="Вместе с учеником удалятся весь прогресс, результаты тестов и заявки. Это нельзя отменить." confirmLabel="Удалить навсегда"
          onCancel={() => setConfirm(null)}
          onConfirm={() => { setConfirm(null); void run(async () => { await call(`/api/admin/students/${d.user.id}`, "DELETE"); onDeleted(); }); }} />
      )}
    </>
  );
}

function WeakTab({ id }: { id: string }) {
  const [rows, setRows] = useState<Parameters<typeof WeakList>[0]["rows"] | null>(null);
  useEffect(() => { call(`/api/admin/reports?type=weak&userId=${id}`).then(setRows).catch(() => setRows([])); }, [id]);
  if (!rows) return <p className="muted">Считаем…</p>;
  return (
    <>
      <p className="muted" style={{ marginTop: 0 }}>Темы, где верных ответов меньше 60% (тесты и закрепление вместе).</p>
      <WeakList rows={rows} perStudent />
    </>
  );
}

type Message = { id: string; fromStudent: boolean; body: string; link: string | null; createdAt: string; readAt: string | null };
function MessagesTab({ id, login }: { id: string; login: string }) {
  const [items, setItems] = useState<Message[] | null>(null);
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<Message | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => call(`/api/admin/students/${id}/messages`).then(setItems).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { void load(); const t = setInterval(load, 15_000); return () => clearInterval(t); }, [load]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      await call(`/api/admin/students/${id}/messages`, "POST", { text, link });
      setText(""); setLink("");
      await load();
    } catch (e2) { setErr((e2 as Error).message); }
    setBusy(false);
  }

  return (
    <>
      <p className="muted" style={{ marginTop: 0 }}>Переписка с учеником. Ваши сообщения он видит в «Сообщениях» (значок чата в шапке), его сообщения приходят сюда, в «Чаты» и в Telegram.</p>
      {items?.length === 0 && <p className="card muted">Переписки с {login} ещё не было.</p>}
      <div className="chat">
        {items?.map((m) => (
          <div key={m.id} className={`bubble ${m.fromStudent ? "theirs" : "mine"}`}>
            <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{m.body}</div>
            {m.link && <div className="muted" style={{ fontSize: 13 }}>🔗 {m.link}</div>}
            <div className="meta" style={{ marginTop: 4 }}>
              <span>{m.fromStudent ? login : "вы"} · {fmtDateTime(m.createdAt)}</span>
              {!m.fromStudent && <span className={m.readAt ? "ok" : ""}>{m.readAt ? "✓ прочитано" : "не прочитано"}</span>}
              <button className="linkbtn" onClick={() => setDel(m)} aria-label="Удалить сообщение">удалить</button>
            </div>
          </div>
        ))}
      </div>
      <form onSubmit={send} style={{ marginTop: 12 }}>
        <label htmlFor="msg-text">Сообщение для {login}</label>
        <textarea id="msg-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={3} required placeholder="Например: разобрали твою задачу по дробям — посмотри решение 1.3 №5 и попробуй ещё раз." />
        <details style={{ margin: "6px 0" }}>
          <summary style={{ cursor: "pointer" }} className="muted">Добавить ссылку на страницу сайта</summary>
          <input id="msg-link" value={link} onChange={(e) => setLink(e.target.value)} maxLength={300} placeholder="/bil/nis-math/practice" style={{ width: "100%" }} aria-label="Ссылка на страницу сайта" />
        </details>
        <button className="primary" type="submit" disabled={busy || !text.trim()}>{busy ? "Отправляем…" : "Отправить"}</button>
      </form>
      {err && <p className="err" role="alert">{err}</p>}
      {del && (
        <ConfirmDialog title="Удалить сообщение?" text="Оно пропадёт из переписки и у ученика." confirmLabel="Удалить" onCancel={() => setDel(null)}
          onConfirm={() => { const m = del; setDel(null); void call(`/api/admin/students/${id}/messages/${m.id}`, "DELETE").then(load).catch((e) => setErr(e.message)); }} />
      )}
    </>
  );
}

type Note = { id: string; text: string; createdAt: string };
function NotesTab({ id }: { id: string }) {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [del, setDel] = useState<Note | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => call(`/api/admin/students/${id}/notes`).then(setNotes).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { void load(); }, [load]);
  const run = async (fn: () => Promise<unknown>) => { setErr(""); try { await fn(); await load(); } catch (e) { setErr((e as Error).message); } };

  async function save() {
    if (!text.trim()) return;
    await run(async () => {
      if (editing) await call(`/api/admin/students/${id}/notes/${editing}`, "PUT", { text });
      else await call(`/api/admin/students/${id}/notes`, "POST", { text });
      setText(""); setEditing(null);
    });
  }

  return (
    <>
      <p className="muted" style={{ marginTop: 0 }}>Заметки видите только вы. В обычный PDF-отчёт они не попадают — только в «PDF с заметками».</p>
      <label htmlFor="note">{editing ? "Правка заметки" : "Новая заметка"}</label>
      <textarea id="note" value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} placeholder="Например: слабо с дробями, договорились про дополнительные задачи до пятницы" />
      <div className="row" style={{ marginTop: 8 }}>
        <button className="primary" onClick={save} disabled={!text.trim()}>{editing ? "Сохранить заметку" : "Добавить заметку"}</button>
        {editing && <button onClick={() => { setEditing(null); setText(""); }}>Отмена</button>}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      {notes?.length === 0 && <p className="card muted">Заметок пока нет.</p>}
      <div className="stack">
        {notes?.map((n) => (
          <div key={n.id} className="card">
            <div className="muted" style={{ fontSize: 13 }}>{fmtDateTime(n.createdAt)}</div>
            <div style={{ whiteSpace: "pre-wrap", margin: "4px 0 8px" }}>{n.text}</div>
            <div className="row" style={{ margin: 0 }}>
              <button className="sm" onClick={() => { setEditing(n.id); setText(n.text); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Изменить</button>
              <button className="sm danger" onClick={() => setDel(n)}>Удалить</button>
            </div>
          </div>
        ))}
      </div>
      {del && (
        <ConfirmDialog title="Удалить заметку?" text="Заметка пропадёт без возможности восстановить." confirmLabel="Удалить заметку" onCancel={() => setDel(null)}
          onConfirm={() => { const n = del; setDel(null); void run(() => call(`/api/admin/students/${id}/notes/${n.id}`, "DELETE")); }} />
      )}
    </>
  );
}

function LoginsTab({ d }: { d: Detail }) {
  const s = d.sharedSignals;
  const suspect = s.devices >= 3 || s.kicks >= 4;
  return (
    <>
      <div className={`card ${suspect ? "" : ""}`} style={{ marginBottom: 12, borderColor: suspect ? "var(--warn)" : undefined }}>
        <b>{suspect ? "⚠️ Похоже, аккаунтом пользуются несколько человек" : "Признаков общего аккаунта нет"}</b>
        <div className="meta" style={{ marginTop: 6 }}>
          <span>за 7 дней: устройств {s.devices}</span><span>разных IP {s.ips}</span><span>перехватов сессии {s.kicks}</span>
        </div>
        <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>Одновременно в аккаунте может быть только одна сессия: новый вход выкидывает прежний. «Перехват» — вход, который прервал чужую активную сессию. Если их много и устройства разные, пароль, скорее всего, делят.</p>
      </div>
      {d.logins.length === 0 ? <p className="card muted">Входов ещё не было (история ведётся с момента обновления).</p> : (
        <div className="stack">
          {d.logins.map((l) => (
            <div key={l.id} className="card" style={{ padding: "10px 14px" }}>
              <div className="head" style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <b>{l.device}</b><span className="muted">{fmtDateTime(l.createdAt)}</span>
              </div>
              <div className="meta"><span>IP {l.ip ?? "—"}</span>{l.kicked && <span className="tag warn">прервал активную сессию</span>}</div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function ActivityTab({ id, slowing }: { id: string; slowing: Detail["pace"] }) {
  const [data, setData] = useState<{ rows: Week[]; logStart: string | null } | null>(null);
  useEffect(() => { call(`/api/admin/reports?type=weeks&userId=${id}`).then(setData).catch(() => setData({ rows: [], logStart: null })); }, [id]);
  return (
    <>
      {slowing && (
        <div className="card" style={{ marginBottom: 12, borderColor: slowing.slowing ? "var(--warn)" : undefined }}>
          <b>{slowing.slowing ? "⚠️ Темп снизился" : "Темп в норме"}</b>
          <p className="muted" style={{ margin: "4px 0 0" }}>За последние 7 дней: {slowing.recent} «действий», в предыдущие 3 недели в среднем {slowing.prevAvg} в неделю (задача — 1, тема — 5, тест — 10).</p>
        </div>
      )}
      {!data ? <p className="muted">Считаем…</p> : <Weeks rows={data.rows} logStart={data.logStart} />}
    </>
  );
}

function AchievementsTab({ d }: { d: Detail }) {
  const g = d.gamification;
  return (
    <>
      <div className="stats" style={{ marginBottom: 12 }}>
        <div className="card"><b>⭐ {g.level}</b><span className="muted">уровень · {g.xp} XP</span></div>
        <div className="card"><b>🔥 {g.streak}</b><span className="muted">дней подряд{g.atRisk ? " · сегодня ещё не занимался" : ""}</span></div>
        <div className="card"><b>{Math.min(g.todayPoints, g.goal)}/{g.goal}</b><span className="muted">цель сегодня</span></div>
        <div className="card"><b>{g.items.length}</b><span className="muted">достижений</span></div>
      </div>
      {g.items.length === 0 ? <p className="card muted">Достижений пока нет.</p> : (
        <div className="stack">
          {g.items.map((a) => (
            <div key={a.key} className="card" style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <span style={{ fontSize: 30 }} aria-hidden="true">{a.icon}</span>
              <div className="grow">
                <b>{a.title}</b>
                <div className="muted" style={{ fontSize: 14 }}>{a.desc}</div>
                <div className="muted" style={{ fontSize: 13 }}>{fmtDateTime(a.earnedAt)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
