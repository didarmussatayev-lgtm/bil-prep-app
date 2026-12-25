/**
 * Пошаговый разбор задачи («доска»): из обычного текста решения получаем шаги, а при наличии
 * ручной сценки (Task.solutionSteps) используем её. Без server-only: работает и в браузере.
 *
 * Шаг = пояснение (text) + строка, которая появляется на доске (line). Цепочка равенств
 * «a = b = c» раскрывается по частям: a, затем = b, затем = c. **Жирное** на доске красное.
 */
export type SolStep = { text: string; line?: string; title?: string };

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

/** Ручные шаги из БД (Task.solutionSteps): массив { text, line?, title? }; мусор отбрасывается. */
export function parseSteps(v: unknown): SolStep[] | null {
  if (!Array.isArray(v)) return null;
  const out: SolStep[] = [];
  for (const x of v) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    if (typeof o.text !== "string" && typeof o.line !== "string") continue;
    out.push({
      text: typeof o.text === "string" ? o.text : "",
      ...(typeof o.line === "string" ? { line: o.line } : {}),
      ...(typeof o.title === "string" ? { title: o.title } : {}),
    });
  }
  return out.length ? out : null;
}
