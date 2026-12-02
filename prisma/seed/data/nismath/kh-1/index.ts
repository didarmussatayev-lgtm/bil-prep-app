import { SeedTopic } from "../../../types";
import t11 from "./topic-1-1";
import t12 from "./topic-1-2";
import t13 from "./topic-1-3";
import t14 from "./topic-1-4";
import t15 from "./topic-1-5";

/** «Количественные характеристики 1» (по книге EduCon, материал написан заново). Docs: docs/pipeline/BRIEF-quant.md */
export const KH_BOOK_1 = {
  slug: "kh-1",
  title: "Количественные характеристики 1",
  level: 2,
  order: 2,
  hideNew: true,
  topics: [t11, t12, t13, t14, t15] as SeedTopic[],
};
