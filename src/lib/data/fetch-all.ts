import type { PostgrestError } from "@supabase/supabase-js"

type PageQuery<T> = (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>

/** Загружает все строки, обходя лимит Supabase в 1000 строк на запрос */
export async function fetchAll<T>(query: PageQuery<T>, pageSize = 1000): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await query(from, from + pageSize - 1)
    if (error) throw new Error(error.message)
    rows.push(...(data ?? []))
    if (!data || data.length < pageSize) break
  }
  return rows
}

export function unwrap<T>(res: { data: T | null; error: PostgrestError | null }): T {
  if (res.error) throw new Error(translateError(res.error))
  return res.data as T
}

export function translateError(error: { message: string; code?: string }) {
  const m = error.message
  if (m === "Vanto CRM поддерживает не более двух активных пользователей") return "Максимум два активных пользователя"
  if (error.code === "42501" || /row-level security/i.test(m)) return "Недостаточно прав для этого действия"
  if (error.code === "23505") return "Такая запись уже существует"
  if (error.code === "23503") return "Связанная запись не найдена"
  if (/JWT|not authenticated/i.test(m)) return "Сессия истекла, войдите снова"
  if (/Failed to fetch|NetworkError/i.test(m)) return "Нет соединения с сервером"
  return m
}
