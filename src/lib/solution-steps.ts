/**
 * Пошаговый разбор задачи («доска»): из обычного текста решения получаем шаги, а при наличии
 * ручной сценки (Task.solutionSteps) используем её. Без server-only: работает и в браузере.
 *
 * Шаг = пояснение (text) + строка, которая появляется на доске (line). Цепочка равенств
 * «a = b = c» раскрывается по частям: a, затем = b, затем = c. **Жирное** на доске красное.
 */
import type { FigureSpec } from "@/lib/content/types";
import type { Lang } from "@/lib/i18n/config";
import { pick } from "@/lib/i18n/content";

export type SolStep = {
  title?: string;
  text: string;
  /** Строка на доске; "\n" — несколько строк за один шаг. */
  line?: string;
  /** Пометка действия на полях справа от строки: «· 4», «: 6». */
  note?: string;
  /** Строка с ответом: зелёная рамка. */
  answer?: boolean;
  figure?: FigureSpec;
};

const LETTERS = /[A-Za-zА-Яа-яЁёҚқҒғҢңӨөҰұҮүІіҺһӘә]/g;

/** Без дробей {a/b} и \( … \): считаем только слова. */
function plain(s: string) {
  return s.replace(/\{[^{}]*\}/g, "1").replace(/\\\(.*?\\\)/g, "1").replace(/\*\*/g, "");
}

function isFormula(s: string) {
  const t = plain(s);
  const letters = (t.match(LETTERS) ?? []).length;
  const symbols = (t.match(/[=+\-−×·:*/^<>≤≥≈%()\d]/g) ?? []).length;
  return /[=<>≤≥≈]/.test(t) && letters <= 4 && symbols >= 2;
}

const trimEnd = (s: string) => s.trim().replace(/[.;]+$/, "").trim();

/** Цепочка «a = b = c» → ["a", "= b", "= c"] (не больше 5 частей, иначе одной строкой). */
function chain(f: string): string[] {
  let parts = f.split(/\s=\s/);
  // «x = 90 − 27 = 63»: голая переменная в начале не выносится на доску отдельным шагом
  if (parts.length >= 3 && plain(parts[0]).trim().length <= 2) parts = [`${parts[0]} = ${parts[1]}`, ...parts.slice(2)];
  if (parts.length < 2 || parts.length > 5 || (parts.length === 2 && plain(parts[0]).trim().length <= 2)) return [trimEnd(f)];
  return parts.map((p, i) => (i === 0 ? trimEnd(p) : `= ${trimEnd(p)}`));
}

const SENTENCE_SPLIT = /(?<=[.!?])\s+(?=[А-ЯЁA-ZҚҒҢӨҰҮІҺӘ0-9{(\\*])/;
const MAX_STEPS = 14;

export function deriveSteps(text: string): SolStep[] {
  const src = (text ?? "").replace(/\r/g, "").trim();
  if (!src) return [];

  type Item = { kind: "text" | "formula"; value: string };
  const items: Item[] = [];
  for (const raw of src.split(/\n+/)) {
    const line = raw.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, "").trim();
    if (!line) continue;
    for (const sentence of line.split(SENTENCE_SPLIT)) {
      const s = sentence.trim();
      if (!s) continue;
      if (isFormula(s)) { items.push({ kind: "formula", value: s }); continue; }
      // «Сократим на 6: {12/30} = {2/5}.» → пояснение + формула
      const m = /^(.*?[^:\s]):\s+(.+)$/.exec(s);
      if (m && isFormula(m[2])) { items.push({ kind: "text", value: m[1] }); items.push({ kind: "formula", value: m[2] }); continue; }
      if (m && (plain(m[2]).match(LETTERS) ?? []).length <= 2 && /\d/.test(m[2])) { items.push({ kind: "text", value: m[1] }); items.push({ kind: "formula", value: m[2] }); continue; }
      // «Отношение {400/1200} = {1/3}.» → пояснение «Отношение» + формула
      const w = [...s.matchAll(/[А-Яа-яЁёҚқҒғҢңӨөҰұҮүІіҺһӘә]{3,}/g)].pop();
      if (w && w.index !== undefined) {
        const head = s.slice(0, w.index + w[0].length);
        const tail = s.slice(w.index + w[0].length).trim();
        if (head.length <= s.length - 4 && isFormula(tail) && !/[.!?]$/.test(head)) { items.push({ kind: "text", value: head }); items.push({ kind: "formula", value: tail }); continue; }
      }
      items.push({ kind: "text", value: s });
    }
  }

  const steps: SolStep[] = [];
  let pending = "";
  for (const it of items) {
    if (it.kind === "text") {
      if (pending) steps.push({ text: pending });
      pending = it.value;
    } else {
      const lines = chain(it.value);
      steps.push({ text: pending, line: lines[0] });
      pending = "";
      for (const l of lines.slice(1)) steps.push({ text: "", line: l });
    }
  }
  if (pending) steps.push({ text: pending });

  // слишком длинное — склеиваем хвост в последний шаг
  if (steps.length > MAX_STEPS) {
    const head = steps.slice(0, MAX_STEPS - 1);
    const tail = steps.slice(MAX_STEPS - 1);
    head.push({ text: tail.map((s) => s.text).filter(Boolean).join(" "), line: tail.map((s) => s.line).filter(Boolean).join("   ") || undefined });
    return head;
  }
  return steps;
}

/** Ручные шаги из БД (Task.solutionSteps или i18n.kk.steps); мусор отбрасывается. */
export function parseSteps(v: unknown): SolStep[] | null {
  if (!Array.isArray(v)) return null;
  const out: SolStep[] = [];
  for (const x of v) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    if (typeof o.text !== "string" && typeof o.line !== "string" && !o.figure) continue;
    out.push({
      text: typeof o.text === "string" ? o.text : "",
      ...(typeof o.line === "string" ? { line: o.line } : {}),
      ...(typeof o.note === "string" ? { note: o.note } : {}),
      ...(o.answer === true ? { answer: true } : {}),
      ...(typeof o.title === "string" ? { title: o.title } : {}),
      ...(o.figure && typeof o.figure === "object" && typeof (o.figure as { kind?: unknown }).kind === "string" ? { figure: o.figure as FigureSpec } : {}),
    });
  }
  return out.length ? out : null;
}

/**
 * Ручная сценка на языке ученика. В казахском режиме русскую сценку показываем, только если и само решение
 * не переведено; иначе вернём null, и шаги выведутся из казахского текста решения.
 */
export function stepsFor(task: { solutionSteps: unknown; i18n: unknown }, lang: Lang): SolStep[] | null {
  if (lang !== "kk") return parseSteps(task.solutionSteps);
  const own = parseSteps(pick<unknown>(task.i18n, lang, "steps", null));
  return own ?? (pick(task.i18n, lang, "solution", "") ? null : parseSteps(task.solutionSteps));
}

/** Склонение после числа: 1 часть, 2 части, 5 частей. */
function plural(n: number, one: string, few: string, many: string) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return one;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
  return many;
}

/**
 * Шаги построения рисунка условия: полоса/круг/клетки — сначала считаем все части, потом закрашиваем;
 * числовая прямая — сначала прямая, потом точки по одной. Рисунок остаётся на доске дальше.
 * Остальные виды рисунков показываются на доске целиком, без отдельных шагов.
 */
export function figureSteps(figures: FigureSpec[] | undefined | null, lang: Lang = "ru"): SolStep[] {
  // несколько рисунков (три банки, две фигуры) по одному не строим: доска покажет их все сразу
  if (figures?.length !== 1) return [];
  const f = figures[0];
  const kk = lang === "kk";
  const num = (v: unknown) => (typeof v === "number" ? v : 0);
  if (f.kind === "fraction_bar" || f.kind === "circle") {
    const parts = num(f.parts);
    const shaded = Array.isArray(f.shaded) ? f.shaded.length : 0;
    if (parts < 2 || shaded < 1) return [];
    return [
      { text: kk ? `Барлық тең бөлік саны: **${parts}**.` : `Всего равных частей: **${parts}**.`, figure: { ...f, shaded: [] } },
      { text: kk ? `Боялған бөлік саны: **${shaded}**.` : `Закрашено частей: **${shaded}**.`, figure: f },
    ];
  }
  if (f.kind === "grid") {
    const rows = num(f.rows), cols = num(f.cols);
    const shaded = Array.isArray(f.shaded) ? f.shaded.length : 0;
    if (rows * cols < 2 || shaded < 1) return [];
    const total = `${rows} · ${cols} = **${rows * cols}**`;
    return [
      { text: kk ? `Барлық тор көзді санаймыз: ${total}.` : `Считаем все клетки: ${total}.`, figure: { ...f, shaded: [] } },
      { text: kk ? `Боялған тор көз саны: **${shaded}**.` : `Закрашено клеток: **${shaded}**.`, figure: f },
    ];
  }
  if (f.kind === "number_line") {
    const marks = Array.isArray(f.marks) ? (f.marks as Record<string, unknown>[]) : [];
    if (marks.length === 0 || marks.length > 6) return [];
    // divisions — на сколько равных частей разделён весь показанный отрезок [from; to]
    const n = num(f.divisions) || 1;
    const from = String(num(f.from)).replace("-", "−"), to = String(num(f.to)).replace("-", "−");
    const intro = kk
      ? `Сан түзуі: басы ${from}, соңы ${to}${n > 1 ? `, кесінді ${n} тең бөлікке бөлінген` : ""}.`
      : `Числовая прямая от ${from} до ${to}${n > 1 ? `, отрезок разделён на ${n} ${plural(n, "равную часть", "равные части", "равных частей")}` : ""}.`;
    const mark = (label: unknown) => {
      const l = typeof label === "string" && label ? label : "";
      if (kk) return l ? `${l} нүктесін белгілейміз.` : "Түзуде нүктені белгілейміз.";
      return l ? `Отмечаем точку ${l}.` : "Отмечаем точку на прямой.";
    };
    return [{ text: intro, figure: { ...f, marks: [] } }, ...marks.map((m, k) => ({ text: mark(m.label), figure: { ...f, marks: marks.slice(0, k + 1) } }))];
  }
  return [];
}
