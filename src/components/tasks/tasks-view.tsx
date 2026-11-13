"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { addDays, endOfWeek, format, parseISO } from "date-fns"
import { ru } from "date-fns/locale"
import { toast } from "sonner"
import { CalendarClock, Clock, ListChecks, Pencil, Plus, Search, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/common/page-header"
import { EmptyState, ErrorState } from "@/components/common/empty-state"
import { PriorityBadge } from "@/components/common/badges"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { SimpleSelect } from "@/components/common/simple-select"
import { UserAvatar } from "@/components/common/user-avatar"
import { TASK_CATEGORIES, TASK_PRIORITIES, labelOf } from "@/lib/constants"
import { useProfiles } from "@/lib/data/library"
import { useDeleteTasks, useTasks, useToggleTask } from "@/lib/data/tasks"
import { formatDateTime, toISODate, todayISO } from "@/lib/format"
import type { Task } from "@/lib/types"
import { cn } from "@/lib/utils"
import { TaskFormDialog } from "./task-form-dialog"

const VIEWS = [
  { value: "today", label: "Сегодня" },
  { value: "tomorrow", label: "Завтра" },
  { value: "week", label: "Неделя" },
  { value: "overdue", label: "Просроченные" },
  { value: "all", label: "Все активные" },
  { value: "done", label: "Выполненные" },
] as const
type View = (typeof VIEWS)[number]["value"]

function isOverdue(t: Task, today: string, nowTime: string) {
  if (t.status === "done" || !t.due_date) return false
  if (t.due_date < today) return true
  return t.due_date === today && Boolean(t.due_time) && t.due_time!.slice(0, 5) < nowTime
}

export function TasksView() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const view = (VIEWS.find((v) => v.value === params.get("view"))?.value ?? "today") as View
  const { data: tasks = [], isLoading, error } = useTasks()
  const { data: profiles = [] } = useProfiles()
  const toggle = useToggleTask()
  const remove = useDeleteTasks()
  const [q, setQ] = useState("")
  const [category, setCategory] = useState("")
  const [priority, setPriority] = useState("")
  const [form, setForm] = useState<{ open: boolean; task: Task | null }>({ open: false, task: null })
  const [del, setDel] = useState<Task | null>(null)

  const today = todayISO()
  const tomorrow = toISODate(addDays(new Date(), 1))
  const weekEnd = toISODate(endOfWeek(new Date(), { weekStartsOn: 1 }))
  const nowTime = format(new Date(), "HH:mm")

  // ?task=<id> — открыть задачу из поиска/уведомлений
  const taskParam = params.get("task")
  useEffect(() => {
    if (!taskParam || !tasks.length) return
    const t = tasks.find((x) => x.id === taskParam)
    if (t) setForm({ open: true, task: t })
    const sp = new URLSearchParams(params.toString())
    sp.delete("task")
    router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false })
  }, [taskParam, tasks, params, pathname, router])

  const counts = useMemo(() => {
    const open = tasks.filter((t) => t.status !== "done")
    return {
      today: open.filter((t) => t.due_date === today).length,
      tomorrow: open.filter((t) => t.due_date === tomorrow).length,
      week: open.filter((t) => t.due_date && t.due_date >= today && t.due_date <= weekEnd).length,
      overdue: open.filter((t) => isOverdue(t, today, nowTime)).length,
      all: open.length,
      done: tasks.length - open.length,
    } satisfies Record<View, number>
  }, [tasks, today, tomorrow, weekEnd, nowTime])

  const list = useMemo(() => {
    let out = tasks.filter((t) => {
      switch (view) {
        case "today":
          return t.status !== "done" && t.due_date === today
        case "tomorrow":
          return t.status !== "done" && t.due_date === tomorrow
        case "week":
          return t.status !== "done" && Boolean(t.due_date) && t.due_date! >= today && t.due_date! <= weekEnd
        case "overdue":
          return isOverdue(t, today, nowTime)
        case "all":
          return t.status !== "done"
        case "done":
          return t.status === "done"
      }
    })
    const s = q.trim().toLowerCase()
    if (s) out = out.filter((t) => [t.title, t.description, t.company?.name].some((v) => v?.toLowerCase().includes(s)))
    if (category) out = out.filter((t) => t.category === category)
    if (priority) out = out.filter((t) => t.priority === priority)
    if (view === "done") return out.sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""))
    return out
  }, [tasks, view, q, category, priority, today, tomorrow, weekEnd, nowTime])

  const setView = (v: View) => {
    const sp = new URLSearchParams(params.toString())
    sp.set("view", v)
    router.replace(`${pathname}?${sp}`, { scroll: false })
  }

  const profileName = (id: string | null) => {
    const p = profiles.find((x) => x.id === id)
    return p ? p.full_name || p.email : null
  }

  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader
        title="Задачи и напоминания"
        description="Задачи на сегодня и просроченные также приходят в уведомления"
        actions={
          <Button className="h-10 rounded-xl" onClick={() => setForm({ open: true, task: null })}>
            <Plus /> Новая задача
          </Button>
        }
      />

      <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-card p-1 ring-1 ring-border">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            onClick={() => setView(v.value)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition",
              view === v.value ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted"
            )}
          >
            {v.label}
            <span
              className={cn(
                "rounded-full px-1.5 text-xs tabular-nums",
                view === v.value
                  ? "bg-white/20"
                  : v.value === "overdue" && counts.overdue > 0
                    ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                    : "bg-muted"
              )}
            >
              {counts[v.value]}
            </span>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск по задачам и компаниям" className="h-10 bg-card pl-9" />
        </div>
        <SimpleSelect className="h-10 sm:w-56" value={category} onChange={setCategory} options={TASK_CATEGORIES} allowEmpty emptyLabel="Все категории" />
        <SimpleSelect className="h-10 sm:w-44" value={priority} onChange={setPriority} options={TASK_PRIORITIES} allowEmpty emptyLabel="Любой приоритет" />
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="vanto-card">
          <EmptyState
            icon={view === "done" ? ListChecks : CalendarClock}
            title={view === "overdue" ? "Просроченных задач нет" : view === "done" ? "Выполненных задач пока нет" : "Задач нет"}
            description="Создайте задачу или запланируйте следующий шаг в карточке компании"
            action={
              <Button onClick={() => setForm({ open: true, task: null })}>
                <Plus /> Новая задача
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="vanto-card divide-y overflow-hidden">
          {list.map((t) => {
            const overdue = isOverdue(t, today, nowTime)
            const done = t.status === "done"
            const assignee = profileName(t.assigned_to)
            return (
              <li key={t.id} className={cn("group flex items-start gap-3 px-4 py-3 transition hover:bg-muted/30", overdue && "bg-rose-50/50 dark:bg-rose-500/10")}>
                <Checkbox
                  className="mt-1"
                  checked={done}
                  onCheckedChange={(v) => {
                    toggle.mutate({ id: t.id, done: Boolean(v) })
                    if (v) toast.success("Задача выполнена", { description: t.title })
                  }}
                  aria-label="Выполнено"
                />
                <button className="min-w-0 flex-1 text-left" onClick={() => setForm({ open: true, task: t })}>
                  <div className={cn("font-medium text-navy", done && "text-muted-foreground line-through")}>{t.title}</div>
                  {t.description && <div className="line-clamp-1 text-sm text-muted-foreground">{t.description}</div>}
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className={cn("inline-flex items-center gap-1", overdue && "font-semibold text-rose-600 dark:text-rose-400")}>
                      <Clock className="size-3.5" />
                      {t.due_date ? format(parseISO(t.due_date), "d MMMM, EEEEEE", { locale: ru }) : "Без даты"}
                      {t.due_time && ` · ${t.due_time.slice(0, 5)}`}
                      {overdue && " · просрочено"}
                    </span>
                    <span>{labelOf(TASK_CATEGORIES, t.category)}</span>
                    {t.company && (
                      <Link
                        href={`/companies/${t.company.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-medium text-primary hover:underline"
                      >
                        {t.company.name}
                      </Link>
                    )}
                    {done && t.completed_at && <span>выполнено {formatDateTime(t.completed_at)}</span>}
                    <span>создано {formatDateTime(t.created_at)}</span>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-2">
                  {assignee && <UserAvatar name={assignee} className="size-6" />}
                  <PriorityBadge priority={t.priority} />
                  <Button variant="ghost" size="icon-sm" onClick={() => setForm({ open: true, task: t })} aria-label="Редактировать">
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon-sm" onClick={() => setDel(t)} aria-label="Удалить">
                    <Trash2 />
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <TaskFormDialog
        open={form.open}
        onOpenChange={(open) => setForm((s) => ({ ...s, open }))}
        task={form.task}
        defaults={{ due_date: view === "tomorrow" ? tomorrow : today }}
      />
      <ConfirmDialog
        open={Boolean(del)}
        onOpenChange={(o) => !o && setDel(null)}
        title="Удалить задачу?"
        description={del?.title}
        onConfirm={async () => {
          if (!del) return
          try {
            await remove.mutateAsync([del.id])
            toast.success("Задача удалена")
          } catch (e) {
            toast.error("Не удалось удалить", { description: (e as Error).message })
          }
        }}
      />
    </div>
  )
}
