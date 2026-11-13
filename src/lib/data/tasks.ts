"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import type { Task } from "@/lib/types"
import { fetchAll, unwrap } from "./fetch-all"

export const taskKeys = { all: ["tasks"] as const }

export function useTasks() {
  return useQuery({
    queryKey: taskKeys.all,
    queryFn: () =>
      fetchAll<Task>((from, to) =>
        createClient()
          .from("tasks")
          .select("*, company:companies(id, name)")
          .order("due_date", { ascending: true, nullsFirst: false })
          .order("due_time", { ascending: true, nullsFirst: false })
          .range(from, to)
      ),
  })
}

export type TaskInput = Partial<Omit<Task, "id" | "created_at" | "updated_at" | "company">>

function clean(values: TaskInput) {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined) continue
    out[k] = typeof v === "string" && v.trim() === "" ? null : v
  }
  delete out.completed_at
  delete out.completed_by
  return out
}

export function useSaveTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, values }: { id?: string; values: TaskInput }) => {
      const sb = createClient()
      const q = id
        ? sb.from("tasks").update(clean(values)).eq("id", id)
        : sb.from("tasks").insert(clean(values))
      return unwrap(await q.select("*, company:companies(id, name)").single()) as Task
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: taskKeys.all })
      qc.invalidateQueries({ queryKey: ["history"] })
    },
  })
}

export function useToggleTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, done }: { id: string; done: boolean }) => {
      unwrap(await createClient().from("tasks").update({ status: done ? "done" : "todo" }).eq("id", id).select("id"))
    },
    onMutate: async ({ id, done }) => {
      await qc.cancelQueries({ queryKey: taskKeys.all })
      const prev = qc.getQueryData<Task[]>(taskKeys.all)
      qc.setQueryData<Task[]>(taskKeys.all, (old) =>
        old?.map((t) =>
          t.id === id ? { ...t, status: done ? "done" : "todo", completed_at: done ? new Date().toISOString() : null } : t
        )
      )
      return { prev }
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(taskKeys.all, ctx.prev)
      toast.error("Не удалось обновить задачу", { description: e.message })
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: taskKeys.all })
      qc.invalidateQueries({ queryKey: ["history"] })
    },
  })
}

export function useDeleteTasks() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      unwrap(await createClient().from("tasks").delete().in("id", ids).select("id"))
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: taskKeys.all })
      qc.invalidateQueries({ queryKey: ["history"] })
    },
  })
}
