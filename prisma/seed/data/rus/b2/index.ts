import type { SeedTopic } from "../../../types";
import t1 from "./topic-2-1";
import t2 from "./topic-2-2";
import t3 from "./topic-2-3";
import t4 from "./topic-2-4";
import t5 from "./topic-2-5";
import t6 from "./topic-2-6";
import t7 from "./topic-2-7";
import t8 from "./topic-2-8";
import t9 from "./topic-2-9";
import t10 from "./topic-2-10";
import t11 from "./topic-2-11";

/** «Русский язык. Книга 2» (EduCon, уроки 10–20): стили речи и несплошные тексты. См. docs/pipeline/BRIEF-rus2.md. */
export const RUS_BOOK_2 = {
  slug: "rub2",
  title: "Русский язык. Книга 2",
  level: 2,
  order: 2,
  hideNew: true,
  topics: [t1, t2, t3, t4, t5, t6, t7, t8, t9, t10, t11] as SeedTopic[],
};
