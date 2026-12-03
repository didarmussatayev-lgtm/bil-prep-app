"use client";
import { useT } from "@/lib/i18n/client";
import { normalizePhone, type Channel } from "@/lib/parents";

export type ParentDraft = { parentName: string; childName: string; contactChannel: Channel; contactPhone: string };
export const emptyParentDraft = (): ParentDraft => ({ parentName: "", childName: "", contactChannel: "whatsapp", contactPhone: "" });
/** Можно отправлять: имена от 2 символов, номер похож на казахстанский. */
export const parentDraftReady = (d: ParentDraft) => d.parentName.trim().length >= 2 && d.childName.trim().length >= 2 && !!normalizePhone(d.contactPhone);

/**
 * Поля «Имя родителя / Имя ученика / WhatsApp или Telegram / номер».
 * fieldClass — класс обёртки <label> в стиле формы, куда встраивается (страница входа, админка, кабинет).
 */
export function ParentFieldsInputs({ value, onChange, fieldClass, idPrefix = "pf" }: {
  value: ParentDraft; onChange: (v: ParentDraft) => void; fieldClass?: string; idPrefix?: string;
}) {
  const t = useT();
  const set = <K extends keyof ParentDraft>(k: K, v: ParentDraft[K]) => onChange({ ...value, [k]: v });
  const phoneBad = value.contactPhone.trim().length > 0 && !normalizePhone(value.contactPhone);
  const chan = (c: Channel, label: string) => (
    <label style={{ display: "inline-flex", alignItems: "center", gap: 6, marginRight: 16, fontWeight: 700, cursor: "pointer" }}>
      <input type="radio" name={`${idPrefix}-channel`} checked={value.contactChannel === c} onChange={() => set("contactChannel", c)} />
      {label}
    </label>
  );
  return (
    <>
      <label className={fieldClass} htmlFor={`${idPrefix}-parent`}>
        <span>{t("Имя родителя")}</span>
        <input id={`${idPrefix}-parent`} value={value.parentName} onChange={(e) => set("parentName", e.target.value)} maxLength={80} autoComplete="name" required />
      </label>
      <label className={fieldClass} htmlFor={`${idPrefix}-child`}>
        <span>{t("Имя ученика")}</span>
        <input id={`${idPrefix}-child`} value={value.childName} onChange={(e) => set("childName", e.target.value)} maxLength={80} autoComplete="off" required />
      </label>
      <fieldset style={{ border: 0, padding: 0, margin: "0 0 14px" }}>
        <legend style={{ padding: 0, marginBottom: 6, fontWeight: 700 }}>{t("Куда присылать отчёты родителю")}</legend>
        {chan("whatsapp", "WhatsApp")}
        {chan("telegram", "Telegram")}
      </fieldset>
      <label className={fieldClass} htmlFor={`${idPrefix}-phone`}>
        <span>{value.contactChannel === "telegram" ? t("Номер телефона в Telegram") : t("Номер WhatsApp")}</span>
        <input id={`${idPrefix}-phone`} type="tel" inputMode="tel" value={value.contactPhone} onChange={(e) => set("contactPhone", e.target.value)}
          placeholder="8 747 123 45 67" maxLength={40} autoComplete="tel" aria-invalid={phoneBad || undefined} required />
      </label>
      {phoneBad && <p role="alert" style={{ margin: "-6px 0 12px", color: "var(--danger, #d33)", fontSize: "0.9rem" }}>{t("Номер должен быть казахстанским: 8 7XX XXX XX XX")}</p>}
    </>
  );
}
