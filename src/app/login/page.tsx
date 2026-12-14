import type { Metadata } from "next"
import { CRM_NAME } from "@/lib/brand"
import { redirect } from "next/navigation"
import { BarChart3, Bot, KanbanSquare, ShieldCheck } from "lucide-react"
import { PandaLogo } from "@/components/brand/panda-logo"
import { getSessionUser, isSupabaseConfigured } from "@/lib/auth"
import { GoogleButton } from "./google-button"

export const metadata: Metadata = { title: "Вход" }

const FEATURES = [
  { icon: KanbanSquare, text: "Воронка продаж и карточки компаний" },
  { icon: Bot, text: "AI-анализ бизнеса и персональные сообщения" },
  { icon: BarChart3, text: "Аналитика по реальным оплатам" },
]

export default async function LoginPage(props: PageProps<"/login">) {
  const sp = await props.searchParams
  const next = typeof sp.next === "string" ? sp.next : undefined
  const configured = isSupabaseConfigured()

  if (configured && (await getSessionUser())) redirect(next && next.startsWith("/") ? next : "/")

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-background px-4 py-10">
      <div className="pointer-events-none absolute -top-40 -left-32 size-[480px] rounded-full bg-[#4f5bf0]/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 -bottom-40 size-[480px] rounded-full bg-[#7c4dff]/10 blur-3xl" />

      <div className="vanto-card animate-fade-up relative w-full max-w-[420px] p-8 sm:p-10">
        <div className="flex flex-col items-center text-center">
          <div className="grid size-20 place-items-center rounded-3xl bg-card ring-1 ring-border shadow-(--shadow-float)">
            <PandaLogo className="size-14" />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-navy">{CRM_NAME}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Войдите, чтобы продолжить работу с клиентами
          </p>
        </div>

        <div className="mt-8">
          {configured ? (
            <GoogleButton next={next} />
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300">
              Supabase ещё не настроен. Укажите <code>NEXT_PUBLIC_SUPABASE_URL</code> и{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> в переменных окружения (см. README).
            </div>
          )}
        </div>

        <ul className="mt-8 space-y-2.5">
          {FEATURES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-sm text-muted-foreground">
              <span className="grid size-8 place-items-center rounded-lg bg-accent text-accent-foreground">
                <Icon className="size-4" />
              </span>
              {text}
            </li>
          ))}
        </ul>

        <div className="mt-8 flex items-center justify-center gap-1.5 border-t pt-5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5" />
          Доступ только для двух разрешённых аккаунтов
        </div>
      </div>
    </main>
  )
}
