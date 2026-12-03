import { z } from "zod";

/** Данные для отчётов родителям: общие правила для регистрации, админки и личного кабинета. */

export const CHANNELS = ["whatsapp", "telegram"] as const;
export type Channel = (typeof CHANNELS)[number];
export const CHANNEL_LABEL: Record<Channel, string> = { whatsapp: "WhatsApp", telegram: "Telegram" };

/** Тарифы как на странице входа; «Бесплатно» — стипендиаты и ученики, созданные до включения оплаты. */
export const TARIFFS = ["Офлайн", "Онлайн", "Самостоятельно", "Бесплатно"] as const;

/**
 * Казахстанский номер к виду 7XXXXXXXXXX (11 цифр). Принимает «8 747 360 95 14», «+7 (747) 360-95-14», «7473609514».
 * null — номер не похож на казахстанский/российский мобильный.
 */
export function normalizePhone(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (d.length === 10) d = "7" + d;
  if (d.length === 11 && d.startsWith("8")) d = "7" + d.slice(1);
  return /^7\d{10}$/.test(d) ? d : null;
}

/** +7 747 360 95 14 */
export function formatPhone(d: string | null | undefined): string {
  if (!d) return "";
  return /^7\d{10}$/.test(d) ? `+7 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}` : d;
}

/** Ссылка, по которой админ пишет родителю: wa.me для WhatsApp, t.me/+номер для Telegram. */
export function contactLink(channel: Channel | null | undefined, phone: string | null | undefined): string | null {
  if (!channel || !phone) return null;
  return channel === "whatsapp" ? `https://wa.me/${phone}` : `https://t.me/+${phone}`;
}

const name = z.string().trim().min(2).max(80);

/** Поля «родитель / ребёнок / контакт»; телефон приводится к 7XXXXXXXXXX. */
export const parentFieldsSchema = z.object({
  parentName: name,
  childName: name,
  contactChannel: z.enum(CHANNELS),
  contactPhone: z.string().max(40).transform((v, ctx) => {
    const p = normalizePhone(v);
    if (!p) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "phone" });
    return p ?? "";
  }),
});
export type ParentFields = z.infer<typeof parentFieldsSchema>;

export const PARENT_FIELDS_ERROR = "Укажите имя родителя, имя ребёнка и номер WhatsApp или Telegram (например, 8 747 123 45 67)";

/** Все ли поля для отчёта заполнены. */
export const hasParentData = (u: { parentName: string | null; childName: string | null; contactChannel: string | null; contactPhone: string | null }) =>
  !!(u.parentName && u.childName && u.contactChannel && u.contactPhone);
