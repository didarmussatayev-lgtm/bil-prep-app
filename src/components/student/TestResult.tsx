import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getLang, getT } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n/content";
import { RichText, renderRichInline } from "@/components/content/RichText";
import { SolutionPlayer } from "@/components/tasks/SolutionPlayer";
import { stepsFor } from "@/lib/solution-steps";
import { HelpFlag } from "@/components/tasks/HelpFlag";
import { TaskContent } from "@/components/tasks/TaskContent";
import { parseFigures, parseOptions } from "@/lib/content/types";
import { WEAK_THRESHOLD_PERCENT, type BreakdownRow } from "@/lib/student/tests";
import { MOCK_MAX, scoreMock } from "@/lib/student/nis-mock";
import { BOOK_EXAM_PASS_PERCENT, PAPER_PASS_PERCENT, TOPIC_PASS_PERCENT, getGate } from "@/lib/student/gate";
import { ProgressBar } from "./ProgressBar";
import ui from "./ui.module.css";

type Attempt = {
  scope?: string;
  subjectId?: string;
  level?: number | null;
  topicId?: string | null;
  sectionId?: string | null;
  paperId?: string | null;
  deadlineAt?: Date | null;
  startedAt?: Date;
  finishedAt?: Date | null;
  id: string;
  userId: string;
  questionIds: unknown;
  answers: unknown;
  score: number | null;
  total: number;
  breakdown: unknown;
};

const pct = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0);

export async function TestResult({ attempt, slug }: { attempt: Attempt; slug: string }) {
  const [lang, tr] = [await getLang(), await getT()];
  const ids = attempt.questionIds as string[];
  const answers = (attempt.answers ?? {}) as Record<string, string>;
  const rawBreakdown = (attempt.breakdown ?? []) as BreakdownRow[];
  // названия тем берём из БД на нужном языке (в breakdown лежит русское название на момент завершения)
  const topicRows = await prisma.topic.findMany({
    where: { id: { in: rawBreakdown.map((b) => b.topicId) } },
    select: { id: true, title: true, i18n: true },
  });
  const topicTitle = new Map(topicRows.map((x) => [x.id, pick(x.i18n, lang, "title", x.title)]));
  const breakdown = rawBreakdown
    .map((b) => ({ ...b, title: topicTitle.get(b.topicId) ?? b.title, percent: pct(b.correct, b.total) }))
    .sort((a, b) => a.percent - b.percent); // слабые места — сверху

  const tasks = await prisma.task.findMany({
    where: { id: { in: ids } },
    select: { id: true, question: true, options: true, imageParamsJson: true, correctOption: true, solutionText: true, solutionSteps: true, i18n: true },
  });
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const flagged = new Set(
    (await prisma.helpRequest.findMany({
      where: { userId: attempt.userId, status: "open", taskId: { in: ids } },
      select: { taskId: true },
    })).map((h) => h.taskId),
  );

  const score = attempt.score ?? 0;
  const total = attempt.total;
  const gate = await getGate(attempt.userId);
  const gatedTopic = gate.gated && attempt.scope === "topic";
  const isBook = attempt.scope === "book";
  const isMock = attempt.scope === "mock";
  const mock = isMock ? scoreMock(ids, answers, (id) => byId.get(id)?.correctOption) : null;
  const gatedPaper = gate.gated && attempt.scope === "paper";
  const paperTimed = gatedPaper && attempt.paperId ? !!(await prisma.examPaper.findUnique({ where: { id: attempt.paperId }, select: { timeLimitSeconds: true } }))?.timeLimitSeconds : false;

  // время прохождения и сравнение с прошлой попыткой того же теста
  const secs = attempt.startedAt && attempt.finishedAt ? Math.max(0, Math.round((attempt.finishedAt.getTime() - attempt.startedAt.getTime()) / 1000)) : null;
  const prev = attempt.finishedAt && attempt.subjectId && attempt.scope
    ? await prisma.testAttempt.findFirst({
        where: {
          userId: attempt.userId, subjectId: attempt.subjectId, scope: attempt.scope as never,
          topicId: attempt.topicId ?? null, sectionId: attempt.sectionId ?? null, ...(isMock ? {} : { paperId: attempt.paperId ?? null }),
          finishedAt: { not: null, lt: attempt.finishedAt }, id: { not: attempt.id }, score: { not: null },
        },
        orderBy: { finishedAt: "desc" },
        select: { score: true, total: true },
      })
    : null;
  const delta = prev && prev.total > 0 ? pct(score, total) - pct(prev.score ?? 0, prev.total) : null;
  const fmtTime = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
  const weak = breakdown.filter((b) => b.percent < WEAK_THRESHOLD_PERCENT);

  return (
    <div>
      <section className={ui.score}>
        <p className={ui.scoreBig}>{tr("{a} из {b}", { a: score, b: total })}</p>
        <p className={ui.muted}>{tr("Верных ответов: {p}%", { p: pct(score, total) })}</p>
        <ProgressBar value={pct(score, total)} label={tr("Результат теста")} tone={pct(score, total) >= WEAK_THRESHOLD_PERCENT ? "ok" : "weak"} />
        {(secs !== null || delta !== null) && (
          <ul className={ui.scoreFacts}>
            {secs !== null && <li>⏱ {tr("Время: {t}", { t: fmtTime(secs) })}</li>}
            {delta !== null && (
              <li className={delta > 0 ? ui.factUp : delta < 0 ? ui.factDown : undefined}>
                {delta > 0 ? "▲" : delta < 0 ? "▼" : "＝"}{" "}
                {delta === 0 ? tr("Как в прошлый раз") : tr("К прошлой попытке: {d}%", { d: `${delta > 0 ? "+" : ""}${delta}` })}
              </li>
            )}
          </ul>
        )}
      </section>

      {gatedPaper && (
        <section className={ui.callout} role="status">
          {paperTimed && !attempt.deadlineAt ? (
            <strong>{tr("Тренировка не открывает следующий вариант. Пройдите этот вариант в режиме «Экзамен».")}</strong>
          ) : pct(score, total) >= PAPER_PASS_PERCENT ? (
            <strong>{tr("Отлично! Следующий пробный вариант открыт.")}</strong>
          ) : (
            <>
              <strong>{tr("Чтобы открыть следующий вариант, нужно набрать не менее {p}%.", { p: PAPER_PASS_PERCENT })}</strong>
              <p className={ui.muted}>{tr("Разберите ошибки ниже и пройдите вариант в режиме «Экзамен» ещё раз.")}</p>
            </>
          )}
        </section>
      )}
      {isBook && (
        <section className={ui.callout} role="status">
          {pct(score, total) >= BOOK_EXAM_PASS_PERCENT ? (
            <strong>{tr("Экзамен сдан! Все темы книги и следующая книга открыты.")}</strong>
          ) : (
            <>
              <strong>{tr("Экзамен не сдан: нужно набрать не менее {p}%.", { p: BOOK_EXAM_PASS_PERCENT })}</strong>
              <p className={ui.muted}>{tr("Повторите темы, где результат ниже, и пересдайте экзамен — вопросы подберутся заново.")}</p>
            </>
          )}
        </section>
      )}
      {gatedTopic && (
        <section className={ui.callout} role="status">
          {pct(score, total) >= TOPIC_PASS_PERCENT ? (
            <strong>{tr("Тема пройдена! Следующая тема открыта.")}</strong>
          ) : (
            <>
              <strong>{tr("Чтобы открыть следующую тему, нужно набрать не менее {p}%.", { p: TOPIC_PASS_PERCENT })}</strong>
              <p className={ui.muted}>{tr("Повторите материал и пройдите тест ещё раз — вопросы подберутся заново.")}</p>
            </>
          )}
        </section>
      )}

      {mock && (
        <section aria-labelledby="mock-res">
          <h2 id="mock-res" className={ui.h2}>{tr("Ваш уровень")}</h2>
          <div className={ui.mockLevel} data-level={mock.level.key}>
            <p className={ui.mockPoints}>{mock.points} <span>{tr("из {n} баллов (ориентировочно)", { n: MOCK_MAX })}</span></p>
            <p className={ui.mockLevelTitle}>{tr(mock.level.title)}</p>
            <p className={ui.muted}>
              {mock.level.key === "high" && tr("Вы набираете достаточно, чтобы бороться за грант. Держите уровень и разбирайте ошибки.")}
              {mock.level.key === "good" && tr("Хороший результат: подтяните самые слабые разделы, и шансы вырастут.")}
              {mock.level.key === "middle" && tr("Есть база, но до уверенного результата нужно поработать над слабыми разделами.")}
              {mock.level.key === "start" && tr("Начните с основ: пройдите темы по предметам по порядку и вернитесь к пробному.")}
            </p>
            {mock.belowThreshold && <p className={ui.error} role="alert">{tr("Ниже порога конкурса: чтобы попасть в рейтинг, нужно не менее 35% по математике и 40% по количественным характеристикам.")}</p>}
          </div>
          <ul className={ui.mockRows}>
            {mock.sections.map((s) => (
              <li key={s.key} className={ui.mockRow}>
                <span className={ui.mockName}>{tr(s.title)}</span>
                <ProgressBar value={s.percent} label={tr(s.title)} tone={s.belowThreshold || s.percent < WEAK_THRESHOLD_PERCENT ? "weak" : "ok"} />
                <span className={ui.mockNum}>{s.correct} / {s.total} · {tr("{n} б.", { n: s.points })}</span>
                {s.belowThreshold && <span className={ui.mockFlag}>{tr("ниже порога {p}%", { p: s.threshold ?? 0 })}</span>}
              </li>
            ))}
          </ul>
          <p className={ui.muted}>{tr("Баллы ориентировочные: на конкурсе их считает институт Cito с учётом сложности каждого задания. Здесь балл раздела = доля верных ответов × максимум раздела.")}</p>
          <h3 className={ui.h2}>{tr("Что подтянуть в первую очередь")}</h3>
          <ul style={{ margin: "8px 0 0", paddingLeft: 20 }}>
            {[...mock.sections].sort((a, b) => a.percent - b.percent).slice(0, 3).map((s) => (
              <li key={s.key}><Link href={`/bil/${s.subject}`}>{tr(s.title)}</Link> · {s.percent}%</li>
            ))}
          </ul>
        </section>
      )}

      {(attempt.scope === "paper" || isMock) && (
        <section>
          <h2 className={ui.h2}>{tr("Результат по вопросам")}</h2>
          <ul className={ui.resGrid}>
            {ids.map((id, i) => {
              const t = byId.get(id);
              const mine = answers[id];
              const cls = !mine ? ui.resNone : mine === t?.correctOption ? ui.resOk : ui.resBad;
              return <li key={id}><a href={`#r-${i + 1}`} className={`${ui.resChip} ${cls}`}>{i + 1}</a></li>;
            })}
          </ul>
          <p className={ui.muted}>{tr("Зелёные — верно, красные — неверно, серые — без ответа. Нажмите на номер, чтобы открыть разбор вопроса.")}</p>
        </section>
      )}

      {breakdown.length > 0 && (
        <section>
          <h2 className={ui.h2}>{tr("Результат по темам")}</h2>
          {breakdown.map((b) => (
            <div key={b.topicId} className={ui.breakRow}>
              <span className={ui.breakTitle}>{b.title}</span>
              <ProgressBar value={b.percent} label={b.title} tone={b.percent < WEAK_THRESHOLD_PERCENT ? "weak" : "ok"} />
              <span className={ui.breakNum}>{tr("{a} из {b}", { a: b.correct, b: b.total })}</span>
            </div>
          ))}
        </section>
      )}

      {weak.length > 0 && (
        <section className={ui.callout}>
          <strong>{tr("Что стоит повторить")}</strong>
          <ul style={{ margin: "8px 0 0", paddingLeft: 20 }}>
            {weak.map((b) => (
              <li key={b.topicId}>
                <Link href={`/bil/${slug}/learn/${b.topicId}`}>{b.title}</Link>{" · "}
                <Link href={`/bil/${slug}/practice/${b.topicId}`}>{tr("Закрепить")}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <h2 className={ui.h2}>{tr("Разбор вопросов")}</h2>
      {ids.map((id, i) => {
        const t = byId.get(id);
        if (!t) return null;
        const options = parseOptions(pick(t.i18n, lang, "options", t.options));
        const mine = answers[id];
        const ok = !!mine && mine === t.correctOption;
        const text = (key?: string) => options.find((o) => o.key === key);

        return (
          <article key={id} id={`r-${i + 1}`} className={`${ui.review} ${ok ? ui.reviewOk : ui.reviewBad}`}>
            <p className={ui.questionNum}>{tr("Вопрос {n}", { n: i + 1 })}: {ok ? tr("верно") : mine ? tr("неверно") : tr("нет ответа")}</p>
            <TaskContent question={pick(t.i18n, lang, "question", t.question)} figures={parseFigures(pick(t.i18n, lang, "figure", t.imageParamsJson))} />
            {!ok && (
              <p className={ui.reviewLine}>
                {tr("Ваш ответ")}: {mine ? <>{mine}. {renderRichInline(text(mine)?.text ?? "", `m${i}`)}</> : tr("не выбран")}
              </p>
            )}
            <p className={ui.reviewLine}>
              {tr("Правильный ответ")}: {t.correctOption}. {renderRichInline(text(t.correctOption ?? undefined)?.text ?? "", `c${i}`)}
            </p>
            {pick<string>(t.i18n, lang, "solution", t.solutionText ?? "") && (
              <details>
                <summary>{tr("Показать решение")}</summary>
                <SolutionPlayer text={pick<string>(t.i18n, lang, "solution", t.solutionText ?? "")} steps={stepsFor(t, lang)} figures={parseFigures(pick(t.i18n, lang, "figure", t.imageParamsJson))} />
              </details>
            )}
            {(!ok || flagged.has(id)) && (
              <HelpFlag taskId={id} from={{ source: "test", attemptId: attempt.id }} initiallyFlagged={flagged.has(id)} />
            )}
          </article>
        );
      })}

      <div className={ui.actions}>
        <Link href={isMock ? "/nis/mock" : attempt.scope === "paper" ? `/bil/${slug}/papers` : isBook || gatedTopic ? `/bil/${slug}/learn` : `/bil/${slug}/test`} className={ui.btn}>{isMock ? tr("К пробному по всем предметам") : attempt.scope === "paper" ? tr("К вариантам") : isBook || gatedTopic ? tr("К темам") : tr("К выбору тестов")}</Link>
        <Link href={`/bil/${slug}`} className={ui.btnGhost}>{tr("К предмету")}</Link>
      </div>
    </div>
  );
}
