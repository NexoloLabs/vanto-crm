import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { checkEmailAllowed } from "@/lib/auth"

function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/"
  return value
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get("code")
  const next = safeNext(searchParams.get("next"))
  const oauthError = searchParams.get("error_description") ?? searchParams.get("error")

  const errorUrl = (reason: string, details?: string) => {
    const url = new URL("/auth/error", origin)
    url.searchParams.set("reason", reason)
    if (details) url.searchParams.set("details", details.slice(0, 300))
    return NextResponse.redirect(url)
  }

  if (oauthError) return errorUrl("oauth", oauthError)
  if (!code) return errorUrl("no_code")

  const supabase = await createClient()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)
  if (error || !data.user) return errorUrl("exchange", error?.message)

  // Серверная проверка: в CRM могут войти только разрешённые Google-аккаунты
  const check = await checkEmailAllowed(data.user.email)
  if (!check.allowed) {
    await supabase.auth.signOut()
    return errorUrl(check.reason === "db_error" ? "db_error" : "not_allowed", data.user.email ?? undefined)
  }

  const forwardedHost = request.headers.get("x-forwarded-host")
  const isLocal = process.env.NODE_ENV === "development"
  const base = !isLocal && forwardedHost ? `https://${forwardedHost}` : origin
  return NextResponse.redirect(new URL(next, base))
}
