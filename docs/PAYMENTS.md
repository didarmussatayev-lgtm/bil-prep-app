# Оплата доступа через Kaspi

## Быстрый вариант: перевод на личный Kaspi (без ИП)

Работает сразу, без сервиса kaspi-pos. Номер получателя задаётся в `src/lib/site-info.ts` (`KASPI_TRANSFER`).
Ученик выбирает тариф, видит номер, сумму и просьбу указать логин в комментарии, переводит деньги в приложении
Kaspi и нажимает «Я оплатил(а)». Админу приходит сообщение в Telegram, а в админке → «Оплаты» появляется заявка в
блоке «Ждут проверки». Вы проверяете поступление в Kaspi и нажимаете «Пришло» — доступ продлевается на срок тарифа.
Нажали «Не пришло» — заявка отклоняется.

**Кнопки прямо в Telegram.** Под сообщением об оплате есть кнопки «✅ Подтверждаю» и «❌ Отклонить», так что заходить в админку не нужно. Один раз включите их: админка → «Сегодня» → блок «Уведомления в Telegram» → «Включить кнопки» (сайт сообщает Telegram свой адрес; нужны `TELEGRAM_CHAT_ID` и токен бота: отдельный `TELEGRAM_PAYMENTS_BOT_TOKEN` для оплат, а если его нет — `TELEGRAM_BOT_TOKEN`). Нажатия принимаются только из чатов, перечисленных в `TELEGRAM_CHAT_ID`. Достаточно задать `PAYWALL_ENABLED=true`.

Ниже описан автоматический приём через Kaspi Pay (нужен ИП/ТОО с кассой Kaspi Pay).

Ученик платит за подписку на срок (тарифы правятся в админке → «Оплаты»). После оплаты `User.accessUntil`
продлевается, и материалы открываются. Пока переменная `PAYWALL_ENABLED` не равна `true`, сайт работает
как раньше и никто не платит.

> ⚠️ Приём платежей идёт через [kaspi-pos-automation](https://github.com/tapter-dev/kaspi-pos-automation) —
> неофициальную обёртку над мобильным приложением Kaspi Pay (она входит как iPhone-клиент по SMS кассира).
> Это может нарушать правила Kaspi, а при обновлении приложения Kaspi сервис может перестать работать.
> Поэтому в админке есть ручное подтверждение платежа и ручное продление доступа — резервный путь.

## Как это устроено

```
Ученик ─► /account/subscription ─► POST /api/payments ─► kaspi-pos (qr/create или invoice/create) ─► Kaspi
                                      │                         │
                                      │                         └─ webhook payment.success ─► POST /api/payments/webhook
                                      └─ страница опрашивает GET /api/payments/:id раз в 3 с (резерв, если webhook не дошёл)
```

* Деньги засчитываются один раз: перевод `pending → paid` делается атомарно (`settle()`), поэтому webhook и
  опрос не продлят доступ дважды.
* Webhook публичный, поэтому подпись `X-Webhook-Signature` (HMAC SHA-256) обязательна, а сумма в
  уведомлении должна совпасть с тарифом, иначе платёж помечается «Проверить вручную».
* Ключи Kaspi хранятся только в переменных окружения Railway. В репозитории и логах их нет.

## Настройка (Railway)

### 1. Сервис kaspi-pos-automation

Variables сервиса:

| Переменная | Значение |
|---|---|
| `TOKEN_SECRET_KEY` | `${{ secret(64, "0123456789abcdef") }}` (Railway сам сгенерирует 64 hex-символа; значение нигде не светите) |
| `PORT` | `3000` |
| `WEBHOOKS_JSON` | `[{"url":"https://<адрес-сайта>/api/payments/webhook","events":["payment.success","payment.failed","payment.expired","payment.lost"],"secret":"<KASPI_WEBHOOK_SECRET>"}]` |

> Без `TOKEN_SECRET_KEY` сервис падает при запуске: `FATAL: TOKEN_SECRET_KEY environment variable is not set`.
> Если потом поменять `TOKEN_SECRET_KEY`, сохранённые токены перестанут работать, и кассира нужно будет ввести заново.

**Volume (обязательно).** Файловая система Railway стирается при каждом перезапуске, а сервис хранит в корне
`keypair.json` и `device.json` — «устройство», к которому привязана сессия Kaspi. Без постоянного диска после
каждого деплоя сессия слетает. Service → Settings → Volumes → Add Volume, mount path `/data`.

**Start Command** (Service → Settings → Deploy → Custom Start Command):

```
sh -c 'mkdir -p /data; echo "$WEBHOOKS_JSON" > /data/webhooks.json; for f in keypair.json device.json webhooks.json tracked-payments.json webhook-retries.json; do ln -sf /data/$f $f; done; node server.js'
```

Он кладёт эти файлы на диск `/data` и пишет `webhooks.json` из переменной `WEBHOOKS_JSON`.

### 2. Вход кассира (один раз)

1. Service → Settings → Networking → Generate Domain.
2. Откройте этот адрес, войдите номером **кассира** Kaspi Pay (SMS-код придёт на этот номер).
3. На странице сервиса откройте консоль браузера и выполните `copy(localStorage.getItem('kaspi_session'))` —
   в буфере окажется JSON с `tokenSN`, `vtokenSecret` и `profileId`. Не отправляйте его никому: это ключ к кассе.
4. После входа домен можно удалить (Networking → Remove): сайту он не нужен, он ходит по внутренней сети.

### 3. Переменные сайта (bil-prep-app)

| Переменная | Значение |
|---|---|
| `KASPI_POS_URL` | `http://kaspi-pos-automation.railway.internal:3000` (внутренний адрес сервиса) |
| `KASPI_TOKEN_SN` | `tokenSN` из JSON |
| `KASPI_VTOKEN_SECRET` | `vtokenSecret` из JSON |
| `KASPI_PROFILE_ID` | `profileId` из JSON |
| `KASPI_WEBHOOK_SECRET` | тот же секрет, что в `WEBHOOKS_JSON` |

### 4. Включение

Админка → **Оплаты:** должна быть зелёная строка «Kaspi подключён». Поправьте тарифы, затем задайте
`PAYWALL_ENABLED=true`.

## Что учесть

* **Существующие ученики остаются бесплатными** (`freeAccess=true`). Платными становятся новые ученики,
  созданные при включённой оплате, и те, кого вы переведёте вручную (админка → Оплаты → «Бесплатный доступ»).
* **Сессия кассира может слететь** (вход кассира с другого устройства, обновление Kaspi). Тогда у учеников
  оплата покажет «временно недоступна», а админка — красную строку. Нужно заново войти кассиром и
  обновить `KASPI_TOKEN_SN` и `KASPI_VTOKEN_SECRET`.
* Если деньги пришли, а доступ не открылся — админка → Оплаты → «Пришло» (или «Открыть доступ вручную»).
* Цены по умолчанию (5 000 / 12 000 / 20 000 ₸) — образцы, замените на свои.
