/** Название тарифа на языке ученика: казахское из админки, иначе перевод из словаря (t), иначе русское. */
export function planTitle(p: { title: string; titleKk?: string | null }, lang: string, t: (key: string) => string): string {
  if (lang !== "kk") return p.title;
  return p.titleKk?.trim() || t(p.title);
}
