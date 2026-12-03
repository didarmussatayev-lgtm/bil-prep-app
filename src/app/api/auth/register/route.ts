import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getT } from "@/lib/i18n/server";
import { hashPassword } from "@/lib/auth/password";
import { checkLoginRate, registerLoginFailure } from "@/lib/auth/rate-limit";
import { createSession } from "@/lib/auth/session";
import { paywallEnabled } from "@/lib/payments/config";
import { claimTransfer, startTransfer } from "@/lib/payments/service";
import { PARENT_FIELDS_ERROR, parentFieldsSchema } from "@/lib/parents";

const RESERVED = new Set(["admin", "administrator", "student", "студент", "root", "demo"]);
const schema = z.object({
  login: z.string().trim().min(3).max(32).regex(/^[\w.-]+$/).transform((v) => v.toLowerCase()),
  password: z.string().min(8).max(200),
  planId: z.string().max(40).optional(), // с тарифом: сразу создаём заявку «Я оплатил(а)» (перевод на Kaspi)
}).merge(parentFieldsSchema); // имя родителя, имя ученика, WhatsApp/Telegram — обязательны (отчёты родителям)

// POST /api/auth/register — ученик сам создаёт аккаунт. Доступно только при включённой оплате:
// новый аккаунт не получает доступа к урокам, пока не оплатит тариф (freeAccess=false).
export async function POST(req: Request) {
  const t = await getT();
  if (!paywallEnabled()) return NextResponse.json({ error: t("Регистрация сейчас закрыта") }, { status: 404 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  // не больше 10 регистраций с одного адреса за 15 минут (каждая попытка, успешная или нет, считается)
  const key = `register:${ip}`;
  const rate = checkLoginRate(key, 10);
  if (!rate.allowed) {
    return NextResponse.json({ error: t("Слишком много попыток. Повторите через {m} мин.", { m: Math.max(1, Math.ceil(rate.retryAfterSec / 60)) }) }, { status: 429 });
  }
  registerLoginFailure(key);

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const parentIssue = parsed.error.issues.some((i) => ["parentName", "childName", "contactChannel", "contactPhone"].includes(String(i.path[0])));
    return NextResponse.json({ error: parentIssue ? t(PARENT_FIELDS_ERROR) : t("Логин: 3–32 символа (буквы, цифры, . _ -), пароль: от 8 символов") }, { status: 400 });
  }
  const { login, password, planId, parentName, childName, contactChannel, contactPhone } = parsed.data;
  if (RESERVED.has(login) || (await prisma.user.findUnique({ where: { login }, select: { id: true } }))) {
    return NextResponse.json({ error: t("Такой логин уже занят") }, { status: 409 });
  }
  if (login === password.toLowerCase()) return NextResponse.json({ error: t("Пароль не должен совпадать с логином") }, { status: 400 });

  let user: { id: string };
  try {
    user = await prisma.user.create({ data: { login, passwordHash: await hashPassword(password), role: "student", freeAccess: false, parentName, childName, contactChannel, contactPhone }, select: { id: true } });
  } catch {
    return NextResponse.json({ error: t("Такой логин уже занят") }, { status: 409 }); // гонка двух регистраций
  }
  await createSession(user.id, { ip, userAgent: req.headers.get("user-agent") });
  if (planId) {
    try {
      const pay = await startTransfer(user.id, planId);
      await claimTransfer(pay.id, user.id); // заявка сразу «ждёт проверки», админу уходит уведомление
    } catch {
      /* аккаунт создан; оплатить можно со страницы «Доступ» */
    }
  }
  return NextResponse.json({ ok: true, redirectTo: "/account/subscription" }, { status: 201 });
}
