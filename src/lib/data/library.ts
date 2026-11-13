"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createClient } from "@/lib/supabase/client"
import type {
  AllowedUser,
  Analysis,
  AnalysisKind,
  HistoryEvent,
  MessageTemplate,
  Notification,
  Product,
  Profile,
  Prompt,
} from "@/lib/types"
import { fetchAll, unwrap } from "./fetch-all"

type LibraryTable = "prompts" | "message_templates" | "products"
type RowOf<T extends LibraryTable> = T extends "prompts" ? Prompt : T extends "message_templates" ? MessageTemplate : Product

function clean(values: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined) continue
    out[k] = typeof v === "string" && v.trim() === "" ? null : v
  }
  return out
}

export function useLibrary<T extends LibraryTable>(table: T) {
  return useQuery({
    queryKey: [table],
    queryFn: () =>
      fetchAll<RowOf<T>>((from, to) =>
        createClient()
          .from(table)
          .select("*")
          .order(table === "products" ? "name" : "title", { ascending: true })
          .range(from, to)
      ),
  })
}

export function useSaveLibraryItem<T extends LibraryTable>(table: T) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, values }: { id?: string; values: Partial<RowOf<T>> }) => {
      const sb = createClient()
      const payload = clean(values as Record<string, unknown>)
      const q = id ? sb.from(table).update(payload).eq("id", id) : sb.from(table).insert(payload)
      return unwrap(await q.select().single()) as RowOf<T>
    },
    onMutate: async ({ id, values }) => {
      if (!id) return
      await qc.cancelQueries({ queryKey: [table] })
      qc.setQueryData<RowOf<T>[]>([table], (old) => old?.map((r) => (r.id === id ? { ...r, ...values } : r)))
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: [table] })
      qc.invalidateQueries({ queryKey: ["history"] })
    },
  })
}

export function useDeleteLibraryItem(table: LibraryTable) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      unwrap(await createClient().from(table).delete().eq("id", id).select("id"))
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [table] })
      qc.invalidateQueries({ queryKey: ["history"] })
    },
  })
}

// ---------------------------------------------------------------- AI-результаты

export function useAnalyses(companyId: string | undefined, kind?: AnalysisKind) {
  return useQuery({
    queryKey: ["analyses", companyId ?? "none", kind ?? "all"],
    enabled: Boolean(companyId),
    queryFn: async () => {
      let q = createClient()
        .from("business_analyses")
        .select("*")
        .eq("company_id", companyId!)
        .order("created_at", { ascending: false })
        .limit(100)
      if (kind) q = q.eq("kind", kind)
      return unwrap(await q) as Analysis[]
    },
  })
}

export function useRecentAnalyses(limit = 20) {
  return useQuery({
    queryKey: ["analyses", "recent", limit],
    queryFn: async () =>
      unwrap(
        await createClient()
          .from("business_analyses")
          .select("id, company_id, kind, version, title, created_at, created_by, model")
          .order("created_at", { ascending: false })
          .limit(limit)
      ) as Analysis[],
  })
}

// ---------------------------------------------------------------- История

export interface HistoryFilters {
  companyId?: string
  userId?: string
  type?: string
  from?: string
  to?: string
  limit?: number
}

export function useHistory(filters: HistoryFilters = {}) {
  return useQuery({
    queryKey: ["history", filters],
    queryFn: async () => {
      let q = createClient()
        .from("interaction_history")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(filters.limit ?? 500)
      if (filters.companyId) q = q.eq("company_id", filters.companyId)
      if (filters.userId) q = q.eq("user_id", filters.userId)
      if (filters.type) q = q.eq("action_type", filters.type)
      if (filters.from) q = q.gte("created_at", `${filters.from}T00:00:00`)
      if (filters.to) q = q.lte("created_at", `${filters.to}T23:59:59.999`)
      return unwrap(await q) as HistoryEvent[]
    },
  })
}

export function useAddNote() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ companyId, note }: { companyId: string | null; note: string }) => {
      const { error } = await createClient().rpc("add_history_note", { p_company_id: companyId, p_note: note })
      if (error) throw new Error(error.message)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["history"] }),
  })
}

// ---------------------------------------------------------------- Уведомления

export function useNotifications() {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: async () =>
      unwrap(
        await createClient().from("notifications").select("*").order("created_at", { ascending: false }).limit(50)
      ) as Notification[],
    refetchInterval: 5 * 60 * 1000,
  })
}

export function useMarkNotifications() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[] | "all") => {
      let q = createClient().from("notifications").update({ is_read: true }).eq("is_read", false)
      if (ids !== "all") q = q.in("id", ids)
      unwrap(await q.select("id"))
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  })
}

// ---------------------------------------------------------------- Пользователи и настройки

export function useProfiles() {
  return useQuery({
    queryKey: ["profiles"],
    staleTime: 10 * 60 * 1000,
    queryFn: async () =>
      unwrap(await createClient().from("profiles").select("id, email, full_name, avatar_url")) as Profile[],
  })
}

export function useAllowedUsers() {
  return useQuery({
    queryKey: ["allowed_users"],
    queryFn: async () =>
      unwrap(await createClient().from("allowed_users").select("*").order("created_at")) as AllowedUser[],
  })
}

/** Обновление своего отображаемого имени (RLS разрешает менять только свой профиль) */
export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, full_name }: { id: string; full_name: string | null }) => {
      unwrap(await createClient().from("profiles").update({ full_name }).eq("id", id).select("id"))
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profiles"] }),
  })
}

export function useAddAllowedUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ email, role }: { email: string; role: "admin" | "member" }) => {
      unwrap(
        await createClient()
          .from("allowed_users")
          .insert({ email: email.trim().toLowerCase(), role, is_active: true })
          .select("id")
      )
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["allowed_users"] }),
  })
}

export function useUpdateAllowedUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      ...values
    }: { id: string; role?: "admin" | "member"; is_active?: boolean; display_name?: string | null }) => {
      unwrap(await createClient().from("allowed_users").update(values).eq("id", id).select("id"))
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["allowed_users"] }),
  })
}

export function useDeleteAllowedUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      unwrap(await createClient().from("allowed_users").delete().eq("id", id).select("id"))
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["allowed_users"] }),
  })
}

export function useSettings<T = unknown>(key: string, fallback: T) {
  return useQuery({
    queryKey: ["settings", key],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const row = unwrap(await createClient().from("app_settings").select("value").eq("key", key).maybeSingle()) as {
        value: T
      } | null
      return (row?.value ?? fallback) as T
    },
  })
}

export function useSaveSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ key, value }: { key: string; value: unknown }) => {
      unwrap(await createClient().from("app_settings").upsert({ key, value }, { onConflict: "key" }).select("id"))
    },
    onSuccess: (_d, { key }) => qc.invalidateQueries({ queryKey: ["settings", key] }),
  })
}
