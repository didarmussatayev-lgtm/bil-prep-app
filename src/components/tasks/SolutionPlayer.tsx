"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { RichText } from "@/components/content/RichText";
import { useLang, useT } from "@/lib/i18n/client";
import { Figure } from "@/components/content/Figure";
import type { FigureSpec } from "@/lib/content/types";
import { deriveSteps, figureSteps, type SolStep } from "@/lib/solution-steps";
import styles from "./solution-player.module.css";

const NB = "\u00a0";
/** Выражение не рвётся посередине («20 +» / «1»): перенос возможен только перед знаком «=». */
const glue = (s: string) =>
  s.replace(/([\d)}*?a-zа-яё]) ([·:+−×]) (?=[\d({*?a-zа-яё])/gi, `$1${NB}$2${NB}`).replace(/= (?=\S)/g, `=${NB}`).replace(/([\d}*]) (?=\()/g, `$1${NB}`);

/**
 * Разбор задачи по шагам на «доске»: строки появляются по одной, под доской — пояснение шага.
 * Кнопки: «← Шаг», «Дальше» (или автопроигрывание), «Шаг →», скорость, во весь экран.
 * Шаги берутся из ручной сценки (steps) или автоматически из текста решения (text).
 * Если шаг всего один, показываем обычный текст без плеера.
 */
export function SolutionPlayer({ text, steps: given, figures, header }: { text?: string; steps?: SolStep[] | null; figures?: FigureSpec[]; header?: React.ReactNode }) {
  const t = useT();
  const lang = useLang();
  // ручная сценка, иначе: построение рисунка условия (если есть) + шаги из текста решения
  const steps = useMemo(() => {
    if (given && given.length) return given;
    const derived = deriveSteps(text ?? "");
    const built = figureSteps(figures, lang);
    return built.length ? [...built, ...derived].slice(0, 16) : derived;
  }, [given, text, figures, lang]);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [stopAfter, setStopAfter] = useState(true);
  const [hideText, setHideText] = useState(false);
  const [full, setFull] = useState(false);
  const last = steps.length - 1;
  const root = useRef<HTMLDivElement>(null);

  // автопроигрывание: пауза зависит от длины пояснения (2,4–8 с), чтобы его успели прочитать
  useEffect(() => {
    if (!playing) return;
    if (i >= last) { setPlaying(false); return; }
    const pause = Math.min(8000, Math.max(2400, 1200 + (steps[i].text.length + (steps[i].title?.length ?? 0)) * 45));
    const id = setTimeout(() => setI((v) => Math.min(last, v + 1)), pause / speed);
    return () => clearTimeout(id);
  }, [playing, i, last, speed, steps]);

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [full]);

  if (steps.length === 0) return text ? <RichText text={text} /> : null;
  if (steps.length === 1 && !steps[0].figure) return <RichText text={steps[0].line ? `${steps[0].text} ${steps[0].line}`.trim() : steps[0].text} />;

  const cur = steps[i];
  // на доске: рисунок текущего шага (или последний показанный), иначе все рисунки условия
  const shown = [...steps.slice(0, i + 1)].reverse().find((s) => s.figure)?.figure;
  const boardFigures = shown ? [shown] : figures ?? [];
  const textOnly = !steps.some((s) => s.line) && !steps.some((s) => s.figure); // решение без формул: на доску выводим сам текст
  const manual = !!given?.length;
  // ручная сценка: место под все строки и пояснения занято сразу, чтобы кнопки не прыгали от шага к шагу
  const rows = steps
    .map((s, k) => ({ k, line: textOnly ? s.text : s.line, note: s.note, answer: s.answer }))
    .filter((r) => r.line && (manual || r.k <= i));
  const freshIndex = Math.max(-1, ...rows.filter((r) => r.k <= i).map((r) => r.k));
  const hasNotes = rows.some((r) => r.note);

  function next() {
    if (stopAfter) { setPlaying(false); setI((v) => Math.min(last, v + 1)); }
    else if (i >= last) { setI(0); setPlaying(true); }
    else setPlaying((p) => !p);
  }
  function key(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") e.stopPropagation(); // иначе стрелка ещё и переключит задачу (PracticeRunner)
    if (e.key === "ArrowRight") { e.preventDefault(); setPlaying(false); setI((v) => Math.min(last, v + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); setPlaying(false); setI((v) => Math.max(0, v - 1)); }
  }

  const nextLabel = stopAfter ? t("Дальше") : playing ? t("Пауза") : i >= last ? t("Заново") : t("Играть");

  return (
    <div ref={root} className={`${styles.player} ${full ? styles.full : ""}`} onKeyDown={key}>
      {header}
      <div className={`${styles.board} ${manual ? styles.steady : ""}`}>
        {!textOnly && boardFigures.map((f, k) => <div key={k} className={styles.figure}><Figure spec={f} /></div>)}
        {rows.length > 0 && (
          <div className={`${styles.lines} ${hasNotes ? styles.withNotes : ""}`}>
            {rows.map((r) => {
              const state = r.k > i ? styles.future : r.k === freshIndex ? styles.fresh : "";
              return (
                <Fragment key={r.k}>
                  <div className={`${styles.line} ${state} ${textOnly ? styles.noteLine : ""}`}>
                    <div className={r.answer ? styles.answer : undefined}><RichText text={glue(r.line!)} /></div>
                  </div>
                  {hasNotes && <div className={styles.note}>{r.note && <div className={state}><RichText text={r.note} /></div>}</div>}
                </Fragment>
              );
            })}
          </div>
        )}
      </div>

      {!textOnly && !hideText && (
        <div className={styles.explain}>
          {manual && steps.map((s, k) => k !== i && <div key={k} className={styles.future} aria-hidden="true"><StepText step={s} /></div>)}
          <div aria-live="polite"><StepText step={cur} /></div>
        </div>
      )}

      <div className={styles.progress} role="group" aria-label={t("Шаги разбора")}>
        {steps.map((_, k) => (
          <button key={k} type="button" className={`${styles.seg} ${k <= i ? styles.segOn : ""}`} onClick={() => { setPlaying(false); setI(k); }} aria-label={t("Шаг {a} из {b}", { a: k + 1, b: steps.length })} aria-current={k === i ? "step" : undefined} />
        ))}
      </div>

      {/* aria-disabled вместо disabled: иначе на крайнем шаге кнопка теряет фокус и стрелки переключают задачу */}
      <div className={styles.controls}>
        <button type="button" className={styles.btn} onClick={() => { setPlaying(false); setI((v) => Math.max(0, v - 1)); }} aria-disabled={i === 0}>← {t("Шаг")}</button>
        <button type="button" className={`${styles.btn} ${styles.main}`} onClick={next} aria-disabled={stopAfter && i >= last}>{nextLabel}</button>
        <button type="button" className={styles.btn} onClick={() => { setPlaying(false); setI((v) => Math.min(last, v + 1)); }} aria-disabled={i >= last}>{t("Шаг")} →</button>
      </div>

      <div className={styles.options}>
        <label className={styles.opt}>
          <span>{t("Скорость")}</span>
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label={t("Скорость")}>
            <option value={0.5}>0.5×</option><option value={1}>1×</option><option value={1.5}>1.5×</option><option value={2}>2×</option>
          </select>
        </label>
        <button type="button" className={styles.btn} onClick={() => setFull((v) => !v)}>{full ? t("Свернуть") : t("Во весь экран")}</button>
      </div>
      <label className={styles.check}><input type="checkbox" checked={stopAfter} onChange={(e) => { setStopAfter(e.target.checked); setPlaying(false); }} />{t("Останавливаться после шага")}</label>
      <label className={styles.check}><input type="checkbox" checked={hideText} onChange={(e) => setHideText(e.target.checked)} />{t("Скрыть пояснения")}</label>
    </div>
  );
}

function StepText({ step }: { step: SolStep }) {
  return (
    <>
      {step.title && <p className={styles.title}>{step.title}</p>}
      {step.text && <RichText text={glue(step.text)} />}
    </>
  );
}
