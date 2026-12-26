/**
 * Проверщик ручных сценок разбора (steps) одной или нескольких тем.
 * npx tsx prisma/seed/validate-steps.ts <файл темы> <kk-файл> [<файл темы> <kk-файл> …]
 *
 * Ошибки: нет сценки ru/kk; шагов не 2–8; разное число шагов; нет ровно одной строки answer или в ней не эталонный
 * ответ; последний шаг без ответа; числа ru ≠ kk; неверное равенство или неравенство; русские слова, унаследованные казахским шагом;
 * нет title/text; упоминание буквы варианта (при загрузке варианты НИШ переставляются); длинная пометка.
 */
import { resolve } from "node:path";
import { mergeKkSteps } from "./steps";
import type { Ans, SeedStep, SeedTask, SeedTopic } from "./types";
import type { KkTopic } from "./data/kk";

const bare = (s: string) => s.replace(/\*\*/g, "");
const squash = (s: string) => bare(s).replace(/[\s{}]/g, "");
const all = (s: SeedStep) => [s.title, s.text, s.line, s.note].filter(Boolean).join(" ");
const nums = (s: string) => (s.match(/\d+(?:[.,]\d+)?/g) ?? []).map((x) => x.replace(",", ".")).sort().join(" ");

function etalon(t: SeedTask): string[] {
  if (t.choice) return [t.choice.options["ABCDE".indexOf(t.choice.correct)]];
  const a = t.ans as Ans;
  switch (a.t) {
    case "int": return [String(a.v).replace("-", "−")];
    case "dec": return [String(a.v).replace(".", ",").replace("-", "−")];
    case "frac": return [`{${a.n}/${a.d}}`];
    case "mixed": return [`{${a.w} ${a.n}/${a.d}}`];
    case "seq": case "set": return a.items;
    case "text": return [a.s];
  }
}
/** Ответ стоит в строке отдельным числом: «3» не находится внутри «36». */
function has(hay: string, needle: string) {
  const h = bare(hay), n = bare(needle);
  const at = (x: string, y: string) => {
    for (let i = x.indexOf(y); i >= 0; i = x.indexOf(y, i + 1)) {
      if (!(/\d/.test(y[0]) && /\d/.test(x[i - 1] ?? "")) && !(/\d$/.test(y) && /\d/.test(x[i + y.length] ?? ""))) return true;
    }
    return false;
  };
  return at(h, n) || (!/^[\d\s{}/]+$/.test(n) && at(squash(h), squash(n)));
}

/** Значение арифметического выражения с дробями {a/b}; null — есть буквы, «?» и т.п. */
function value(src: string): number | null {
  const s = bare(src)
    .replace(/\([\p{L}²³/.\s]+\)/gu, "").replace(/[✓✗]/g, "") // единицы в скобках: (л), (см)
    .replace(/\{(\d+)\s+(\d+)\/(\d+)\}/g, "($1+$2/$3)")
    .replace(/\{([^{}]+)\/([^{}/]+)\}/g, "(($1)/($2))")
    .replace(/(\d),(\d)/g, "$1.$2").replace(/[·×]/g, "*").replace(/:/g, "/").replace(/[−–]/g, "-").trim();
  if (!s || !/^[\d\s.+\-*/()]+$/.test(s)) return null;
  try { const v = Function(`"use strict";return (${s})`)(); return Number.isFinite(v) ? v : null; } catch { return null; }
}
const wrong = (a: number, b: number) => Math.abs(a - b) > 1e-9 * Math.max(1, Math.abs(a));

/** Знаки между соседними частями строки верны; строка, начинающаяся с «=», продолжает предыдущую. */
function badLines(steps: SeedStep[]): string[] {
  const bad: string[] = [];
  let prev: number | null = null;
  for (const line of steps.flatMap((s) => s.line?.split(/\n|, /) ?? [])) {
    const parts = bare(line).split(/([=<>≤≥≈≠])/);
    let left: number | null = parts[0].trim() ? value(parts[0]) : prev;
    for (let i = 1; i < parts.length; i += 2) {
      const right = value(parts[i + 1]);
      if (left !== null && right !== null) {
        const eq = !wrong(left, right);
        const ok = { "=": eq, "≠": !eq, "<": !eq && left < right, ">": !eq && left > right, "≤": eq || left < right, "≥": eq || left > right, "≈": Math.abs(left - right) <= 0.01 * Math.abs(left) }[parts[i]];
        if (!ok) bad.push(line);
      }
      // «{7/12} … = x»: неизвестную часть пропускаем только в цепочке равенств
      left = right ?? (parts[i] === "=" ? left : null);
    }
    prev = left;
  }
  // равенства внутри пояснений: «6 · 3 = 18»
  for (const s of steps) for (const m of s.text.matchAll(/(?<![\d,])((?:\{[^{}]+\}|\d+(?:,\d+)?)(?:\s*[·:+−]\s*(?:\{[^{}]+\}|\d+(?:,\d+)?))+)\s*=\s*(\{[^{}]+\}|\d+(?:,\d+)?)/g)) {
    const a = value(m[1]), b = value(m[2]);
    if (a !== null && b !== null && wrong(a, b)) bad.push(m[0]);
  }
  return bad;
}

const words = (v: unknown): string[] => (JSON.stringify(v ?? "").match(/[а-яёәіңғүұқөһ]{3,}/gi) ?? []);

(async () => {
  const files = process.argv.slice(2);
  if (!files.length || files.length % 2) throw new Error("нужны пары: <файл темы> <kk-файл>");
  let failed = false;
  for (let i = 0; i < files.length; i += 2) {
    const topic = (await import(resolve(files[i]))).default as SeedTopic;
    const kk = (await import(resolve(files[i + 1]))).default as KkTopic;
    const bad: string[] = [];
    let steps = 0, tasks = 0;
    for (const [list, key] of [[topic.practice, "p"], [topic.test, "t"]] as const) for (const t of list) {
      const id = `${key}:${t.n}`;
      const err = (m: string) => bad.push(`${id} ${m}`);
      tasks++;
      const kt = kk.tasks?.[id];
      const ru = t.steps, own = kt?.steps;
      if (!ru) err("нет steps (ru)");
      if (!own) err("нет steps (kk)");
      if (!ru || !own) continue;
      steps += ru.length;
      if (ru.length !== own.length) err(`число шагов ru ${ru.length} ≠ kk ${own.length}`);
      const merged = mergeKkSteps(ru, own);
      for (const [lang, list] of [["ru", ru], ["kk", merged]] as const) {
        const e = (m: string) => err(`[${lang}] ${m}`);
        if (list.length < 2 || list.length > 8) e(`шагов ${list.length}, нужно 2–8`);
        list.forEach((s, k) => {
          if (!s.title?.trim() || !s.text?.trim()) e(`шаг ${k + 1}: нет title или text`);
          if ((s.note?.length ?? 0) > 14) e(`шаг ${k + 1}: пометка длиннее 14 знаков`);
          if (s.note && !s.line) e(`шаг ${k + 1}: пометка без строки`);
          if (/(вариант\p{L}*|нұсқа\p{L}*|ответ\p{L}*|жауа\p{L}*)\s+[A-EА-Е]([^\p{L}]|$)/u.test(all(s))) e(`шаг ${k + 1}: названа буква варианта — пишите само значение`);
          if ((all(s).match(/[{}]/g) ?? []).join("").replace(/\{\}/g, "")) e(`шаг ${k + 1}: непарные скобки { }`);
          if ((all(s).match(/\*\*/g) ?? []).length % 2) e(`шаг ${k + 1}: непарные **`);
        });
        const ans = list.filter((s) => s.answer);
        const src = lang === "kk" && t.choice && kt?.options ? { ...t, choice: { ...t.choice, options: kt.options } } : t;
        const need = etalon(src);
        // единицы у варианта («9 см») на доске пишутся в скобках: сверяем число
        const ok = (s: string) => need.every((n) => has(s, n) || has(s, n.replace(/\s*[\p{L}²³/]+\.?$/u, "")));
        if (ans.length !== 1 || !ans[0].line) e(`строк с answer: ${ans.length}, нужна ровно одна (с line)`);
        else if (!ok(ans[0].line)) e(`в строке ответа «${ans[0].line}» нет эталона «${need.join(", ")}»`);
        const last = list[list.length - 1];
        if (!ok(all(last))) e(`последний шаг не содержит ответ «${need.join(", ")}»`);
        for (const s of list) if (/\{\d+ \*\*/.test(`${s.line} ${s.text}`)) e(`красный числитель ломает смешанное число: ${s.line}`);
        for (const l of badLines(list)) e(`неверно: ${l}`);
      }
      merged.forEach((s, k) => {
        if (ru[k] && nums(all(ru[k])) !== nums(all(s))) err(`шаг ${k + 1}: числа ru «${nums(all(ru[k]))}» ≠ kk «${nums(all(s))}»`);
        for (const f of ["line", "note", "figure"] as const) if (own[k][f] === undefined && words(s[f]).length) err(`шаг ${k + 1}: в ${f} русские слова (${words(s[f]).join(", ")}), нужен свой ${f} в kk`);
      });
    }
    failed ||= bad.length > 0;
    console.log(`${topic.code} ${topic.title}: задач ${tasks}, шагов ${steps}`);
    console.log(bad.length ? bad.join("\n") : "замечаний нет");
  }
  if (failed) process.exitCode = 1;
})();
