"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RichText } from "@/components/content/RichText";
import { useT } from "@/lib/i18n/client";
import { Figure } from "@/components/content/Figure";
import type { FigureSpec } from "@/lib/content/types";
import { deriveSteps, figureSteps, type SolStep } from "@/lib/solution-steps";
import styles from "./solution-player.module.css";

/**
 * Разбор задачи по шагам на «доске»: строки появляются по одной, под доской — пояснение шага.
 * Кнопки: «← Шаг», «Дальше» (или автопроигрывание), «Шаг →», скорость, во весь экран.
 * Шаги берутся из ручной сценки (steps) или автоматически из текста решения (text).
 * Если шаг всего один, показываем обычный текст без плеера.
 */
export function SolutionPlayer({ text, steps: given, figures, header }: { text?: string; steps?: SolStep[] | null; figures?: FigureSpec[]; header?: React.ReactNode }) {
  const t = useT();
  // ручная сценка, иначе: построение рисунка условия (если есть) + шаги из текста решения
  const steps = useMemo(() => {
    if (given && given.length) return given;
    const derived = deriveSteps(text ?? "");
    const built = figureSteps(figures);
    return built.length ? [...built, ...derived].slice(0, 16) : derived;
  }, [given, text, figures]);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [stopAfter, setStopAfter] = useState(true);
  const [hideText, setHideText] = useState(false);
  const [full, setFull] = useState(false);
  const last = steps.length - 1;
  const root = useRef<HTMLDivElement>(null);

  // автопроигрывание: следующий шаг через ~2,4 с / скорость
  useEffect(() => {
    if (!playing) return;
    if (i >= last) { setPlaying(false); return; }
    const id = setTimeout(() => setI((v) => Math.min(last, v + 1)), 2400 / speed);
    return () => clearTimeout(id);
  }, [playing, i, last, speed]);

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [full]);

  if (steps.length === 0) return text ? <RichText text={text} /> : null;
  if (steps.length === 1 && !steps[0].figure) return <RichText text={steps[0].line ? `${steps[0].text} ${steps[0].line}`.trim() : steps[0].text} />;

  const cur = steps[i];
  // на доске: рисунок текущего шага (или последний показанный), иначе рисунок условия целиком
  const figure = [...steps.slice(0, i + 1)].reverse().find((s) => s.figure)?.figure ?? (figures && figures[0]);
  const lines = steps.slice(0, i + 1).filter((s) => s.line);
  const textOnly = !steps.some((s) => s.line) && !steps.some((s) => s.figure); // решение без формул: на доску выводим сам текст
  const boardLines = textOnly ? steps.slice(0, i + 1).map((s) => s.text).filter(Boolean) : lines.map((s) => s.line!);
  const freshIndex = boardLines.length - 1;

  function next() {
    if (stopAfter) { setPlaying(false); setI((v) => Math.min(last, v + 1)); }
    else if (i >= last) { setI(0); setPlaying(true); }
    else setPlaying((p) => !p);
  }
  function key(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight") { e.preventDefault(); setPlaying(false); setI((v) => Math.min(last, v + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); setPlaying(false); setI((v) => Math.max(0, v - 1)); }
  }

  const nextLabel = stopAfter ? t("Дальше") : playing ? t("Пауза") : i >= last ? t("Заново") : t("Играть");

  return (
    <div ref={root} className={`${styles.player} ${full ? styles.full : ""}`} onKeyDown={key}>
      {header}
      <div className={styles.board} aria-live="polite">
        {figure && !textOnly && <div className={styles.figure}><Figure spec={figure} /></div>}
        {boardLines.map((l, k) => (
          <div key={k} className={`${styles.line} ${k === freshIndex ? styles.fresh : ""} ${textOnly ? styles.noteLine : ""}`}>
            <RichText text={l} />
          </div>
        ))}
      </div>

      {!textOnly && !hideText && (
        <div className={styles.explain}>
          {cur.title && <p className={styles.title}>{cur.title}</p>}
          {cur.text && <RichText text={cur.text} />}
        </div>
      )}

      <div className={styles.progress} role="group" aria-label={t("Шаги разбора")}>
        {steps.map((_, k) => (
          <button key={k} type="button" className={`${styles.seg} ${k <= i ? styles.segOn : ""}`} onClick={() => { setPlaying(false); setI(k); }} aria-label={t("Шаг {a} из {b}", { a: k + 1, b: steps.length })} aria-current={k === i ? "step" : undefined} />
        ))}
      </div>

      <div className={styles.controls}>
        <button type="button" className={styles.btn} onClick={() => { setPlaying(false); setI((v) => Math.max(0, v - 1)); }} disabled={i === 0}>← {t("Шаг")}</button>
        <button type="button" className={`${styles.btn} ${styles.main}`} onClick={next} disabled={stopAfter && i >= last}>{nextLabel}</button>
        <button type="button" className={styles.btn} onClick={() => { setPlaying(false); setI((v) => Math.min(last, v + 1)); }} disabled={i >= last}>{t("Шаг")} →</button>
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
