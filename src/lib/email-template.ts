import { z } from "zod"

export const MESSAGE_PLACEHOLDER = "{{message}}"
export const MAX_EMAIL_RECIPIENTS = 20
export const MAX_EMAIL_SUBJECT = 200
export const MAX_EMAIL_MESSAGE = 30_000
export const MAX_EMAIL_HTML = 100_000

export const DEFAULT_EMAIL_HTML = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body style="margin:0; background:#f1f5f9; color:#172033; font:16px/1.6 Arial,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="16">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="24"
        style="max-width:600px; background:#fff; border:1px solid #e2e8f0">
        <tr><td>${MESSAGE_PLACEHOLDER}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`

export const emailAddress = z.email().max(254)

export const emailDraftSchema = z.object({
  recipients: z.array(emailAddress).min(1).max(MAX_EMAIL_RECIPIENTS),
  subject: z.string().trim().min(1).max(MAX_EMAIL_SUBJECT).regex(/^[^\r\n]+$/),
  message: z.string().trim().min(1).max(MAX_EMAIL_MESSAGE),
  html: z.string().max(MAX_EMAIL_HTML).refine(hasMessagePlaceholder),
})

export function hasMessagePlaceholder(template: string) {
  const first = template.indexOf(MESSAGE_PLACEHOLDER)
  return first >= 0 && first === template.lastIndexOf(MESSAGE_PLACEHOLDER)
}

export function uniqueEmailRecipients(recipients: string[]) {
  return [...new Map(recipients.map((address) => [address.toLowerCase(), address])).values()]
}

export function renderEmailHtml(template: string, message: string) {
  const escaped = message
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
    .replace(/\r\n?|\n/g, "<br>\n")

  return template.replace(MESSAGE_PLACEHOLDER, () => escaped)
}
