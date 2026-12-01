/**
 * Синхронизирует администратора с переменными окружения ADMIN_LOGIN и ADMIN_PASSWORD (Railway → Variables).
 * Запускается при каждом старте сайта (см. railway.json) и никогда не роняет запуск: при любой проблеме
 * только пишет предупреждение в лог.
 *   - переменных нет → ничего не делает;
 *   - пароль короче 12 символов → пропускает (как и create-admin);
 *   - админа нет → создаёт; пароль совпадает → ничего не меняет (сессии не сбрасываются);
 *   - пароль в переменной изменился → обновляет пароль и завершает старые сессии этого админа;
 *   - логин занят обычным учеником → не трогает его.
 */
import { prisma } from "../src/lib/prisma";
import { hashPassword, verifyPassword } from "../src/lib/auth/password";

async function main() {
  const login = process.env.ADMIN_LOGIN?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!login || !password) {
    console.log("[sync-admin] ADMIN_LOGIN / ADMIN_PASSWORD не заданы — пропускаю.");
    return;
  }
  if (password.length < 12) {
    console.warn("[sync-admin] ADMIN_PASSWORD короче 12 символов — пропускаю.");
    return;
  }

  const existing = await prisma.user.findUnique({ where: { login }, select: { id: true, role: true, passwordHash: true } });
  if (!existing) {
    await prisma.user.create({ data: { login, passwordHash: await hashPassword(password), role: "admin" } });
    console.log(`[sync-admin] создан администратор "${login}".`);
    return;
  }
  if (existing.role !== "admin") {
    console.warn(`[sync-admin] логин "${login}" занят учеником — не трогаю. Задайте другой ADMIN_LOGIN.`);
    return;
  }
  if (await verifyPassword(password, existing.passwordHash)) {
    console.log(`[sync-admin] администратор "${login}" уже в порядке.`);
    return;
  }
  await prisma.user.update({ where: { id: existing.id }, data: { passwordHash: await hashPassword(password) } });
  await prisma.session.updateMany({ where: { userId: existing.id, revoked: false }, data: { revoked: true, revokedReason: "password_reset" } });
  console.log(`[sync-admin] пароль администратора "${login}" обновлён из переменной.`);
}

main()
  .catch((e) => console.warn("[sync-admin] не удалось:", e instanceof Error ? e.message : e))
  .finally(() => prisma.$disconnect());
