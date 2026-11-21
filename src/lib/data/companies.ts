"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import type { Company, CompanyInput, Payment } from "@/lib/types"
import type { CompanyStatus } from "@/lib/constants"
import { fetchAll, unwrap } from "./fetch-all"

export const companyKeys = {
  all: ["companies"] as const,
  one: (id: string) => ["companies", id] as const,
  payments: (id?: string) => ["payments", id ?? "all"] as const,
}

export function useCompanies() {
  return useQuery({
    queryKey: companyKeys.all,
    queryFn: () =>
      fetchAll<Company>((from, to) =>
        createClient().from("companies").select("*").order("created_at", { ascending: false }).range(from, to)
      ),
  })
}

export function useCompany(id: string | undefined) {
  const qc = useQueryClient()
  return useQuery({
    queryKey: companyKeys.one(id ?? ""),
    enabled: Boolean(id),
    queryFn: async () =>
      unwrap(await createClient().from("companies").select("*").eq("id", id!).maybeSingle()) as Company | null,
    initialData: () => qc.getQueryData<Company[]>(companyKeys.all)?.find((c) => c.id === id),
  })
}

function cleanInput<T extends Record<string, unknown>>(input: T) {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(input)) {
    if (v === undefined) continue
    out[k] = typeof v === "string" && v.trim() === "" ? null : v
  }
  return out
}

export function useSaveCompany() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, values }: { id?: string; values: Partial<CompanyInput> }) => {
      const sb = createClient()
      const payload = cleanInput(values)
      delete payload.paid_amount
      delete payload.paid_status
      if (id) {
        return unwrap(await sb.from("companies").update(payload).eq("id", id).select().single()) as Company
      }
      return unwrap(await sb.from("companies").insert(payload).select().single()) as Company
    },
    onSuccess: (company) => {
      qc.setQueryData<Company[]>(companyKeys.all, (old) => {
        if (!old) return old
        const exists = old.some((c) => c.id === company.id)
        return exists ? old.map((c) => (c.id === company.id ? company : c)) : [company, ...old]
      })
      qc.setQueryData(companyKeys.one(company.id), company)
      qc.invalidateQueries({ queryKey: ["history"] })
    },
  })
}

/** Быстрое обновление полей с оптимистичным обновлением кеша */
export function useUpdateCompanies() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ ids, values }: { ids: string[]; values: Partial<Company> }) => {
      const payload = cleanInput(values)
      const updated = unwrap(await createClient().from("companies").update(payload).in("id", ids).select("id"))
      if (ids.length > 0 && updated.length === 0) throw new Error("Компании не найдены или нет доступа к их изменению")
    },
    onMutate: async ({ ids, values }) => {
      await qc.cancelQueries({ queryKey: companyKeys.all })
      const prev = qc.getQueryData<Company[]>(companyKeys.all)
      qc.setQueryData<Company[]>(companyKeys.all, (old) =>
        old?.map((c) => (ids.includes(c.id) ? { ...c, ...values } : c))
      )
      for (const id of ids) {
        qc.setQueryData<Company | null>(companyKeys.one(id), (old) => (old ? { ...old, ...values } : old))
      }
      return { prev }
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(companyKeys.all, ctx.prev)
      toast.error("Не удалось сохранить изменения", { description: e.message })
    },
    onSettled: (_d, _e, { ids }) => {
      qc.invalidateQueries({ queryKey: companyKeys.all })
      ids.forEach((id) => qc.invalidateQueries({ queryKey: companyKeys.one(id) }))
      qc.invalidateQueries({ queryKey: ["history"] })
    },
  })
}

export function useChangeStatus() {
  const update = useUpdateCompanies()
  return {
    ...update,
    change: (ids: string[], status: CompanyStatus, position?: number) =>
      update.mutateAsync({ ids, values: position === undefined ? { status } : { status, position } }),
  }
}

export function useDeleteCompanies() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      unwrap(await createClient().from("companies").delete().in("id", ids).select("id"))
    },
    onSuccess: (_d, ids) => {
      qc.setQueryData<Company[]>(companyKeys.all, (old) => old?.filter((c) => !ids.includes(c.id)))
      qc.invalidateQueries({ queryKey: ["tasks"] })
      qc.invalidateQueries({ queryKey: ["payments"] })
      qc.invalidateQueries({ queryKey: ["history"] })
    },
  })
}

// ---------------------------------------------------------------- Платежи

export function usePayments(companyId?: string) {
  return useQuery({
    queryKey: companyKeys.payments(companyId),
    queryFn: () =>
      fetchAll<Payment>((from, to) => {
        let q = createClient().from("payments").select("*").order("paid_at", { ascending: false })
        if (companyId) q = q.eq("company_id", companyId)
        return q.range(from, to)
      }),
  })
}

export function useAddPayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (values: { company_id: string; amount: number; paid_at: string; method?: string | null; comment?: string | null }) =>
      unwrap(await createClient().from("payments").insert(cleanInput(values)).select().single()) as Payment,
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: ["payments"] })
      qc.invalidateQueries({ queryKey: companyKeys.all })
      qc.invalidateQueries({ queryKey: companyKeys.one(p.company_id) })
      qc.invalidateQueries({ queryKey: ["history"] })
    },
  })
}

export function useDeletePayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (p: Payment) => {
      unwrap(await createClient().from("payments").delete().eq("id", p.id).select("id"))
      return p
    },
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: ["payments"] })
      qc.invalidateQueries({ queryKey: companyKeys.all })
      qc.invalidateQueries({ queryKey: companyKeys.one(p.company_id) })
      qc.invalidateQueries({ queryKey: ["history"] })
    },
  })
}
