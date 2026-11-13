import { NextResponse } from "next/server"
import { getApiUser } from "@/lib/auth"
import { aiConfig } from "@/lib/ai/openai"

/** Только флаги «задано / не задано» — сами значения секретов никогда не отдаются клиенту */
export async function GET() {
  const user = await getApiUser()
  if (!user) return NextResponse.json({ error: "Требуется вход" }, { status: 401 })
  const ai = aiConfig()
  const has = (name: string) => Boolean(process.env[name]?.trim())
  return NextResponse.json({
    items: [
      { key: "supabase", label: "Supabase (база данных, авторизация)", configured: has("NEXT_PUBLIC_SUPABASE_URL") && has("NEXT_PUBLIC_SUPABASE_ANON_KEY"), env: ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"] },
      { key: "service_role", label: "Supabase service role (проверка доступа на сервере)", configured: has("SUPABASE_SERVICE_ROLE_KEY"), env: ["SUPABASE_SERVICE_ROLE_KEY"] },
      { key: "access", label: "Разрешённые email из окружения", configured: has("ADMIN_EMAIL"), env: ["ADMIN_EMAIL", "SECOND_USER_EMAIL"] },
      { key: "site_url", label: "Адрес приложения", configured: has("NEXT_PUBLIC_SITE_URL"), env: ["NEXT_PUBLIC_SITE_URL"], optional: true },
      { key: "openai", label: `AI-модель${ai.configured ? ` (${ai.model})` : ""}`, configured: ai.configured, env: ["OPENAI_API_KEY", "OPENAI_BASE_URL", "OPENAI_MODEL"] },
      { key: "tavily", label: "Веб-поиск для AI (Tavily)", configured: ai.webSearch, env: ["TAVILY_API_KEY"], optional: true },
    ],
  })
}
