import Link from "next/link";
import { learnStatus, practiceStatus, SUBJECT_LEVELS, type SectionRow, type Status, type TopicRow } from "@/lib/student/progress";
import { getT } from "@/lib/i18n/server";
import { StartTestButton } from "./StartTestButton";
import { BOOK_EXAM_PASS_PERCENT, bookKey, type Gate } from "@/lib/student/gate";
import { BOOK_EXAM_CONFIG } from "@/lib/student/tests";
import ui from "./ui.module.css";

const LABEL: Record<Status, string> = {
  not_started: "Не начато",
  in_progress: "В процессе",
  done: "Пройдено",
  empty: "Задач пока нет",
};
const TONE: Record<Status, string> = {
  not_started: ui.badgeNone,
  in_progress: ui.badgeProgress,
  done: ui.badgeDone,
  empty: ui.badgeNone,
};

type Mode = "learn" | "practice";

type Tr = (ru: string, vars?: Record<string, string | number>) => string;

function TopicList({ topics, mode, basePath, t: tt }: { topics: TopicRow[]; mode: Mode; basePath: string; t: Tr }) {
  return (
    <ul className={ui.topicList}>
      {topics.map((t) => {
        const status = mode === "learn" ? learnStatus(t) : practiceStatus(t);
        const clickable = !t.locked && !(mode === "practice" && t.practiceTotal === 0);
        const inner = t.locked ? (
          <>
            <span className={ui.topicTitle}><span aria-hidden="true">🔒 </span>{t.title}</span>
            <span className={`${ui.badge} ${ui.badgeNone}`}>{tt("Закрыто")}</span>
          </>
        ) : (
          <>
            <span className={ui.topicTitle}>{t.title}</span>
            {mode === "practice" && t.practiceTotal > 0 && (
              <span className={ui.topicMeta}>{tt("{a} из {b}", { a: t.practiceSolved, b: t.practiceTotal })}</span>
            )}
            <span className={`${ui.badge} ${TONE[status]}`}>{tt(LABEL[status])}</span>
          </>
        );
        return (
          <li key={t.id}>
            {clickable ? (
              <Link href={`${basePath}/${t.id}`} className={ui.topicRow}>{inner}</Link>
            ) : (
              <div className={ui.topicRow} style={t.locked ? { opacity: 0.6 } : undefined} title={t.locked ? tt("Откроется после предыдущей темы") : undefined}>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Экзамен по книге (только при пошаговом открытии): закрыт → можно сдавать → сдан. */
function ExamBox({ gate, subjectId, subjectSlug, level, title, t }: { gate: Gate; subjectId: string; subjectSlug: string; level: number; title: string; t: Tr }) {
  const book = gate.books.get(bookKey(subjectId, level));
  if (!book) return null;
  const q = Math.min(book.pool, BOOK_EXAM_CONFIG.questions);
  return (
    <div className={ui.examBox} data-state={book.state}>
      <p className={ui.examTitle}><span aria-hidden="true">{book.state === "passed" ? "🏆" : book.state === "open" ? "📝" : "🔒"} </span>{t("Экзамен по книге «{n}»", { n: title })}</p>
      {book.state === "locked" && <p className={ui.muted}>{book.lockedBy === "previous" ? t("Откроется после того, как вы сдадите экзамен по предыдущей книге на {p}% и выше.", { p: BOOK_EXAM_PASS_PERCENT }) : t("В этой книге нет тестовых вопросов: следующая книга откроется, когда вы пройдёте все её темы.")}</p>}
      {book.state === "open" && (
        <>
          <p className={ui.muted}>
            {t("Вопросов: {n}, время: {m} мин. Можно сдать в любой момент, не проходя все темы: наберите не менее {p}% — откроются все темы книги и следующая книга.", { n: q, m: BOOK_EXAM_CONFIG.timeLimitSeconds / 60, p: BOOK_EXAM_PASS_PERCENT })}
            {book.bestPct !== null && <> {t("Лучший результат: {p}%.", { p: book.bestPct })}</>}
          </p>
          <div className={ui.actions}>
            <StartTestButton subject={subjectSlug} scope="book" level={level} label={book.bestPct !== null ? t("Пересдать экзамен") : t("Сдавать экзамен")} />
          </div>
        </>
      )}
      {book.state === "passed" && <p className={ui.muted}>{book.bestPct !== null ? t("Экзамен сдан: {p}%. Все темы книги и следующая книга открыты.", { p: book.bestPct }) : t("Книга пройдена. Следующая книга открыта.")}</p>}
    </div>
  );
}

/** «5 из 13» — сколько тем пройдено (обучение) или задач решено (закрепление) в наборе тем. */
function counter(topics: TopicRow[], mode: Mode, tt: Tr) {
  if (mode === "learn") return tt("{a} из {b} тем", { a: topics.filter((t) => t.learned).length, b: topics.length });
  const total = topics.reduce((n, t) => n + t.practiceTotal, 0);
  return tt("{a} из {b} задач", { a: topics.reduce((n, t) => n + t.practiceSolved, 0), b: total });
}

function SectionBlock({ section, mode, basePath, open, t }: { section: SectionRow; mode: Mode; basePath: string; open?: boolean; t: Tr }) {
  return (
    <details className={ui.sectionBox} open={open}>
      <summary className={ui.sectionSummary}>
        <span className={ui.topicTitle}>{section.title}</span>
        <span className={ui.topicMeta}>{counter(section.topics, mode, t)}</span>
      </summary>
      <TopicList topics={section.topics} mode={mode} basePath={basePath} t={t} />
    </details>
  );
}

/**
 * Кликабельное оглавление с индикатором прогресса у каждой темы.
 * Для предметов с уровнями (математика: «Математика 1–4») — раскрывающиеся уровни, внутри
 * раскрывающиеся разделы с названиями; для остальных — плоский список разделов, как раньше.
 */
export async function TopicToc({
  sections,
  mode,
  basePath,
  subjectSlug,
  allowedLevels,
  gate,
  subjectId,
}: {
  sections: SectionRow[];
  mode: Mode;
  basePath: string; // ссылка на тему = `${basePath}/${topic.id}`
  subjectSlug?: string;
  allowedLevels?: number[]; // у ученика с ограниченным доступом — только открытые книги (уровни)
  gate?: Gate; // платный ученик: замки на темах и экзамен после каждой книги
  subjectId?: string;
}) {
  const t = await getT();
  const levels = (subjectSlug ? SUBJECT_LEVELS[subjectSlug] : undefined)?.filter(
    (l) => !allowedLevels || allowedLevels.includes(l.level),
  );

  if (!levels) {
    if (sections.length === 0) return <p className={ui.callout}>{t("Материалы по этому предмету пока не добавлены.")}</p>;
    return (
      <>
        {sections.map((section) => (
          <section key={section.id} aria-labelledby={`sec-${section.id}`}>
            <h2 className={ui.h2} id={`sec-${section.id}`}>{section.title}</h2>
            <TopicList topics={section.topics} mode={mode} basePath={basePath} t={t} />
          </section>
        ))}
        {gate?.gated && subjectId && subjectSlug && [...new Set(sections.map((s) => s.level))].sort((a, b) => a - b).map((level) => (
          <ExamBox key={`exam-${level}`} gate={gate} subjectId={subjectId} subjectSlug={subjectSlug} level={level} title={sections.find((s) => s.level === level)?.title ?? ""} t={t} />
        ))}
      </>
    );
  }

  // уровень, который раскрыт сразу: первый, где есть разделы
  const firstFilled = levels.find((l) => sections.some((s) => s.level === l.level))?.level;

  return (
    <>
      {levels.map(({ level, title }) => {
        const own = sections.filter((s) => s.level === level);
        const topics = own.flatMap((s) => s.topics);
        return (
          <details key={level} className={ui.levelBox} open={level === firstFilled || (gate?.gated && own.some((s) => s.topics.some((x) => !x.locked && !gate.completed.has(x.id))))}>
            <summary className={ui.levelSummary}>
              <span className={ui.levelTitle}>{t(title)}</span>
              {own.length > 0 && <span className={ui.topicMeta}>{counter(topics, mode, t)}</span>}
            </summary>
            {own.length === 0 ? (
              <p className={ui.levelSoon}>{t("Материалы этого уровня появятся позже.")}</p>
            ) : (
              <div className={ui.levelBody}>
                {own.map((s) => (
                  <SectionBlock key={s.id} section={s} mode={mode} basePath={basePath} t={t} />
                ))}
                {gate?.gated && subjectId && subjectSlug && <ExamBox gate={gate} subjectId={subjectId} subjectSlug={subjectSlug} level={level} title={t(title)} t={t} />}
              </div>
            )}
          </details>
        );
      })}
    </>
  );
}
