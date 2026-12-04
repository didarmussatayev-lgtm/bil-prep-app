"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ago, call } from "./common";

type Thread = { userId: string; login: string; childName: string | null; unread: number; last: { body: string; fromStudent: boolean; createdAt: string } | null };

/** «Чаты»: все переписки с учениками, сверху — где есть непрочитанные. */
export function ThreadsView() {
  const [items, setItems] = useState<Thread[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => call("/api/admin/messages").then(setItems).catch((e) => setError(e.message)), []);
  useEffect(() => { void load(); const t = setInterval(load, 20_000); return () => clearInterval(t); }, [load]);
  const unread = items?.reduce((n, x) => n + x.unread, 0) ?? 0;

  return (
    <>
      <h1 style={{ margin: 0 }}>Чаты{unread ? ` · новых ${unread}` : ""}</h1>
      <p className="muted" style={{ margin: "6px 0 12px" }}>
        Переписка с учениками. Ученик пишет из личного кабинета («Сообщения преподавателю»), новые сообщения приходят и в Telegram.
        Написать первым — в карточке ученика, вкладка «Чат».
      </p>
      {error && <p className="err" role="alert">{error}</p>}
      {items?.length === 0 && <p className="card muted">Сообщений пока нет.</p>}
      <div className="threads">
        {items?.map((x) => (
          <Link key={x.userId} href={`/admin/students/${x.userId}?tab=messages`} className="card item" style={x.unread ? { borderColor: "var(--accent)" } : undefined}>
            <div className="thread-row">
              <b>{x.login}{x.childName ? <span className="muted" style={{ fontWeight: 400 }}> · {x.childName}</span> : null}</b>
              {x.unread > 0 && <span className="tag warn">новых: {x.unread}</span>}
            </div>
            {x.last && (
              <div className="meta" style={{ marginTop: 4 }}>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100%" }}>{x.last.fromStudent ? "" : "вы: "}{x.last.body.slice(0, 120)}</span>
                <span>{ago(x.last.createdAt)}</span>
              </div>
            )}
          </Link>
        ))}
      </div>
    </>
  );
}
