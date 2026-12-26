/**
 * Идемпотентный seed: можно запускать сколько угодно раз.
 * Всё ищется по slug/уникальным ключам и обновляется на месте, поэтому id задач
 * не меняются и прогресс учеников (Progress, TestAttempt) не ломается.
 *
 * Запуск: npx prisma db seed   (см. "prisma.seed" в package.json)
 */
import { recalcTopicCounts } from "../../src/lib/student/topic-counts";
import { spawnSync } from "node:child_process";
import { Prisma, PrismaClient } from "@prisma/client";
import { ENTITIES } from "../../src/lib/content-schemas";
import { Ans, Figure, SeedTask, SeedTopic } from "./types";
import { SECTION_1 } from "./data/math/section-1";
import { SECTION_2 } from "./data/math/section-2";
import { SECTION_3 } from "./data/math/section-3";
import { M2_SECTION_1 } from "./data/math2/section-1";
import { M2_SECTION_2 } from "./data/math2/section-2";
import { M2_SECTION_3 } from "./data/math2/section-3";
import { M3_SECTION_1 } from "./data/math3/section-1";
import { M3_SECTION_2 } from "./data/math3/section-2";
import { M4_SECTION_1 } from "./data/math4/section-1";
import { M4_SECTION_2 } from "./data/math4/section-2";
import { G5B1_CHAPTER_1 } from "./data/grade5/book-1/chapter-1";
import { G5B1_CHAPTER_2 } from "./data/grade5/book-1/chapter-2";
import { G5B1_CHAPTER_3 } from "./data/grade5/book-1/chapter-3";
import { G5_CHAPTER_6 } from "./data/grade5/book-2/chapter-6";
import { G5_CHAPTER_4 } from "./data/grade5/book-2/chapter-4";
import { G5_CHAPTER_5 } from "./data/grade5/book-2/chapter-5";
import { LOGIC_SECTION_1 } from "./data/logic/section-1";
import { LOGIC_SECTION_2 } from "./data/logic/section-2b";
import { LOGIC_SECTION_3 } from "./data/logic/section-3";
import { NIS_BOOK_1 } from "./data/nis/book-1";
import { NIS_BOOK_2 } from "./data/nis/book-2";
import { NIS_BOOK_3 } from "./data/nis/book-3";
import { mergeKkSteps } from "./steps";
import { KK_SECTIONS, KK_SUBJECTS, KK_TOPICS } from "./data/kk";
import { ENG_BOOK_1, ENG_BOOK_2, ENG_PAPERS } from "./data/eng";
import { RUS_BOOK_1, RUS_BOOK_2, RUS_PAPERS } from "./data/rus";
import { TODAY_BOOK_1, TODAY_PAPERS } from "./data/today";
import { SCI_PAPERS } from "./data/nis/papers";
import { KAZ_BOOK_1, KAZ_PAPERS, KZ5_BOOK_1, KZ5_BOOK_2 } from "./data/kaz";
import { NIS_MATH_BOOK_1, KH_BOOK_1, KH_BOOK_2 } from "./data/nismath";

const prisma = new PrismaClient();

const ALL_SUBJECTS = [
  { name: "Математика", slug: "math", order: 0, sections: [SECTION_1, SECTION_2, SECTION_3, M2_SECTION_1, M2_SECTION_2, M2_SECTION_3, M3_SECTION_1, M3_SECTION_2, M4_SECTION_1, M4_SECTION_2] },
  { name: "Логика", slug: "logic", order: 1, sections: [LOGIC_SECTION_1, LOGIC_SECTION_2, LOGIC_SECTION_3] },
  { name: "5 класс", slug: "grade5", order: 2, sections: [G5B1_CHAPTER_1, G5B1_CHAPTER_2, G5B1_CHAPTER_3, G5_CHAPTER_4, G5_CHAPTER_5, G5_CHAPTER_6] },
  { name: "Математика (НИШ)", slug: "nis-math", order: 8, sections: [NIS_MATH_BOOK_1, KH_BOOK_1, KH_BOOK_2] },
  { name: "Естествознание", slug: "nis-science", order: 3, sections: [NIS_BOOK_1, NIS_BOOK_2, NIS_BOOK_3] },
  { name: "Английский язык", slug: "nis-english", order: 4, sections: [ENG_BOOK_1, ENG_BOOK_2] },
  { name: "Русский язык", slug: "nis-russian", order: 5, sections: [RUS_BOOK_1, RUS_BOOK_2] },
  { name: "Казахский язык", slug: "nis-kazakh", order: 6, sections: [KAZ_BOOK_1, KZ5_BOOK_1, KZ5_BOOK_2] },
  { name: "Комплексное пробное", slug: "nis-today", order: 7, sections: [TODAY_BOOK_1] },
];

/** SEED_ONLY="grade5,logic" — загрузить только эти предметы (по slug); пусто = все. Нужен автозапуску из GitHub Actions. */
const ONLY = (process.env.SEED_ONLY ?? "").split(",").map((x) => x.trim()).filter(Boolean);
const SUBJECTS = ONLY.length ? ALL_SUBJECTS.filter((x) => ONLY.includes(x.slug)) : ALL_SUBJECTS;

/** SEED_TOPICS="math-1.1.1" — только эти темы (быстрая локальная проверка одной темы); пусто = все. */
const ONLY_TOPICS = new Set((process.env.SEED_TOPICS ?? "").split(",").map((x) => x.trim()).filter(Boolean));

const fmtAns = (a: Ans) =>
  a.t === "int" ? String(a.v)
  : a.t === "dec" ? String(a.v).replace(".", ",")
  : a.t === "frac" ? `{${a.n}/${a.d}}`
  : a.t === "mixed" ? `{${a.w} ${a.n}/${a.d}}`
  : a.t === "seq" ? a.items.join(", ")
  : a.t === "set" ? a.items.join("; ")
  : a.s;

function answerFields(a: Ans) {
  switch (a.t) {
    case "int": return { answerType: "integer", correctAnswerJson: { value: a.v } };
    case "dec": return { answerType: "decimal", correctAnswerJson: { value: a.v } };
    case "frac": return { answerType: "fraction", correctAnswerJson: { num: a.n, denom: a.d } };
    case "mixed": return { answerType: "mixed", correctAnswerJson: { whole: a.w, num: a.n, denom: a.d } };
    case "seq": return { answerType: "sequence", correctAnswerJson: { items: a.items } };
    case "set": return { answerType: "set", correctAnswerJson: { items: a.items } };
    case "text": return { answerType: "text", correctAnswerJson: { text: a.s } };
  }
}

function buildTask(topicId: string, topicSlug: string, t: SeedTask, purpose: "practice" | "test", order: number) {
  const figures: Figure[] | undefined = t.figure ? (Array.isArray(t.figure) ? t.figure : [t.figure]) : undefined;
  const base = {
    topicId,
    slug: `${topicSlug}:${purpose === "test" ? "t" : "p"}:${t.n}`,
    number: t.n,
    order,
    // "purpose" используется только здесь, в slug и в отчёте seed-скрипта — Task.purpose
    // в модели нет (не используется нигде на стороне ученика, см. step5-README): не пишем в БД.
    question: t.q,
    imageParamsJson: figures ?? undefined,
    solutionSteps: t.steps, // нет в файле → seed пишет null и убирает старую сценку из базы
  };
  let data: Record<string, unknown>;
  if (t.choice) {
    data = {
      ...base, type: "test_choice", options: t.choice.options, correctOption: t.choice.correct,
      answerType: null, correctAnswerJson: undefined, solutionText: t.solution ?? "",
    };
  } else if (t.ans) {
    data = {
      ...base, type: "open", options: [], correctOption: null, ...answerFields(t.ans),
      solutionText: t.solution ?? `Ответ: ${fmtAns(t.ans)}`,
    };
  } else {
    throw new Error(`${base.slug}: нужен ans или choice`);
  }
  // Проверяем той же схемой, что и админка (форма эталона, варианты A–E и т.д.)
  const check = ENTITIES.tasks.schema.safeParse(data);
  if (!check.success) throw new Error(`${base.slug}: ${JSON.stringify(check.error.flatten())}`);
  return data;
}

/**
 * Естествознание (НИШ): в файлах тем верный вариант чаще стоит на втором месте, поэтому при загрузке
 * переставляем его по кругу (порядок остальных вариантов сохраняется), чтобы буквы A–E встречались поровну.
 * Одна и та же перестановка применяется к русским и казахским вариантам.
 */
const NIS_SHUFFLE = /^(nis-|en-)/;
function shiftTarget(topicSlug: string, i: number, len: number) {
  let h = 0;
  for (const ch of topicSlug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (i + h) % len;
}
function moveTo<T>(arr: T[], from: number, to: number): T[] {
  const rest = arr.filter((_, j) => j !== from);
  rest.splice(to, 0, arr[from]);
  return rest;
}

/** Казахский перевод пишем с пометкой reviewed:false — пока носитель не проверит. null = перевода нет. */
const kkBag = (fields: Record<string, unknown> | undefined) =>
  fields ? ({ kk: { ...fields, reviewed: false } } as Prisma.InputJsonValue) : Prisma.JsonNull;

const json = (v: unknown) => (v === undefined ? Prisma.JsonNull : (v as Prisma.InputJsonValue));

async function seedTopic(sectionId: string, sectionSlug: string, t: SeedTopic, order: number, report: string[]) {
  const slug = `${sectionSlug}.${t.code}`;
  const kk = KK_TOPICS[slug];
  const topicI18n = kkBag(kk && { title: `${t.code} ${kk.title}`, ...(kk.explanation ? { explanation: kk.explanation } : {}) });
  const topic = await prisma.topic.upsert({
    where: { slug },
    update: { title: `${t.code} ${t.title}`, order, explanationContent: t.explanation, i18n: topicI18n },
    // новая тема сразу видна ученикам (владелец просил ничего не скрывать); повторный seed флаг hidden не трогает
    create: { slug, sectionId, title: `${t.code} ${t.title}`, order, explanationContent: t.explanation, i18n: topicI18n },
  });

  const all = [
    ...t.practice.map((x, i) => ({ x, purpose: "practice" as const, i })),
    ...t.test.map((x, i) => ({ x, purpose: "test" as const, i })),
  ];
  const ids = new Map<string, string>();
  let testIdx = 0;
  for (const { x: x0, purpose, i } of all) {
    let x = x0;
    let kt = kk?.tasks?.[`${purpose === "test" ? "t" : "p"}:${x0.n}`];
    if (NIS_SHUFFLE.test(slug) && x0.choice) {
      const from = "ABCDE".indexOf(x0.choice.correct);
      const to = shiftTarget(slug, testIdx++, x0.choice.options.length);
      x = { ...x0, choice: { options: moveTo(x0.choice.options, from, to), correct: "ABCDE"[to] as "A" | "B" | "C" | "D" | "E" } };
      if (kt?.options && kt.options.length === x0.choice.options.length) kt = { ...kt, options: moveTo(kt.options, from, to) };
    }
    const d = buildTask(topic.id, slug, x, purpose, i) as any;
    const fields = {
      ...d, correctAnswerJson: json(d.correctAnswerJson), imageParamsJson: json(d.imageParamsJson), solutionSteps: json(d.solutionSteps),
      i18n: kkBag(kt && { question: kt.question, ...(kt.options ? { options: kt.options } : {}), ...(kt.solution ? { solution: kt.solution } : {}), ...(kt.figure ? { figure: kt.figure } : {}), ...(kt.steps ? { steps: mergeKkSteps(x.steps, kt.steps) } : {}) }),
    };
    const { slug: taskSlug, ...rest } = fields;
    const task = await prisma.task.upsert({ where: { slug: taskSlug }, update: rest, create: { slug: taskSlug, ...rest } });
    ids.set(`${purpose}:${x.n}`, task.id);
    if (x.review) report.push(`[${t.code} ${purpose === "test" ? "тест" : "задача"} №${x.n}] ${x.review}`);
  }

  // Пул вопросов теста по теме собирается на лету из type="test_choice" (см. src/lib/student/tests.ts) —
  // отдельная модель Test/TestQuestion, которая была в черновике, начиная с шага 5 не используется.

  const placeholders = all.filter(({ x }) => {
    const f = x.figure ? (Array.isArray(x.figure) ? x.figure : [x.figure]) : [];
    return f.some((g) => g.kind === "placeholder");
  }).length;
  console.log(`  ${t.code} ${t.title}: задач ${t.practice.length}, вопросов теста ${t.test.length}, ждут рисунка ${placeholders}, не загружено ${t.pending.length}`);
  return t.pending.map((p) => `[${t.code}] стр. ${p.page}, №${p.n}: ${p.why}`);
}

/** Приводит схему БД в соответствие с schema.prisma (безопасно: только добавляет таблицы/колонки). Без этого новый деплой падает на «column does not exist». */
function syncSchema() {
  if (process.env.SEED_SKIP_DB_PUSH === "1") return;
  const r = spawnSync("npx", ["prisma", "db", "push", "--skip-generate"], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("prisma db push не выполнился — seed остановлен");
}

/** Пробные варианты по английскому: вопросы — обычные test_choice-задачи в скрытой служебной теме, сами варианты — ExamPaper. */
async function seedPapers(slug: string, label: string, papers: typeof ENG_PAPERS) {
  const subject = await prisma.subject.findUnique({ where: { slug }, select: { id: true } });
  if (!subject) return;
  const section = await prisma.section.findFirst({ where: { subjectId: subject.id }, orderBy: { order: "desc" }, select: { id: true } });
  if (!section) return;
  const container = await prisma.topic.upsert({
    where: { slug: `exam-papers-${slug}` },
    update: {},
    create: { slug: `exam-papers-${slug}`, sectionId: section.id, title: "Пробные варианты (служебная тема)", order: 9999, hidden: true, explanationContent: "" },
  });
  console.log(`\n=== ${label}: пробные варианты ===`);
  for (const p of papers) {
    const ids: string[] = [];
    for (const [i, q] of p.questions.entries()) {
      const d = buildTask(container.id, `exam:${p.slug}`, { n: q.n, q: q.q, choice: q.choice, solution: q.sol.ru, figure: q.figure }, "test", i) as any;
      const fields = {
        ...d, correctAnswerJson: json(d.correctAnswerJson), imageParamsJson: json(d.imageParamsJson), solutionSteps: json(d.solutionSteps),
        i18n: kkBag({ question: q.kk?.q ?? q.q, options: q.kk?.options ?? q.choice!.options, solution: q.sol.kk }), // фигуры общие для ru/kk
      };
      const { slug: taskSlug, ...rest } = fields;
      const task = await prisma.task.upsert({ where: { slug: taskSlug }, update: rest, create: { slug: taskSlug, ...rest } });
      ids.push(task.id);
    }
    const base = {
      subjectId: subject.id, groupKey: p.group ?? "training", title: p.title.ru, year: null, order: p.number + (p.fixed ? 10 : 0),
      timeLimitSeconds: p.timeMinutes * 60, questionIds: ids, i18n: { kk: { title: p.title.kk } } as Prisma.InputJsonValue,
    };
    await prisma.examPaper.upsert({ where: { slug: p.slug }, update: base, create: { slug: p.slug, ...base } });
    console.log(`  ${p.title.ru}: вопросов ${ids.length}, ${p.timeMinutes} мин`);
  }
}

async function main() {
  syncSchema();
  const review: string[] = [];
  const pending: string[] = [];

  for (const subjectDef of SUBJECTS) {
    const subject = await prisma.subject.upsert({
      where: { slug: subjectDef.slug },
      update: { name: subjectDef.name, order: subjectDef.order, i18n: kkBag(KK_SUBJECTS[subjectDef.slug]) },
      create: { name: subjectDef.name, slug: subjectDef.slug, order: subjectDef.order, i18n: kkBag(KK_SUBJECTS[subjectDef.slug]) },
    });
    console.log(`\n=== ${subjectDef.name} ===`);
    for (const s of subjectDef.sections) {
      const section = await prisma.section.upsert({
        where: { slug: s.slug },
        update: { title: s.title, order: s.order, level: (s as { level?: number }).level ?? 1, subjectId: subject.id, i18n: kkBag(KK_SECTIONS[s.slug]) },
        create: { slug: s.slug, subjectId: subject.id, title: s.title, order: s.order, level: (s as { level?: number }).level ?? 1, i18n: kkBag(KK_SECTIONS[s.slug]) },
      });
      console.log(`${s.title}:`);
      for (const [i, t] of s.topics.entries()) if (!ONLY_TOPICS.size || ONLY_TOPICS.has(`${s.slug}.${t.code}`)) pending.push(...(await seedTopic(section.id, s.slug, t, i + 1, review)));
    }
  }

  if (!ONLY.length || ONLY.includes("nis-english")) await seedPapers("nis-english", "Английский", ENG_PAPERS);
  if (!ONLY.length || ONLY.includes("nis-russian")) await seedPapers("nis-russian", "Русский", RUS_PAPERS as unknown as typeof ENG_PAPERS);
  if (!ONLY.length || ONLY.includes("nis-science")) await seedPapers("nis-science", "Естествознание", SCI_PAPERS as unknown as typeof ENG_PAPERS);
  if (!ONLY.length || ONLY.includes("nis-kazakh")) await seedPapers("nis-kazakh", "Казахский", KAZ_PAPERS as unknown as typeof ENG_PAPERS);
  if (!ONLY.length || ONLY.includes("nis-today")) await seedPapers("nis-today", "TODAY", TODAY_PAPERS);

  if (review.length) console.log(`\nПроверить вручную (${review.length}):\n` + review.map((r) => " - " + r).join("\n"));
  if (pending.length) console.log(`\nЕщё не загружено (${pending.length}):\n` + pending.map((r) => " - " + r).join("\n"));
}

main().then(() => recalcTopicCounts()).catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
