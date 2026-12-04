"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { HelpFlag } from "@/components/tasks/HelpFlag";
import { TaskContent } from "@/components/tasks/TaskContent";
import { RichText } from "@/components/content/RichText";
import type { PublicTask } from "@/lib/content/types";
import { refreshGamification } from "./GamificationHost";
import { useT } from "@/lib/i18n/client";
import ui from "./ui.module.css";

const jsonHeaders = { "Content-Type": "application/json" };

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function TestRunner({
  attemptId,
  questions,
  initialAnswers,
  flaggedIds = [],
  deadlineAt,
  serverNow,
}: {
  attemptId: string;
  questions: PublicTask[];
  initialAnswers: Record<string, string>;
  flaggedIds?: string[]; // вопросы, уже отмеченные «Не смог решить»
  deadlineAt: string | null;
  serverNow: string;
}) {
  const router = useRouter();
  const t = useT();
  const [answers, setAnswers] = useState(initialAnswers);
  const [current, setCurrent] = useState(0);
  const paged = questions.length > 40; // длинные варианты — по одному вопросу и полоса номеров снизу
  const answersRef = useRef(initialAnswers);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const finishing = useRef(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);

  // Ответы сохраняются последовательно, каждый раз отправляется полная карта — порядок не ломается.
  const persist = useCallback(() => {
    chain.current = chain.current.then(async () => {
      try {
        const res = await fetch(`/api/tests/attempts/${attemptId}`, {
          method: "PUT",
          headers: jsonHeaders,
          body: JSON.stringify({ answers: answersRef.current }),
        });
        if (res.status === 409) router.refresh(); // время вышло или тест уже завершён
        setSaveError(!res.ok && res.status !== 409);
      } catch {
        setSaveError(true);
      }
    });
    return chain.current;
  }, [attemptId, router]);

  function choose(taskId: string, key: string) {
    const next = { ...answersRef.current, [taskId]: key };
    answersRef.current = next;
    setAnswers(next);
    void persist();
  }

  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    setBusy(true);
    setFinishError(null);
    await chain.current;
    try {
      const res = await fetch(`/api/tests/attempts/${attemptId}/finish`, { method: "POST" });
      if (!res.ok && res.status !== 409) throw new Error();
      refreshGamification();
      router.refresh(); // страница увидит finishedAt и покажет результат
    } catch {
      finishing.current = false;
      setBusy(false);
      setFinishError(t("Не удалось завершить тест. Ответы сохранены — повторите попытку."));
    }
  }, [attemptId, router, t]);

  // Таймер. Считаем по времени сервера (поправка на часы устройства).
  useEffect(() => {
    if (!deadlineAt) return;
    const offset = new Date(serverNow).getTime() - Date.now();
    const end = new Date(deadlineAt).getTime();
    const tick = () => {
      const ms = end - (Date.now() + offset);
      setLeft(Math.max(0, Math.ceil(ms / 1000)));
      if (ms <= 0) void finish();
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [deadlineAt, serverNow, finish]);

  const answered = Object.keys(answers).length;
  const unanswered = questions.length - answered;

  function go(i: number) {
    const n = Math.min(questions.length - 1, Math.max(0, i));
    setCurrent(n);
    window.scrollTo({ top: 0 });
  }
  useEffect(() => {
    document.getElementById(`bn-${current}`)?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [current]);

  function onFinishClick() {
    if (unanswered > 0 && !window.confirm(t("Без ответа осталось вопросов: {n}. Завершить тест?", { n: unanswered }))) return;
    void finish();
  }

  return (
    <div>
      <div className={ui.testBar}>
        <span className={ui.testBarInfo}>{t("Отвечено: {a} из {b}", { a: answered, b: questions.length })}</span>
        {left !== null && (
          <span className={`${ui.timer} ${left <= 300 ? ui.timerLow : ""}`} aria-label={t("Осталось времени")}>
            {fmt(left)}
          </span>
        )}
        <button className={ui.btn} onClick={onFinishClick} disabled={busy}>
          {busy ? t("Считаем…") : t("Завершить тест")}
        </button>
      </div>

      {saveError && (
        <p className={ui.error} role="alert">
          {t("Ответы не сохраняются — проверьте соединение. Выбранное ещё раз отправится при следующем выборе.")}
        </p>
      )}
      {finishError && <p className={ui.error} role="alert">{finishError}</p>}

      {!paged && questions.length > 12 && (
        <nav className={ui.qMap} aria-label={t("Карта вопросов")}>
          {questions.map((q, i) => (
            <a key={q.id} href={`#q-${i + 1}`} className={`${ui.qChip} ${answers[q.id] ? ui.qChipDone : ""}`} aria-label={t("Вопрос {n}", { n: i + 1 })}>{i + 1}</a>
          ))}
        </nav>
      )}

      {questions.map((q, i) => (
        <fieldset key={q.id} id={`q-${i + 1}`} className={ui.question} hidden={paged && i !== current}>
          <legend className={ui.questionNum}>{t("Вопрос {n}", { n: i + 1 })}</legend>
          {q.noKk && <p className={ui.noKk}>{t("Перевода этой задачи на казахский пока нет — условие на русском.")}</p>}
          <TaskContent question={q.question} figures={q.figures} />
          {/* вопросы-картинки: варианты нарисованы в самом условии, ученик выбирает только букву */}
          {(q.options ?? []).length > 0 && (q.options ?? []).every((o) => !o.text.trim()) ? (
            <div className={ui.letterRow} role="radiogroup" aria-label={t("Вопрос {n}", { n: i + 1 })}>
              {(q.options ?? []).map((o) => (
                <button key={o.key} type="button" role="radio" aria-checked={answers[q.id] === o.key}
                  className={`${ui.letterBtn} ${answers[q.id] === o.key ? ui.letterBtnOn : ""}`} onClick={() => choose(q.id, o.key)}>{o.key}</button>
              ))}
            </div>
          ) : (
          <div className={ui.options}>
            {(q.options ?? []).map((o) => (
              <label key={o.key} className={ui.option}>
                <input
                  type="radio"
                  name={`q-${q.id}`}
                  checked={answers[q.id] === o.key}
                  onChange={() => choose(q.id, o.key)}
                />
                <span>
                  <span className={ui.optKey}>{o.key}.</span>
                  <RichText text={o.text} />
                </span>
              </label>
            ))}
          </div>
          )}
          <HelpFlag taskId={q.id} from={{ source: "test", attemptId }} initiallyFlagged={flaggedIds.includes(q.id)} />
        </fieldset>
      ))}

      {paged && (
        <>
          <div className={ui.bottomNavSpacer} />
          <div className={ui.bottomNav} role="navigation" aria-label={t("Номера вопросов")}>
            <button type="button" className={ui.bottomNavArrow} onClick={() => go(current - 1)} disabled={current === 0} aria-label={t("Предыдущая")}>‹</button>
            <div className={ui.bottomNums}>
              {questions.map((q, i) => (
                <button key={q.id} id={`bn-${i}`} type="button" onClick={() => go(i)} aria-current={i === current ? "true" : undefined}
                  className={`${ui.qChip} ${answers[q.id] ? ui.qChipDone : ""} ${i === current ? ui.qChipCur : ""}`}>{i + 1}</button>
              ))}
            </div>
            <button type="button" className={ui.bottomNavArrow} onClick={() => go(current + 1)} disabled={current === questions.length - 1} aria-label={t("Следующая")}>›</button>
          </div>
        </>
      )}
    </div>
  );
}
