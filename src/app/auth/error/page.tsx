import type { Metadata } from "next"
import { CRM_NAME } from "@/lib/brand"
import Link from "next/link"
import { ShieldAlert } from "lucide-react"
import { PandaLogo } from "@/components/brand/panda-logo"
import { buttonVariants } from "@/components/ui/button"

export const metadata: Metadata = { title: "Ошибка входа" }

const MESSAGES: Record<string, { title: string; text: string }> = {
  not_allowed: {
    title: "Доступ запрещён",
    text: "Этот Google-аккаунт не имеет доступа к " + CRM_NAME + ". Войти могут только два разрешённых пользователя. Обратитесь к администратору.",
  },
  oauth: { title: "Ошибка Google", text: "Google вернул ошибку при входе. Попробуйте ещё раз." },
  no_code: { title: "Неверная ссылка входа", text: "Ссылка для входа устарела или повреждена. Начните вход заново." },
  exchange: { title: "Не удалось завершить вход", text: "Сессия входа устарела. Попробуйте войти ещё раз." },
  db_error: {
    title: "Ошибка проверки доступа",
    text: "Не удалось проверить доступ в базе данных. Убедитесь, что миграции Supabase применены.",
  },
  not_configured: {
    title: "Приложение не настроено",
    text: "Не заданы переменные окружения Supabase. Инструкция — в README проекта.",
  },
}

export default async function AuthErrorPage(props: PageProps<"/auth/error">) {
  const sp = await props.searchParams
  const reason = typeof sp.reason === "string" ? sp.reason : "exchange"
  const details = typeof sp.details === "string" ? sp.details : null
  const msg = MESSAGES[reason] ?? MESSAGES.exchange!

  return (
    <main className="grid min-h-screen place-items-center bg-background px-4">
      <div className="vanto-card animate-fade-up w-full max-w-[440px] p-8 text-center">
        <div className="mx-auto flex w-fit items-center gap-2">
          <PandaLogo className="size-10" />
          <span className="text-lg font-bold text-navy">{CRM_NAME}</span>
        </div>
        <div className="mx-auto mt-6 grid size-14 place-items-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
          <ShieldAlert className="size-7" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-navy">{msg.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{msg.text}</p>
        {details && (
          <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-xs break-all text-muted-foreground">{details}</p>
        )}
        <Link href="/login" className={buttonVariants({ className: "mt-6 h-10 w-full rounded-xl" })}>
          Вернуться ко входу
        </Link>
      </div>
    </main>
  )
}
