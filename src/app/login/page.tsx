import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getLang, getT } from "@/lib/i18n/server";
import { planTitle } from "@/lib/payments/plan-title";
import { prisma } from "@/lib/prisma";
import { listActivePlans } from "@/lib/payments/service";
import { paywallEnabled } from "@/lib/payments/config";
import { ensureDemoUser } from "@/lib/demo";
import { LoginForm } from "./LoginForm";

const NOTICES: Record<string, string> = {
  expired: "Сессия закончилась через 8 часов. Войдите снова.",
  replaced: "В аккаунт вошли с другого устройства, поэтому эта сессия завершена.",
  admin: "Администратор завершил вашу сессию. Войдите снова.",
  password_reset: "Пароль был изменён. Войдите с новым паролем.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  // уже вошёл — на главную (сюда попадает только валидная сессия, зацикливания нет)
  const s = await getSession();
  if (s.ok) redirect(s.user.role === "admin" ? "/admin" : "/");

  await ensureDemoUser().catch(() => {}); // демо-аккаунт для кнопки «Войти в демо»
  const { reason } = await searchParams;
  const t = await getT();
  const lang = await getLang();
  // настоящие цифры курса для первого экрана; без базы страница входа всё равно открывается
  const stats = await Promise.all([prisma.topic.count({ where: { hidden: false } }), prisma.task.count()])
    .then(([topics, tasks]) => ({ topics, tasks }))
    .catch(() => null);
  // цена самостоятельного обучения — из тарифов (то, что реально платит ученик)
  // тарифы доступа к сайту — те же, что в админке → «Оплаты» и в «Купить доступ»
  const plans = await listActivePlans().then((ps) => ps.map((p) => ({ id: p.id, title: planTitle(p, lang, t), months: p.months, price: p.price }))).catch(() => []);
  return <LoginForm notice={reason && NOTICES[reason] ? t(NOTICES[reason]) : undefined} stats={stats} plans={plans} canRegister={paywallEnabled()} />;
}
