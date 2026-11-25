This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Исходящая почта CRM

Администратор может отправлять HTML-письма из раздела «Шаблоны сообщений». Укажите настройки в `.env.local` для локального запуска или в секретах окружения на хостинге CRM. Пример для Яндекс Почты:

```dotenv
SMTP_HOST=smtp.yandex.ru
SMTP_PORT=465
SMTP_TLS_MODE=tls
SMTP_USER=you@yandex.ru
SMTP_PASSWORD=your-app-password
SMTP_FROM_NAME="Ваше имя"
```

Для Gmail используйте `smtp.gmail.com`, порт `587` и режим `starttls`. Для Почты Mail используйте `smtp.mail.ru`, порт `465` и режим `tls`. Создайте пароль приложения у почтового сервиса и перезапустите CRM после изменения окружения. `SMTP_FROM_NAME` можно опустить. По умолчанию письма уходят с адреса `SMTP_USER`. Если SMTP-провайдер разрешает отправку с другого адреса, задайте `SMTP_FROM_EMAIL`.

Откройте «Шаблоны сообщений → Написать письмо». В HTML оставьте один маркер `{{message}}` между тегами, например `<td>{{message}}</td>`. Добавьте до 20 адресатов через запятую или с новой строки. При общей отправке адреса получателей скрыты.

## Next.js resources

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
