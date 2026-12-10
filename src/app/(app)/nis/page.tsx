import Link from "next/link";
import { Breadcrumbs } from "@/components/student/Breadcrumbs";
import ui from "@/components/student/ui.module.css";
import { getT } from "@/lib/i18n/server";
import { requireUser } from "@/lib/auth/guards";
import { getAccess } from "@/lib/student/access";
import { getCourseTree, listSubjects, summarize } from "@/lib/student/progress";
import { NIS_SUBJECTS } from "@/lib/student/nav";
import { MOCK_MINUTES } from "@/lib/student/nis-mock";

export default async function NisPage() {
  const user = await requireUser();
  const t = await getT();
  const [subjects, access] = await Promise.all([listSubjects(), getAccess(user.id)]);
  // порядок — как в NIS_SUBJECTS (математика первой); «Комплексное пробное» (nis-today) — отдельным блоком ниже
  const all = await Promise.all(
    subjects
      .filter((s) => NIS_SUBJECTS.includes(s.slug))
      .sort((a, b) => NIS_SUBJECTS.indexOf(a.slug) - NIS_SUBJECTS.indexOf(b.slug))
      .map(async (s) => ({ s, sum: summarize(await getCourseTree(s.id, user.id)) })),
  );
  const items = all.filter((x) => x.s.slug !== "nis-today");
  const mock = all.find((x) => x.s.slug === "nis-today" && x.sum.topics > 0);

  return (
    <main className={ui.container}>
      <Breadcrumbs items={[{ label: "AlMath", href: "/" }, { label: t("Подготовка в НИШ") }]} />
      <h1 className={ui.h1}>{t("Выберите предмет")}</h1>
      <p className={ui.lead}>{t("Обучение, задачи и пробные тесты собраны по предметам.")}</p>

      <div className={ui.tiles} style={{ marginBottom: 16 }}>
        <Link href="/nis/mock" className={ui.tile} style={{ borderColor: "var(--blue)", background: "var(--blue-soft)" }}>
          <h2 className={ui.tileTitle}>{t("Пробное по всем предметам")}</h2>
          <p className={ui.tileText}>{t("Сдайте вариант в формате конкурса и узнайте свой уровень и балл по каждому предмету.")}</p>
          <p className={ui.tileMeta}>{t("180 заданий · {m} минут", { m: MOCK_MINUTES })}</p>
        </Link>
      </div>

      <div className={ui.tiles}>
        {items.map(({ s, sum }) =>
          sum.topics > 0 ? (
            <Link key={s.id} href={`/bil/${s.slug}`} className={ui.tile}>
              <h2 className={ui.tileTitle}>{s.name}</h2>
              <p className={ui.tileText}>{t("Пройдено {p}% курса", { p: sum.percent })}</p>
              <p className={ui.tileMeta}>{t("Изучено тем: {a} из {b}", { a: sum.learned, b: sum.topics })}</p>
            </Link>
          ) : (
            <div key={s.id} className={`${ui.tile} ${ui.tileDisabled}`}>
              <h2 className={ui.tileTitle}>{s.name}</h2>
              <p className={ui.tileText}>{access.restricted ? t("Доступ не открыт") : t("Материалы появятся позже")}</p>
            </div>
          ),
        )}
      </div>

      {mock && (
        <section aria-labelledby="mock-h">
          <h2 id="mock-h" className={ui.h2}>{t("Комплексный пробник")}</h2>
          <div className={ui.tiles}>
            <Link href={`/bil/${mock.s.slug}`} className={ui.tile}>
              <h3 className={ui.tileTitle}>{mock.s.name}</h3>
              <p className={ui.tileMeta}>{t("Изучено тем: {a} из {b}", { a: mock.sum.learned, b: mock.sum.topics })}</p>
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
