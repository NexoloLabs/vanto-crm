import nodemailer from "nodemailer"
import { getApiUser } from "@/lib/auth"
import { emailAddress, emailDraftSchema, renderEmailHtml, uniqueEmailRecipients } from "@/lib/email-template"

export const runtime = "nodejs"

function smtpConfig() {
  const host = process.env.SMTP_HOST?.trim()
  const port = Number(process.env.SMTP_PORT?.trim() || 465)
  const user = process.env.SMTP_USER?.trim()
  const pass = process.env.SMTP_PASSWORD
  const sender = process.env.SMTP_FROM_EMAIL?.trim() || user
  const name = process.env.SMTP_FROM_NAME?.trim()
  const mode = process.env.SMTP_TLS_MODE?.trim() || (port === 465 ? "tls" : "starttls")
  if (!host || !user || !pass || !sender || !emailAddress.safeParse(sender).success ||
      !Number.isInteger(port) || port < 1 || port > 65535 || !["tls", "starttls"].includes(mode)) {
    return null
  }
  return { host, port, user, pass, sender, name, secure: mode === "tls" }
}

export async function GET() {
  const user = await getApiUser()
  if (!user) return Response.json({ error: "Требуется вход" }, { status: 401 })
  if (user.role !== "admin") return Response.json({ allowed: false, sender: null })
  return Response.json({ allowed: true, sender: smtpConfig()?.sender ?? null })
}

export async function POST(request: Request) {
  const user = await getApiUser()
  if (!user) return Response.json({ error: "Требуется вход" }, { status: 401 })
  if (user.role !== "admin") return Response.json({ error: "Отправка доступна администратору CRM" }, { status: 403 })
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return Response.json({ error: "Ожидается JSON" }, { status: 415 })
  }

  const smtp = smtpConfig()
  if (!smtp) return Response.json({ error: "Почта ещё не подключена. Проверьте настройки SMTP на сервере CRM." }, { status: 503 })
  const parsed = emailDraftSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: "Проверьте адресатов, тему, текст и HTML письма." }, { status: 400 })

  const draft = parsed.data
  const recipients = uniqueEmailRecipients(draft.recipients)
  const transport = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    requireTLS: !smtp.secure,
    auth: { user: smtp.user, pass: smtp.pass },
    dnsTimeout: 8_000,
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 20_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  })

  try {
    const result = await transport.sendMail({
      from: { address: smtp.sender, name: smtp.name ?? "" },
      ...(recipients.length === 1
        ? { to: recipients[0] }
        : { envelope: { from: smtp.sender, to: recipients } }),
      subject: draft.subject,
      text: draft.message,
      html: renderEmailHtml(draft.html, draft.message),
    })
    return Response.json({ accepted: result.accepted.length, rejected: result.rejected })
  } catch (error) {
    const code = (error as { code?: string }).code
    if (code === "EAUTH") {
      return Response.json({ error: "Почтовый сервер отклонил вход. Проверьте логин и пароль приложения." }, { status: 502 })
    }
    if (code === "EENVELOPE" || code === "EMESSAGE") {
      return Response.json({ error: "Почтовый сервер отклонил письмо. Проверьте адреса и ограничения почтового сервиса." }, { status: 502 })
    }
    return Response.json({ error: "Почтовый сервер не подтвердил отправку. Проверьте ящик перед повтором." }, { status: 502 })
  } finally {
    transport.close()
  }
}
