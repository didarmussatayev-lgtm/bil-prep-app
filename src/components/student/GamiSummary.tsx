import Link from "next/link";
import { getLang, getT } from "@/lib/i18n/server";
import { levelTitle, ptsText } from "@/lib/gamification/config";
import { getSummary } from "@/lib/gamification/engine";
import { ProgressBar } from "./ProgressBar";
import ui from "./ui.module.css";
import styles from "./gami.module.css";

/** Блок на главной: уровень и очки, серия, цель дня, обратный отсчёт до экзамена. */
/** minimal — без таймлайна экзаменов и цели дня (страница достижений: они уже есть на главной). */
export async function GamiSummary({ userId, showLink = true, minimal = false }: { userId: string; showLink?: boolean; minimal?: boolean }) {
  const [lang, t, g] = [await getLang(), await getT(), await getSummary(userId)];
  const done = g.todayPoints >= g.goal;
  return (
    <section className={styles.panel} aria-label={t("Мой прогресс")}>
      {!minimal && g.exams.length > 0 && <ExamTimeline exams={g.exams} lang={lang} t={t} />}

      <div className={styles.row}>
        <div className={styles.stat}>
          <span className={styles.statNum}>🔥 {g.streak}</span>
          <span className={styles.statLbl}>{t("дней подряд")}</span>
        </div>
        {!minimal && <div className={`${styles.stat} ${styles.row}`} style={{ minWidth: 220 }}>
          <div className={`${styles.goalRing} ${done ? styles.goalDone : ""}`} style={{ ["--p" as string]: Math.min(100, (g.todayPoints / g.goal) * 100) }} data-label={done ? "✓" : `${g.todayPoints}/${g.goal}`} />
          <div style={{ flex: 1, minWidth: 120 }}>
            <span className={styles.statNum} style={{ fontSize: "1.05rem" }}>{done ? t("Цель дня выполнена!") : t("Цель дня")}</span>
            <span className={styles.statLbl}>{t("Цель — решить {n} задач. Изученная тема или тест засчитываются как {n} задач.", { n: g.goal })}</span>
          </div>
        </div>}
      </div>
      {g.atRisk && <p className={styles.warn}>{t("Позанимайтесь сегодня, чтобы не потерять серию!")}</p>}

      <div>
        <div className={styles.row} style={{ justifyContent: "space-between" }}>
          <strong>⭐ {t("Уровень {n}", { n: g.level })} · {levelTitle(g.level, lang)}</strong>
          <span className={ui.muted} style={{ margin: 0 }}>{ptsText(g.xp, lang)}</span>
        </div>
        <ProgressBar value={(g.levelInto / g.levelNeed) * 100} label={t("До следующего уровня")} />
        <p className={ui.muted}>{t("До следующего уровня: {p}", { p: ptsText(g.levelTo - g.xp, lang) })}</p>
      </div>
      {showLink && <Link href="/achievements" className={ui.btnGhost}>🏆 {t("Мои достижения")}</Link>}
    </section>
  );
}

type Exam = Awaited<ReturnType<typeof getSummary>>["exams"][number];

/**
 * Таймлайн экзаменов: «сегодня» → экзамены по порядку. Точки стоят на равных расстояниях (экзамены обычно близко друг к другу
 * и далеко от сегодня — в масштабе подписи бы слиплись); над отрезком между экзаменами — сколько дней от предыдущего.
 */
function ExamTimeline({ exams, lang, t }: { exams: Exam[]; lang: string; t: Awaited<ReturnType<typeof getT>> }) {
  const fmt = (key: string) => new Date(`${key}T00:00:00`).toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU", { day: "numeric", month: "short" });
  const first = exams[0];
  return (
    <div className={styles.tl}>
      <div className={styles.tlHead}>
        <strong>{first.daysLeft === 0 ? t("Сегодня экзамен «{t}» — удачи!", { t: first.title }) : t("До экзамена «{t}»: {n} дн.", { t: first.title, n: first.daysLeft })}</strong>
        {first.daysLeft > 0 && first.topicsLeft > 0 && <span className={styles.statLbl}>{t("Осталось изучить {a} тем из {b} в ваших курсах — около {c} в неделю.", { a: first.topicsLeft, b: first.topicsTotal, c: first.topicsPerWeek })}</span>}
      </div>
      <div className={styles.tlTrack} role="list" aria-label={t("Даты экзаменов")}>
        <div className={styles.tlLine} aria-hidden="true" />
        <div className={styles.tlToday} aria-hidden="true"><span>{t("Сегодня")}</span></div>
        {exams.map((e, i) => {
          const pos = ((i + 1) / exams.length) * 100;
          const prev = i === 0 ? 0 : exams[i - 1].daysLeft;
          const prevPos = (i / exams.length) * 100;
          const align = i === exams.length - 1 ? styles.tlRight : "";
          return (
            <div key={e.id} role="listitem" className={`${styles.tlMark} ${styles.tlBelow} ${align}`} style={{ left: `${pos}%` }}>
              <span className={styles.tlGap} style={{ left: `${-(pos - prevPos) / 2}cqw` }} aria-hidden="true">{t("{n} дн.", { n: e.daysLeft - prev })}</span>
              <span className={styles.tlDot} aria-hidden="true" />
              <span className={styles.tlLabel}>
                <b>{e.title}</b>
                <span>{fmt(e.date)}</span>
                <span>{e.daysLeft === 0 ? t("сегодня") : t("{n} дн.", { n: e.daysLeft })}</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
