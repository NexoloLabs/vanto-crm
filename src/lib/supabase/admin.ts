import "server-only"
import { createClient } from "@supabase/supabase-js"

/**
 * Клиент с service role. Обходит RLS — использовать только на сервере
 * и только для привилегированных операций (bootstrap разрешённых пользователей).
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
