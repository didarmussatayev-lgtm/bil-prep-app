/** Ручные сценки разбора: общая логика для загрузки в базу (index.ts) и проверщика (validate-steps.ts). */
import type { SeedStep } from "./types";

/** Казахский шаг наследует от русского строку, пометку, рамку и рисунок, если они не переопределены: формулы одинаковы. */
export function mergeKkSteps(ru: SeedStep[] | undefined, kk: SeedStep[]): SeedStep[] {
  return kk.map((s, i) => {
    const r = ru?.[i];
    if (!r) return s;
    const { line, note, answer, figure } = r;
    return { ...JSON.parse(JSON.stringify({ line, note, answer, figure })), ...s };
  });
}
