"use client"

import { useEffect, useMemo } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field } from "@/components/common/field"
import { SimpleSelect } from "@/components/common/simple-select"
import { TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, type TaskPriority, type TaskStatus } from "@/lib/constants"
import { useCompanies } from "@/lib/data/companies"
import { useProfiles } from "@/lib/data/library"
import { useSaveTask } from "@/lib/data/tasks"
import type { Task } from "@/lib/types"

const schema = z.object({
  title: z.string().trim().min(1, "Укажите название задачи").max(500),
  description: z.string().max(5000),
  company_id: z.string(),
  due_date: z.string(),
  due_time: z.string(),
  priority: z.string(),
  status: z.string(),
  category: z.string(),
  assigned_to: z.string(),
})
type Values = z.infer<typeof schema>

export type TaskDefaults = Partial<Pick<Task, "title" | "description" | "company_id" | "due_date" | "due_time" | "priority" | "category">>

function toForm(t?: Partial<Task> | null): Values {
  return {
    title: t?.title ?? "",
    description: t?.description ?? "",
    company_id: t?.company_id ?? "",
    due_date: t?.due_date ?? "",
    due_time: t?.due_time ? t.due_time.slice(0, 5) : "",
    priority: t?.priority ?? "medium",
    status: t?.status ?? "todo",
    category: t?.category ?? "other",
    assigned_to: t?.assigned_to ?? "",
  }
}

export function TaskFormDialog({
  open,
  onOpenChange,
  task,
  defaults,
  lockCompany,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  task?: Task | null
  defaults?: TaskDefaults
  lockCompany?: boolean
}) {
  const save = useSaveTask()
  const { data: companies = [] } = useCompanies()
  const { data: profiles = [] } = useProfiles()
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toForm(task ?? defaults) })
  const { register, control, handleSubmit, reset, formState } = form

  useEffect(() => {
    if (open) reset(toForm(task ?? defaults))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task?.id])

  const companyOptions = useMemo(
    () =>
      [...companies]
        .sort((a, b) => a.name.localeCompare(b.name, "ru"))
        .map((c) => ({ value: c.id, label: c.name })),
    [companies]
  )
  const userOptions = profiles.map((p) => ({ value: p.id, label: p.full_name || p.email }))

  const onSubmit = handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        id: task?.id,
        values: {
          title: v.title,
          description: v.description,
          company_id: v.company_id || null,
          due_date: v.due_date || null,
          due_time: v.due_time || null,
          priority: v.priority as TaskPriority,
          status: v.status as TaskStatus,
          category: v.category,
          assigned_to: v.assigned_to || null,
        },
      })
      toast.success(task ? "Задача сохранена" : "Задача создана")
      onOpenChange(false)
    } catch (e) {
      toast.error("Не удалось сохранить задачу", { description: e instanceof Error ? e.message : undefined })
    }
  })

  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent className="flex max-h-[92vh] flex-col sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-navy">{task ? "Редактирование задачи" : "Новая задача"}</DialogTitle>
          <DialogDescription>Задачи на сегодня и просроченные попадают в уведомления.</DialogDescription>
        </DialogHeader>
        <form id="task-form" onSubmit={onSubmit} className="-mx-1 grid flex-1 gap-4 overflow-y-auto px-1 sm:grid-cols-2">
          <Field label="Название *" htmlFor="task-title" error={formState.errors.title?.message} className="sm:col-span-2">
            <Input id="task-title" autoFocus {...register("title")} placeholder="Например: отправить демо" />
          </Field>
          <Field label="Описание" htmlFor="task-desc" className="sm:col-span-2">
            <Textarea id="task-desc" rows={3} {...register("description")} />
          </Field>
          <Field label="Компания" className="sm:col-span-2">
            <Controller
              control={control}
              name="company_id"
              render={({ field }) => (
                <SimpleSelect
                  value={field.value}
                  onChange={field.onChange}
                  options={companyOptions}
                  allowEmpty
                  emptyLabel="Без компании"
                  disabled={lockCompany}
                />
              )}
            />
          </Field>
          <Field label="Дата" htmlFor="task-date">
            <Input id="task-date" type="date" {...register("due_date")} />
          </Field>
          <Field label="Время" htmlFor="task-time">
            <Input id="task-time" type="time" {...register("due_time")} />
          </Field>
          <Field label="Категория">
            <Controller
              control={control}
              name="category"
              render={({ field }) => <SimpleSelect value={field.value} onChange={field.onChange} options={TASK_CATEGORIES} />}
            />
          </Field>
          <Field label="Приоритет">
            <Controller
              control={control}
              name="priority"
              render={({ field }) => <SimpleSelect value={field.value} onChange={field.onChange} options={TASK_PRIORITIES} />}
            />
          </Field>
          <Field label="Статус">
            <Controller
              control={control}
              name="status"
              render={({ field }) => <SimpleSelect value={field.value} onChange={field.onChange} options={TASK_STATUSES} />}
            />
          </Field>
          <Field label="Исполнитель">
            <Controller
              control={control}
              name="assigned_to"
              render={({ field }) => (
                <SimpleSelect value={field.value} onChange={field.onChange} options={userOptions} allowEmpty emptyLabel="Не назначен" />
              )}
            />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Отмена
          </Button>
          <Button type="submit" form="task-form" disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" />}
            {task ? "Сохранить" : "Создать задачу"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
