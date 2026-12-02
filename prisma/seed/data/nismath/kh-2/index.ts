import { SeedTopic } from "../../../types";
import t21 from "./topic-2-1";
import t22 from "./topic-2-2";
import t23 from "./topic-2-3";
import t24 from "./topic-2-4";
import t25 from "./topic-2-5";
import t26 from "./topic-2-6";
import t27 from "./topic-2-7";

/** «Количественные характеристики 2» (по книге EduCon, материал написан заново). Docs: docs/pipeline/BRIEF-quant.md */
export const KH_BOOK_2 = {
  slug: "kh-2",
  title: "Количественные характеристики 2",
  level: 3,
  order: 3,
  hideNew: true,
  topics: [t21, t22, t23, t24, t25, t26, t27] as SeedTopic[],
};
