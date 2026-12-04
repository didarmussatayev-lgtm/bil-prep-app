"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { PublicTask } from "@/lib/content/types";
import ui from "@/components/student/ui.module.css";
import { TaskCard } from "./TaskCard";
import { useT } from "@/lib/i18n/client";

const Arrow = ({ dir }: { dir: "left" | "right" }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === "left" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
  </svg>
);

/**
 * Упражнения темы: одна задача на экране, снизу закреплённая панель с номерами.
 * Все карточки смонтированы (скрыты через hidden), поэтому введённый ответ и открытое решение
 * не теряются при переключении. Номер текущей задачи хранится в #hash — обновление страницы его сохраняет.
 */
export function PracticeRunner({
  tasks,
  solvedIds,
  flaggedIds,
  savedAnswers = {},
  next,
}: {
  tasks: PublicTask[];
  solvedIds: string[];
  flaggedIds: string[];
  /** ответы, которыми задачи уже решены: taskId → ответ */
  savedAnswers?: Record<string, unknown>;
  /** следующая тема курса: ссылка или пояснение, почему она ещё закрыта */
  next?: { title: string; href: string | null; lockedNote?: string } | null;
}) {
  const t = useT();
  const [current, setCurrent] = useState(0);
  const [solved, setSolved] = useState(() => new Set(solvedIds));
  const [flagged, setFlagged] = useState(() => new Set(flaggedIds));
  const stripRef = useRef<HTMLDivElement>(null);
  const total = tasks.length;

  const go = useCallback(
    (i: number) => {
      const next = Math.max(0, Math.min(total - 1, i));
      setCurrent(next);
      try {
        history.replaceState(null, "", `#${next + 1}`);
      } catch {}
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [total],
  );

  // восстановить позицию из #hash; без номера — открываем первую нерешённую задачу
  useEffect(() => {
    const n = parseInt(window.location.hash.slice(1), 10);
    if (Number.isFinite(n) && n >= 1 && n <= total) setCurrent(n - 1);
    else {
      const first = tasks.findIndex((x) => !solvedIds.includes(x.id));
      if (first > 0) setCurrent(first);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total]);

  // держим активный номер по центру ленты
  useEffect(() => {
    const strip = stripRef.current;
    const el = strip?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!strip || !el) return;
    strip.scrollTo({ left: el.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [current]);

  // стрелки на клавиатуре (не мешаем вводу в поля)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowLeft") go(current - 1);
      if (e.key === "ArrowRight") go(current + 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, go]);

  const markSolved = (id: string) => setSolved((s) => new Set(s).add(id));
  const setFlag = (id: string, on: boolean) =>
    setFlagged((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  const percent = total === 0 ? 0 : Math.round((solved.size / total) * 100);

  return (
    <div className={ui.practice}>
      <div className={ui.practiceStat}>
        <span>{t("Решено {a} из {b}", { a: solved.size, b: total })}</span>
        <div className={ui.bar} role="progressbar" aria-label={t("Решено задач")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <div className={`${ui.barFill} ${ui.barFillOk}`} style={{ width: `${percent}%` }} />
        </div>
      </div>

      {tasks.map((task, i) => (
        <div key={task.id} hidden={i !== current}>
          <TaskCard
            index={i + 1}
            task={task}
            solved={solved.has(task.id)}
            flagged={flagged.has(task.id)}
            onSolved={() => markSolved(task.id)}
            onFlagChange={(on) => setFlag(task.id, on)}
            savedAnswer={savedAnswers[task.id]}
          />
        </div>
      ))}

      {current === total - 1 && next && (
        <section className={ui.nextTopic} aria-label={t("Следующая тема")}>
          <div>
            <p className={ui.muted} style={{ margin: 0 }}>{t("Это последняя задача темы. Дальше:")}</p>
            <p className={ui.nextTopicTitle}>{next.title}</p>
            {next.lockedNote && <p className={ui.muted}>{next.lockedNote}</p>}
          </div>
          {next.href && <Link href={next.href} className={ui.btn}>{t("Следующая тема")} →</Link>}
        </section>
      )}

      <nav className={ui.navDock} aria-label={t("Номера задач")}>
        <div className={ui.navInner}>
          <button type="button" className={ui.navArrow} onClick={() => go(current - 1)} disabled={current === 0} aria-label={t("Предыдущая задача")}>
            <Arrow dir="left" />
          </button>

          <div className={ui.navStrip} ref={stripRef}>
            {tasks.map((task, i) => {
              const cls = [
                ui.navChip,
                solved.has(task.id) ? ui.navChipSolved : "",
                flagged.has(task.id) && !solved.has(task.id) ? ui.navChipFlag : "",
                i === current ? ui.navChipCurrent : "",
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <button
                  key={task.id}
                  type="button"
                  className={cls}
                  onClick={() => go(i)}
                  aria-current={i === current ? "true" : undefined}
                  aria-label={t("Задача {n}", { n: i + 1 }) + (solved.has(task.id) ? ", " + t("решена") : "")}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className={`${ui.navArrow} ${ui.navArrowPrimary}`}
            onClick={() => go(current + 1)}
            disabled={current === total - 1}
            aria-label={t("Следующая задача")}
          >
            <Arrow dir="right" />
          </button>
        </div>
      </nav>
    </div>
  );
}
