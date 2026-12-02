import { SeedTopic } from "../../../types";
import t1 from "./topic-1-1";
import t2 from "./topic-1-2";
import t3 from "./topic-1-3";
import t4 from "./topic-1-4";
import t5 from "./topic-1-5";
import t6 from "./topic-1-6";
import t7 from "./topic-1-7";
import t8 from "./topic-1-8";
import t9 from "./topic-1-9";
import t10 from "./topic-1-10";
import t11 from "./topic-1-11";
import t12 from "./topic-1-12";
import t13 from "./topic-1-13";
import t14 from "./topic-1-14";
import t15 from "./topic-1-15";
import t16 from "./topic-1-16";

/** «Казахский язык 5 класс. Книга 1» (по учебнику EduCon, материал написан заново). Docs: docs/pipeline/BRIEF-kaz5.md */
export const KZ5_BOOK_1 = {
  slug: "kz5-1",
  title: "Казахский язык 5 класс. Книга 1",
  level: 2,
  order: 2,
  hideNew: true,
  topics: [t1, t2, t3, t4, t5, t6, t7, t8, t9, t10, t11, t12, t13, t14, t15, t16] as SeedTopic[],
};
