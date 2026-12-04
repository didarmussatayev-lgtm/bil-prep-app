import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getLang, getT } from "@/lib/i18n/server";
import { ACHIEVEMENTS, levelTitle, ptsText } from "@/lib/gamification/config";
import { getSummary } from "@/lib/gamification/engine";
import { hasParentData } from "@/lib/parents";
import { paywallEnabled } from "@/lib/payments/config";
import { MINUTES_PER_TASK, getNextStep, type CourseKey } from "@/lib/student/next-step";
import { NIS_SUBJECTS, STANDALONE_SUBJECTS } from "@/lib/student/nav";
import { flattenTopics, getCourseTree, listSubjects, summarize } from "@/lib/student/progress";
import ui from "./ui.module.css";
import s from "./home.module.css";

type T = Awaited<ReturnType<typeof getT>>;
type Summary = Awaited<ReturnType<typeof getSummary>>;

export const ruPlural = (n: number, one: string, few: string, many: string) => {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
};

const courseName = (c: CourseKey, t: T) => (c === "nis" ? t("НИШ") : c === "bil" ? t("БИЛ") : t("5 класс"));

/** 17. Один блок «Сегодня»: следующая тема, цель дня и кнопка. */
export async function TodayCard({ userId, summary }: { userId: string; summary: Summary }) {
  const [t, lang, step] = [await getT(), await getLang(), await getNextStep(userId)];
  if (!step) return null;
  const pct = Math.min(100, Math.round((summary.todayPoints / summary.goal) * 100));
  const tasks = step.tasksLeft;
  const tasksText = lang === "kk" ? t("{n} есеп қалды", { n: tasks }) : `${t("Осталось")} ${tasks} ${ruPlural(tasks, "задача", "задачи", "задач")}`;
  const sub =
    step.kind === "test" ? t("Тест начат — без ответа вопросов: {n}", { n: tasks })
    : step.kind === "locked" ? t("Пройдите тест по теме — после него откроется следующая.")
    : tasks > 0 ? `${tasksText} · ${t("около {m} минут", { m: tasks * MINUTES_PER_TASK })}`
    : t("Теория и задачи темы");
  const cta = step.kind === "test" ? t("Продолжить тест") : step.kind === "locked" ? t("К тесту по теме") : step.kind === "practice" ? t("Продолжить занятие") : t("Начать занятие");
  return (
    <section className={`${s.card} ${s.today}`} aria-labelledby="today-h">
      <h2 id="today-h" className={s.todayTitle}>{step.title}</h2>
      <p className={s.sub}>{courseName(step.course, t)}, {step.subject} · {sub}</p>
      <div className={s.goalHead}>
        <span>{pct >= 100 ? t("Цель дня выполнена!") : t("Цель дня")}</span>
        <span>{t("{a} из {b}", { a: Math.min(summary.todayPoints, summary.goal), b: summary.goal })}</span>
      </div>
      <div className={s.bar} role="progressbar" aria-label={t("Цель дня")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={t("{a} из {b}", { a: Math.min(summary.todayPoints, summary.goal), b: summary.goal })}>
        <div className={s.barFill} style={{ width: `${pct}%` }} />
      </div>
      <p className={s.note}>{t("Цель — решить {n} задач. Изученная тема или тест засчитываются как {n} задач.", { n: summary.goal })}</p>
      <Link href={step.href} className={`${ui.btnLarge} ${s.todayBtn}`}>{cta}</Link>
    </section>
  );
}

/** 18. «Задачи на разбор» — всегда под «Сегодня». */
export async function HelpCard({ userId }: { userId: string }) {
  const [t, n] = [await getT(), await prisma.helpRequest.count({ where: { userId, status: "open" } })];
  return (
    <section className={`${s.card} ${s.help}`}>
      <div>
        <h2>{t("Задачи на разбор")} {n > 0 && <span className={s.count}>{n}</span>}</h2>
        <p>{n > 0 ? t("Вернитесь к ним, когда будете готовы, или разберите с преподавателем.") : t("Сюда попадают задачи с отметкой «Не смог решить»")}</p>
      </div>
      <Link href="/account/help" className={s.more}>{t("Открыть")} →</Link>
    </section>
  );
}

/** 19. Карточки курсов с прогрессом вместо трёх кнопок. */
export async function CourseCards({ userId }: { userId: string }) {
  const [t, lang, subjects, step] = [await getT(), await getLang(), await listSubjects(), await getNextStep(userId)];
  const groups: { key: CourseKey; href: string; slugs: string[] }[] = [
    { key: "nis", href: "/nis", slugs: subjects.filter((x) => NIS_SUBJECTS.includes(x.slug)).map((x) => x.slug) },
    { key: "bil", href: "/bil", slugs: subjects.filter((x) => !STANDALONE_SUBJECTS.includes(x.slug)).map((x) => x.slug) },
    { key: "grade5", href: "/bil/grade5", slugs: subjects.filter((x) => x.slug === "grade5").map((x) => x.slug) },
  ];
  const cards = (
    await Promise.all(
      groups.map(async (g) => {
        let sections = 0, topics = 0, learned = 0, units = 0, done = 0;
        const names: string[] = [];
        for (const slug of g.slugs) {
          const sub = subjects.find((x) => x.slug === slug)!;
          const tree = (await getCourseTree(sub.id, userId)).filter((x) => x.topics.length > 0);
          if (tree.length === 0) continue;
          sections += tree.length;
          const rows = flattenTopics(tree);
          topics += rows.length;
          learned += rows.filter((r) => r.learned).length;
          const sum = summarize(tree); // тот же % курса, что на страницах предметов: темы + решённые задачи
          units += sum.topics + sum.tasks;
          done += sum.learned + sum.solved;
          names.push(sub.name.replace(/\s*\([^)]*\)\s*$/, ""));
        }
        return { ...g, sections, topics, learned, names, pct: units ? Math.round((done / units) * 100) : 0 };
      }),
    )
  ).filter((c) => c.topics > 0);
  if (cards.length === 0) return <p className={ui.callout}>{t("Учебные материалы пока не добавлены. Загляните позже.")}</p>;
  const single = cards.length === 1;
  const main = single ? null : (step?.course ?? cards[0].key);
  return (
    <section aria-labelledby="courses-h">
      <h2 id="courses-h" className={s.h2}>{t("Мои курсы")}</h2>
      <ul className={`${s.courses} ${single ? s.coursesOne : ""}`}>
        {cards.map((c) => {
          const pct = c.pct;
          const what = c.key === "nis"
            ? lang === "kk" ? t("{n} бөлім", { n: c.sections }) : `${c.sections} ${ruPlural(c.sections, "раздел", "раздела", "разделов")}`
            : c.key === "bil" ? c.names.join(", ") : "";
          return (
            <li key={c.key}>
              <Link href={c.href} className={`${s.course} ${c.key === main ? s.courseMain : ""}`}>
                <h3>{courseName(c.key, t)}</h3>
                <p>{what ? `${what} · ` : ""}{t("пройдено {p}% · тем изучено: {a} из {b}", { p: pct, a: c.learned, b: c.topics })}</p>
                <div className={s.bar} role="progressbar" aria-label={t("Прогресс курса {c}", { c: courseName(c.key, t) })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <div className={s.barFill} style={{ width: `${pct}%` }} />
                </div>
                {c.key === main && <span className={s.mainTag}>{t("Основной курс")}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** 20. Срок ближайшего экзамена; остальные даты — по клику. */
export async function ExamCard({ summary }: { summary: Summary }) {
  const [t, lang] = [await getT(), await getLang()];
  const [first, ...rest] = summary.exams;
  if (!first) return null;
  const fmt = (key: string) => new Date(`${key}T00:00:00`).toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU", { day: "numeric", month: "long" });
  const days = (n: number) => (lang === "kk" ? t("{n} күн", { n }) : `${n} ${ruPlural(n, "день", "дня", "дней")}`);
  return (
    <section className={s.card} aria-label={t("Экзамены")}>
      <p className={s.examLbl}>{first.daysLeft === 0 ? t("Сегодня экзамен") : t("До экзамена {e}", { e: t(first.title) })}</p>
      <p className={s.examDays}>{first.daysLeft === 0 ? t(first.title) : days(first.daysLeft)}</p>
      <p className={s.examDate}>{fmt(first.date)}</p>
      {rest.length > 0 && (
        <details className={s.details}>
          <summary>{t("Другие экзамены")}: {rest.map((e) => t(e.title)).join(", ")}</summary>
          <ul>
            {rest.map((e) => <li key={e.id}>{t(e.title)} <span>{fmt(e.date)} · {days(e.daysLeft)}</span></li>)}
          </ul>
          {first.topicsLeft > 0 && first.daysLeft > 0 && (
            <p className={s.note}>{t("Осталось изучить {a} тем из {b} в ваших курсах — около {c} в неделю.", { a: first.topicsLeft, b: first.topicsTotal, c: first.topicsPerWeek })}</p>
          )}
        </details>
      )}
    </section>
  );
}

/** 21. Серия дней, уровень и достижения — одним блоком. */
export async function LevelCard({ summary }: { summary: Summary }) {
  const [t, lang] = [await getT(), await getLang()];
  const pct = Math.round((summary.levelInto / summary.levelNeed) * 100);
  return (
    <section className={s.card}>
      <Link href="/achievements" className={s.lvlLink}>
        <div className={s.lvlHead}>
          <strong>{t("Уровень {n}", { n: summary.level })} · {levelTitle(summary.level, lang)}</strong>
          <span>{ptsText(summary.xp, lang)}</span>
        </div>
        <div className={s.bar} role="progressbar" aria-label={t("До следующего уровня")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <div className={s.barFill} style={{ width: `${pct}%` }} />
        </div>
        <p className={s.note}>
          {summary.streak > 0 ? t("Дней подряд: {n}", { n: summary.streak }) : t("Позанимайтесь сегодня — начнётся серия дней")}
          {" · "}
          {summary.achievements.length > 0 ? t("Достижения: {b} из {c}", { b: summary.achievements.length, c: ACHIEVEMENTS.length }) : t("Достижений впереди: {c}", { c: ACHIEVEMENTS.length })}
        </p>
      </Link>
      {summary.atRisk && <p className={s.warn}>{t("Позанимайтесь сегодня, чтобы не потерять серию!")}</p>}
    </section>
  );
}

/** 22. Напоминание о данных родителя — в правой колонке, ниже остального. */
export async function ParentCard({ userId }: { userId: string }) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { parentName: true, childName: true, contactChannel: true, contactPhone: true, isDemo: true } });
  if (!u || u.isDemo || hasParentData(u)) return null;
  const t = await getT();
  return (
    <section className={`${s.card} ${s.parent}`}>
      <h2>{t("Отчёт родителям")}</h2>
      <p>{t("Раз в неделю в WhatsApp или Telegram")}</p>
      <Link href="/account/profile" className={s.more}>{t("Заполнить")} →</Link>
    </section>
  );
}

/** Строка о сроке доступа (крупная плашка AccessBanner остаётся, когда до конца меньше недели). */
export async function AccessLine({ userId }: { userId: string }) {
  if (!paywallEnabled()) return null;
  const [t, lang, u] = [await getT(), await getLang(), await prisma.user.findUnique({ where: { id: userId }, select: { freeAccess: true, accessUntil: true, isDemo: true } })];
  if (!u || u.freeAccess || u.isDemo || !u.accessUntil || u.accessUntil.getTime() < Date.now()) return null;
  const until = u.accessUntil.toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU", { day: "numeric", month: "long", year: "numeric" });
  return (
    <p className={s.access}>{t("Доступ открыт до {d}", { d: until })} · <Link href="/account/subscription">{t("Продлить")}</Link></p>
  );
}

