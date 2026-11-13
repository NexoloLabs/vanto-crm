import "server-only"
import { cache } from "react"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import type { Profile } from "@/lib/types"

export type Role = "admin" | "member"

export interface SessionUser {
  id: string
  email: string
  role: Role
  profile: Profile
}

function envEmails() {
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase() || null
  const second = process.env.SECOND_USER_EMAIL?.trim().toLowerCase() || null
  return { admin, second }
}

export function isSupabaseConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
}

/**
 * Синхронизирует ADMIN_EMAIL / SECOND_USER_EMAIL в таблицу allowed_users
 * (через service role, на сервере). Существующие записи не переписываются,
 * чтобы администратор мог отключить пользователя в настройках.
 */
export async function syncEnvAllowedUsers() {
  const admin = createAdminClient()
  if (!admin) return
  const { admin: adminEmail, second } = envEmails()
  const rows = [
    adminEmail && { email: adminEmail, role: "admin" as const, is_active: true },
    second && second !== adminEmail && { email: second, role: "member" as const, is_active: true },
  ].filter(Boolean) as { email: string; role: Role; is_active: boolean }[]

  for (const row of rows) {
    const { data } = await admin.from("allowed_users").select("id").eq("email", row.email).maybeSingle()
    if (!data) await admin.from("allowed_users").insert(row)
  }
}

/**
 * Проверяет, разрешён ли email. Источник истины — таблица allowed_users
 * (её же использует RLS). Переменные окружения используются для
 * первоначального наполнения таблицы.
 */
export async function checkEmailAllowed(email: string | null | undefined): Promise<{ allowed: boolean; role: Role | null; reason?: string }> {
  if (!email) return { allowed: false, role: null, reason: "no_email" }
  const normalized = email.trim().toLowerCase()

  await syncEnvAllowedUsers()

  const admin = createAdminClient()
  if (admin) {
    const { data, error } = await admin
      .from("allowed_users")
      .select("role, is_active")
      .eq("email", normalized)
      .maybeSingle()
    if (error) return { allowed: false, role: null, reason: "db_error" }
    if (!data || !data.is_active) return { allowed: false, role: null, reason: "not_allowed" }
    return { allowed: true, role: data.role as Role }
  }

  // Без service role: проверяем через RLS-функцию от имени пользователя
  const supabase = await createClient()
  const { data: role, error } = await supabase.rpc("current_role_name")
  if (error) return { allowed: false, role: null, reason: "db_error" }
  if (!role) return { allowed: false, role: null, reason: "not_allowed" }
  return { allowed: true, role: role as Role }
}

/** Текущий пользователь CRM или null (кешируется на время запроса) */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (!isSupabaseConfigured()) return null
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const claims = claimsData?.claims
  if (!claims?.sub) return null

  const [{ data: role }, { data: profile }] = await Promise.all([
    supabase.rpc("current_role_name"),
    supabase.from("profiles").select("id, email, full_name, avatar_url").eq("id", claims.sub).maybeSingle(),
  ])
  if (!role) return null

  const email = String(claims.email ?? profile?.email ?? "")
  const meta = (claims.user_metadata ?? {}) as Record<string, string | undefined>
  return {
    id: claims.sub,
    email,
    role: role as Role,
    profile: profile ?? {
      id: claims.sub,
      email,
      full_name: meta.full_name ?? meta.name ?? null,
      avatar_url: meta.avatar_url ?? meta.picture ?? null,
    },
  }
})

/** Для страниц CRM: пользователь обязан быть авторизован и разрешён */
export async function requireUser() {
  if (!isSupabaseConfigured()) redirect("/auth/error?reason=not_configured")
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims?.sub) redirect("/login")
  const user = await getSessionUser()
  if (!user) redirect("/auth/error?reason=not_allowed")
  return user
}

export async function requireAdmin() {
  const user = await requireUser()
  if (user.role !== "admin") redirect("/")
  return user
}

/** Для API-маршрутов: возвращает пользователя или null без редиректа */
export async function getApiUser() {
  return getSessionUser()
}
