"use client"

import { useId, useRef, useState, type FormEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import { Loader2, Mail, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  DEFAULT_EMAIL_HTML,
  MAX_EMAIL_HTML,
  MAX_EMAIL_MESSAGE,
  MAX_EMAIL_RECIPIENTS,
  MAX_EMAIL_SUBJECT,
  MESSAGE_PLACEHOLDER,
  emailAddress,
  emailDraftSchema,
  hasMessagePlaceholder,
  renderEmailHtml,
  uniqueEmailRecipients,
} from "@/lib/email-template"
import { useLocalStorage } from "@/lib/use-local-storage"

export function EmailComposerButton({ recipient = "", subject = "", message = "" }: {
  recipient?: string
  subject?: string
  message?: string
}) {
  const [open, setOpen] = useState(false)
  const [sending, setSending] = useState(false)

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!sending) setOpen(next) }}>
      <DialogTrigger render={<Button variant="outline" className="bg-card" />}>
        <Mail /> Написать письмо
      </DialogTrigger>
      {open && <EmailComposer recipient={recipient} subject={subject} message={message} sending={sending} setSending={setSending} />}
    </Dialog>
  )
}

function EmailComposer({ recipient, subject: initialSubject, message: initialMessage, sending, setSending }: {
  recipient: string
  subject: string
  message: string
  sending: boolean
  setSending: (value: boolean) => void
}) {
  const id = useId()
  const inFlight = useRef(false)
  const [recipientText, setRecipientText] = useState(recipient)
  const [subject, setSubject] = useState(initialSubject)
  const [message, setMessage] = useState(initialMessage)
  const [storedHtml, setHtml] = useLocalStorage("email-template-html", DEFAULT_EMAIL_HTML)
  const html = typeof storedHtml === "string" ? storedHtml : DEFAULT_EMAIL_HTML
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  const status = useQuery({
    queryKey: ["email-sender"],
    queryFn: async (): Promise<{ allowed: boolean; sender: string | null }> => {
      const response = await fetch("/api/email")
      if (!response.ok) throw new Error("Не удалось проверить подключение почты")
      return response.json()
    },
  })
  const sender = status.data?.sender
  const recipients = uniqueEmailRecipients(recipientText.split(/[\s,;]+/).filter(Boolean))
  const invalid = recipients.filter((address) => !emailAddress.safeParse(address).success)
  const hasPlaceholder = hasMessagePlaceholder(html)
  const draft = { recipients, subject, message, html }
  const canSend = Boolean(sender && emailDraftSchema.safeParse(draft).success)
  const preview = renderEmailHtml(html, message.trim() || "Здесь появится текст письма.")
  const previewDocument = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; style-src 'unsafe-inline'">${preview.replace(/^\s*<!doctype html\s*>/i, "")}`

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current || !canSend) return
    inFlight.current = true
    setSending(true)
    setFeedback(null)

    try {
      const response = await fetch("/api/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      })
      const result = await response.json()
      if (!response.ok) {
        setFeedback({ text: result.error ?? "Не удалось отправить письмо.", error: true })
        return
      }
      setRecipientText(result.rejected.join("\n"))
      setFeedback({
        text: result.rejected.length
          ? `Почтовый сервер принял письмо для ${result.accepted} из ${recipients.length}. Отклонённые адреса остались в поле «Кому».`
          : `Почтовый сервер принял письмо. Адресатов — ${result.accepted}.`,
        error: Boolean(result.rejected.length),
      })
    } catch {
      setFeedback({ text: "CRM не получила подтверждение отправки. Проверьте ящик перед повтором.", error: true })
    } finally {
      inFlight.current = false
      setSending(false)
    }
  }

  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-5xl" showCloseButton={!sending}>
      <DialogHeader className="pr-8">
        <DialogTitle>Новое письмо</DialogTitle>
        <DialogDescription>
          {status.isPending ? "Проверяем подключение почты…" :
            status.isError ? "Не удалось проверить подключение почты." :
            !status.data.allowed ? "Отправка с личного ящика доступна администратору CRM." :
            sender ? <>От <span className="font-medium text-foreground">{sender}</span></> :
            "Для отправки подключите SMTP в настройках сервера CRM."}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={send} className="grid gap-4">
        <fieldset disabled={sending} className="grid min-w-0 gap-4">
          <label className="grid min-w-0 gap-1.5">
            <span className="font-medium">Кому</span>
            <Textarea value={recipientText} onChange={(event) => setRecipientText(event.target.value)}
              rows={2} maxLength={MAX_EMAIL_RECIPIENTS * 256} placeholder="ivan@example.com, anna@example.com"
              aria-describedby={`${id}-recipients`} aria-invalid={Boolean(invalid.length || recipients.length > MAX_EMAIL_RECIPIENTS)} />
            <span id={`${id}-recipients`} className="break-all text-xs text-muted-foreground">
              {invalid.length ? `Проверьте адреса: ${invalid.join(", ")}` :
                recipients.length > MAX_EMAIL_RECIPIENTS ? `Максимум ${MAX_EMAIL_RECIPIENTS} адресатов за отправку.` :
                `${recipients.length}/${MAX_EMAIL_RECIPIENTS}. Адреса через запятую или с новой строки. Список скрыт от получателей.`}
            </span>
          </label>
          <label className="grid gap-1.5">
            <span className="font-medium">Тема</span>
            <Input value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={MAX_EMAIL_SUBJECT} required />
          </label>
          <label className="grid gap-1.5">
            <span className="font-medium">Текст письма</span>
            <Textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={MAX_EMAIL_MESSAGE}
              rows={5} required placeholder="Здравствуйте! …" />
          </label>
          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            <label className="grid min-w-0 gap-1.5">
              <span className="font-medium">HTML-шаблон</span>
              <Textarea value={html} onChange={(event) => setHtml(event.target.value)} maxLength={MAX_EMAIL_HTML}
                aria-invalid={!hasPlaceholder} aria-describedby={`${id}-html`} spellCheck={false}
                className="h-72 resize-none font-mono text-xs leading-relaxed" />
              <span id={`${id}-html`} className="text-xs text-muted-foreground">
                {hasPlaceholder ? "Текст подставляется вместо " : "Укажите в HTML одно место для текста "}
                <code>{MESSAGE_PLACEHOLDER}</code>. HTML сохраняется в этом браузере.
              </span>
            </label>
            <div className="grid min-w-0 content-start gap-1.5">
              <span className="font-medium">Предпросмотр</span>
              <iframe title="Предпросмотр письма" srcDoc={previewDocument} sandbox="" referrerPolicy="no-referrer"
                className="h-72 w-full rounded-lg border bg-white" />
              <span className="text-xs text-muted-foreground">В почтовом клиенте оформление может отличаться.</span>
            </div>
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <div className={feedback?.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"} role="status">
            {feedback?.text}
          </div>
          <Button type="submit" disabled={sending || !canSend}>
            {sending ? <Loader2 className="animate-spin" /> : <Send />}
            {sending ? "Отправляем…" : "Отправить"}
          </Button>
        </div>
      </form>
    </DialogContent>
  )
}
