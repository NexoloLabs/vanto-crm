"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { addDays, format, isBefore, parseISO, startOfDay, startOfWeek, subWeeks } from "date-fns"
import { ru } from "date-fns/locale"
import {
  ArrowRight,
  Banknote,
  BarChart3,
  BookOpenText,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Hourglass,
  Lightbulb,
  ListChecks,
  MessageSquareText,
  MonitorPlay,
  Plus,
  Sparkles,
  TrendingUp,
  type LucideIcon,
} from "lucide-react"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorState, EmptyState } from "@/components/common/empty-state"
import { PriorityBadge, ScoreBadge, StatusBadge } from "@/components/common/badges"
import { useCurrentUser } from "@/components/providers/app-providers"
import { TaskFormDialog } from "@/components/tasks/task-form-dialog"
import { AWAITING_STATUSES, COMPANY_STATUSES, IN_WORK_STATUSES, labelOf, HISTORY_TYPES } from "@/lib/constants"
import { useCompanies, usePayments } from "@/lib/data/companies"
import { useHistory } from "@/lib/data/library"
import { useTasks, useToggleTask } from "@/lib/data/tasks"
import { formatLongDate, formatMoney, formatNumber, formatRelative, todayISO } from "@/lib/format"
import type { Company, Payment, Task } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Sparkline } from "./sparkline"

const WEEKS = 8

function greeting() {
  const h = new Date().getHours()
  if (h < 5) return "Доброй ночи"
  if (h < 12) return "Доброе утро"
  if (h < 18) return "Добрый день"
  return "Добрый вечер"
}

function weekBuckets() {
  const start = startOfWeek(subWeeks(new Date(), WEEKS - 1), { weekStartsOn: 1 })
  return Array.from({ length: WEEKS }, (_, i) => addDays(start, i * 7))
}

function bucketIndex(buckets: Date[], value: string | null | undefined) {
  if (!value) return -1
  const d = parseISO(value)
  if (isBefore(d, buckets[0]!)) return -1
  for (let i = buckets.length - 1; i >= 0; i--) if (!isBefore(d, buckets[i]!)) return i
  return -1
}

function series<T>(buckets: Date[], items: T[], date: (x: T) => string | null | undefined, value: (x: T) => number = () => 1) {
  const out = Array<number>(buckets.length).fill(0)
  for (const it of items) {
    const i = bucketIndex(buckets, date(it))
    if (i >= 0) out[i]! += value(it)
  }
  return out
}

function cumulative(base: number, weekly: number[]) {
  const total = weekly.reduce((a, b) => a + b, 0)
  let acc = base - total
  return weekly.map((v) => (acc += v))
}

function taskDue(t: Task) {
  return t.due_date ? `${t.due_date}T${t.due_time ?? "23:59"}` : null
}

export function Dashboard() {
  const user = useCurrentUser()
  const companies = useCompanies()
  const tasks = useTasks()
  const payments = usePayments()
  const history = useHistory({ limit: 8 })
  const [taskOpen, setTaskOpen] = useState(false)

  const firstName = (user.profile.full_name || user.email).split(/[\s@]/)[0]
  const loading = companies.isLoading || tasks.isLoading || payments.isLoading
  const error = companies.error || tasks.error || payments.error

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <div className="animate-fade-up flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-navy sm:text-2xl">
            {greeting()}, {firstName}! 👋
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{formatLongDate()} · вот что происходит в вашей CRM</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="h-10 rounded-xl bg-card" onClick={() => setTaskOpen(true)}>
            <ListChecks /> Задача
          </Button>
          <Button className="h-10 rounded-xl" render={<Link href="/companies?new=1" />} nativeButton={false}>
            <Plus /> Добавить компанию
          </Button>
        </div>
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : loading ? (
        <DashboardSkeleton />
      ) : (
        <DashboardBody
          companies={companies.data ?? []}
          tasks={tasks.data ?? []}
          payments={payments.data ?? []}
        />
      )}

      <section className="vanto-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-navy">Последние действия</h2>
          <Link href="/history" className="text-sm font-medium text-primary hover:underline">
            Вся история
          </Link>
        </div>
        {history.isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : !history.data?.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Пока нет действий</p>
        ) : (
          <ul className="divide-y">
            {history.data.map((h) => (
              <li key={h.id} className="flex items-start gap-3 py-2.5 text-sm">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary/60" />
                <div className="min-w-0 flex-1">
                  <div className="text-navy">
                    <span className="font-medium">{h.user_name ?? "Система"}</span> · {h.description}
                    {h.company_id && h.company_name && (
                      <>
                        {" "}
                        <Link href={`/companies/${h.company_id}`} className="text-primary hover:underline">
                          {h.company_name}
                        </Link>
                      </>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {labelOf(HISTORY_TYPES, h.action_type)} · {formatRelative(h.created_at)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <FeatureStrip />

      <TaskFormDialog open={taskOpen} onOpenChange={setTaskOpen} />
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-40 rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  )
}

function DashboardBody({ companies, tasks, payments }: { companies: Company[]; tasks: Task[]; payments: Payment[] }) {
  const buckets = useMemo(weekBuckets, [])

  const stats = useMemo(() => {
    const inWork = companies.filter((c) => IN_WORK_STATUSES.includes(c.status))
    const awaiting = companies.filter((c) => AWAITING_STATUSES.includes(c.status))
    const demos = companies.filter((c) => c.demo_status === "done")
    const paid = companies.filter((c) => c.paid_status !== "no")
    const revenue = payments.reduce((s, p) => s + Number(p.amount), 0)
    const weeklyCreated = series(buckets, companies, (c) => c.created_at)
    const weeklyRevenue = series(buckets, payments, (p) => p.paid_at, (p) => Number(p.amount))
    const firstPayment = new Map<string, string>()
    for (const p of payments) {
      const prev = firstPayment.get(p.company_id)
      if (!prev || p.paid_at < prev) firstPayment.set(p.company_id, p.paid_at)
    }
    return [
      {
        label: "Всего компаний",
        value: formatNumber(companies.length),
        icon: Building2,
        color: "#4f5bf0",
        href: "/companies",
        spark: cumulative(companies.length, weeklyCreated),
      },
      {
        label: "В работе",
        value: formatNumber(inWork.length),
        icon: TrendingUp,
        color: "#7c4dff",
        href: "/companies?filter=in_work",
        spark: series(buckets, inWork, (c) => c.status_changed_at),
      },
      {
        label: "Ожидают ответа",
        value: formatNumber(awaiting.length),
        icon: Hourglass,
        color: "#c026d3",
        href: "/companies?filter=awaiting",
        spark: series(buckets, awaiting, (c) => c.first_message_date ?? c.status_changed_at),
      },
      {
        label: "Проведено демо",
        value: formatNumber(demos.length),
        icon: MonitorPlay,
        color: "#f59e0b",
        href: "/companies?filter=demo_done",
        spark: series(buckets, demos, (c) => c.updated_at),
      },
      {
        label: "Оплаченные заказы",
        value: formatNumber(paid.length),
        icon: CheckCircle2,
        color: "#10b981",
        href: "/companies?filter=paid",
        spark: series(buckets, [...firstPayment.values()], (d) => d),
      },
      {
        label: "Выручка",
        value: formatMoney(revenue, "0 ₽"),
        icon: Banknote,
        color: "#0ea5e9",
        href: "/analytics",
        spark: weeklyRevenue,
      },
    ] satisfies { label: string; value: string; icon: LucideIcon; color: string; href: string; spark: number[] }[]
  }, [companies, payments, buckets])

  const funnel = useMemo(
    () =>
      COMPANY_STATUSES.map((s) => ({
        ...s,
        count: companies.filter((c) => c.status === s.value).length,
      })),
    [companies]
  )

  const trend = useMemo(() => {
    const created = series(buckets, companies, (c) => c.created_at)
    const revenue = series(buckets, payments, (p) => p.paid_at, (p) => Number(p.amount))
    return buckets.map((d, i) => ({
      week: format(d, "d MMM", { locale: ru }),
      companies: created[i],
      revenue: revenue[i],
    }))
  }, [buckets, companies, payments])

  const recent = useMemo(
    () => [...companies].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 6),
    [companies]
  )

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        {stats.map((s, i) => (
          <Link
            key={s.label}
            href={s.href}
            className="vanto-card animate-fade-up group flex flex-col p-4 transition hover:-translate-y-0.5 hover:shadow-(--shadow-float)"
            style={{ animationDelay: `${i * 40}ms` }}
          >
            <div className="flex items-center justify-between">
              <span
                className="grid size-9 place-items-center rounded-xl"
                style={{ background: `${s.color}14`, color: s.color }}
              >
                <s.icon className="size-[18px]" />
              </span>
              <ArrowRight className="size-4 text-muted-foreground opacity-0 transition group-hover:opacity-100" />
            </div>
            <div className="mt-3 text-xs font-medium text-muted-foreground">{s.label}</div>
            <div className="mt-0.5 truncate text-xl font-bold tracking-tight text-navy tabular-nums">{s.value}</div>
            <div className="mt-2 h-9">
              <Sparkline data={s.spark} color={s.color} />
            </div>
          </Link>
        ))}
      </div>

      <section className="vanto-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-navy">Воронка продаж</h2>
          <Link href="/companies?view=kanban" className="text-sm font-medium text-primary hover:underline">
            Открыть канбан
          </Link>
        </div>
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <div className="flex min-w-[880px]">
            {funnel.map((s, i) => (
              <Link
                key={s.value}
                href={`/companies?status=${s.value}`}
                className={cn(
                  "flex h-[76px] flex-1 flex-col justify-center pr-5 text-white transition hover:brightness-110",
                  i === 0 ? "chevron-first rounded-l-xl pl-4" : "chevron -ml-2 pl-7"
                )}
                style={{ backgroundImage: `linear-gradient(135deg, ${s.from}, ${s.to})` }}
              >
                <span className="text-xl font-bold tabular-nums">{s.count}</span>
                <span className="truncate text-[11px] font-medium opacity-90">{s.short}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <TodayTasks tasks={tasks} />
        <Insights companies={companies} tasks={tasks} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="vanto-card overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between p-5 pb-3">
            <h2 className="font-semibold text-navy">Последние компании</h2>
            <Link href="/companies" className="text-sm font-medium text-primary hover:underline">
              Все компании
            </Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="Компаний пока нет"
              description="Добавьте первую компанию или импортируйте список из Excel/CSV"
              action={
                <Button render={<Link href="/companies?new=1" />} nativeButton={false}>
                  <Plus /> Добавить компанию
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-sm">
                <thead>
                  <tr className="border-y bg-muted/40 text-left text-xs text-muted-foreground">
                    <th className="px-5 py-2.5 font-medium">Компания</th>
                    <th className="px-3 py-2.5 font-medium">Ниша</th>
                    <th className="px-3 py-2.5 font-medium">Статус</th>
                    <th className="px-3 py-2.5 font-medium">AI</th>
                    <th className="px-5 py-2.5 text-right font-medium">Цена</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((c) => (
                    <tr key={c.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-5 py-3">
                        <Link href={`/companies/${c.id}`} className="font-medium text-navy hover:text-primary">
                          {c.name}
                        </Link>
                        <div className="text-xs text-muted-foreground">{c.city ?? "—"}</div>
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">{c.niche ?? "—"}</td>
                      <td className="px-3 py-3">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-3 py-3">
                        <ScoreBadge score={c.ai_score} />
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums">{formatMoney(c.proposed_price, "—")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="vanto-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-navy">Динамика продаж</h2>
            <span className="text-xs text-muted-foreground">{WEEKS} недель</span>
          </div>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 8, right: 4, bottom: 0, left: -12 }}>
                <defs>
                  <linearGradient id="dash-rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4f5bf0" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#4f5bf0" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="week" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}к` : String(v))}
                />
                <Tooltip
                  formatter={(v) => [formatMoney(Number(v), "0 ₽"), "Выручка"]}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid var(--border)",
                    fontSize: 12,
                    background: "var(--card)",
                    color: "var(--card-foreground)",
                  }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#4f5bf0" strokeWidth={2.5} fill="url(#dash-rev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Учитываются только зафиксированные оплаты</p>
        </section>
      </div>
    </>
  )
}

function TodayTasks({ tasks }: { tasks: Task[] }) {
  const toggle = useToggleTask()
  const today = todayISO()
  const now = new Date().toISOString().slice(0, 16)
  const list = useMemo(() => {
    const open = tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date <= today)
    return open
      .sort((a, b) => (taskDue(a) ?? "").localeCompare(taskDue(b) ?? ""))
      .slice(0, 8)
  }, [tasks, today])
  const overdue = list.filter((t) => t.due_date! < today).length

  return (
    <section className="vanto-card p-5 lg:col-span-2">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold text-navy">Задачи на сегодня</h2>
          {overdue > 0 && (
            <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
              просрочено: {overdue}
            </span>
          )}
        </div>
        <Link href="/tasks" className="text-sm font-medium text-primary hover:underline">
          Все задачи
        </Link>
      </div>
      {list.length === 0 ? (
        <EmptyState icon={CalendarClock} title="На сегодня задач нет" description="Отличный момент, чтобы написать новым клиентам" className="py-8" />
      ) : (
        <ul className="divide-y">
          {list.map((t) => {
            const isOverdue = t.due_date! < today || (t.due_date === today && t.due_time != null && taskDue(t)! < now)
            return (
              <li key={t.id} className="flex items-center gap-3 py-2.5">
                <Checkbox
                  checked={false}
                  onCheckedChange={(v) => toggle.mutate({ id: t.id, done: Boolean(v) })}
                  aria-label="Выполнено"
                />
                <div className="min-w-0 flex-1">
                  <Link href={`/tasks?task=${t.id}`} className="block truncate text-sm font-medium text-navy hover:text-primary">
                    {t.title}
                  </Link>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {t.company && (
                      <Link href={`/companies/${t.company.id}`} className="truncate hover:text-primary">
                        {t.company.name}
                      </Link>
                    )}
                  </div>
                </div>
                <PriorityBadge priority={t.priority} />
                <span
                  className={cn(
                    "flex shrink-0 items-center gap-1 text-xs tabular-nums",
                    isOverdue ? "font-medium text-rose-600 dark:text-rose-400" : "text-muted-foreground"
                  )}
                >
                  <Clock className="size-3.5" />
                  {t.due_date! < today
                    ? format(parseISO(t.due_date!), "d MMM", { locale: ru })
                    : t.due_time
                      ? t.due_time.slice(0, 5)
                      : "сегодня"}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/** Подсказки на основе реальных данных CRM (без обращения к AI) */
function Insights({ companies, tasks }: { companies: Company[]; tasks: Task[] }) {
  const items = useMemo(() => {
    const out: { text: string; href: string }[] = []
    const today = todayISO()
    const hot = companies.filter((c) => (c.ai_score ?? 0) >= 70 && ["new", "analyzed", "demo_ready"].includes(c.status))
    if (hot.length) out.push({ text: `${hot.length} перспективных компаний (AI ≥ 70) ещё не получили сообщение`, href: "/companies?score=high" })
    const followUp = companies.filter((c) => c.status === "first_message" && c.follow_up_date && c.follow_up_date <= today)
    if (followUp.length) out.push({ text: `Пора написать повторно: ${followUp.length} компаний`, href: "/companies?status=first_message" })
    const noAnalysis = companies.filter((c) => c.status === "new" && c.ai_score == null)
    if (noAnalysis.length) out.push({ text: `${noAnalysis.length} новых компаний без AI-анализа и оценки`, href: "/companies?status=new&score=none" })
    const stale = companies.filter(
      (c) => c.status === "discussion" && isBefore(parseISO(c.status_changed_at), addDays(startOfDay(new Date()), -7))
    )
    if (stale.length) out.push({ text: `${stale.length} обсуждений без движения больше недели`, href: "/companies?status=discussion" })
    const overdue = tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date < today)
    if (overdue.length) out.push({ text: `Просроченных задач: ${overdue.length}`, href: "/tasks?view=overdue" })
    const unpaid = companies.filter((c) => c.status === "paid" && c.paid_status === "no")
    if (unpaid.length) out.push({ text: `${unpaid.length} компаний в статусе «Оплачено» без записанного платежа`, href: "/companies?status=paid" })
    return out.slice(0, 5)
  }, [companies, tasks])

  return (
    <section className="vanto-gradient relative overflow-hidden rounded-2xl p-5 text-white shadow-(--shadow-float)">
      <div className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-white/10 blur-2xl" />
      <div className="relative flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-lg bg-white/15">
          <Sparkles className="size-4" />
        </span>
        <h2 className="font-semibold">Подсказки на сегодня</h2>
      </div>
      {items.length === 0 ? (
        <p className="relative mt-4 text-sm text-white/85">
          Всё под контролем. Добавьте компании и запустите AI-анализ — здесь появятся рекомендации, на что обратить внимание.
        </p>
      ) : (
        <ul className="relative mt-4 space-y-2">
          {items.map((it) => (
            <li key={it.text}>
              <Link
                href={it.href}
                className="flex items-start gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm transition hover:bg-white/20"
              >
                <Lightbulb className="mt-0.5 size-4 shrink-0" />
                <span>{it.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Button
        variant="secondary"
        className="relative mt-4 w-full rounded-xl bg-white text-primary hover:bg-white/90"
        render={<Link href="/ai-analysis" />}
        nativeButton={false}
      >
        <Sparkles /> Открыть AI-анализ
      </Button>
    </section>
  )
}

const FEATURES: { icon: LucideIcon; title: string; text: string; href: string }[] = [
  { icon: Sparkles, title: "AI-анализ бизнеса", text: "Проблемы, решения и аргументы", href: "/ai-analysis" },
  { icon: BookOpenText, title: "Библиотека промптов", text: "Готовые сценарии для AI", href: "/prompts" },
  { icon: MessageSquareText, title: "Шаблоны сообщений", text: "Персонализация в один клик", href: "/templates" },
  { icon: BarChart3, title: "Аналитика", text: "Конверсия и выручка", href: "/analytics" },
]

function FeatureStrip() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {FEATURES.map((f) => (
        <Link key={f.href} href={f.href} className="vanto-card group flex items-center gap-3 p-4 transition hover:shadow-(--shadow-float)">
          <span className="vanto-gradient-soft grid size-11 shrink-0 place-items-center rounded-xl text-primary">
            <f.icon className="size-5" />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-navy">{f.title}</div>
            <div className="truncate text-xs text-muted-foreground">{f.text}</div>
          </div>
          <ArrowRight className="ml-auto size-4 text-muted-foreground transition group-hover:translate-x-0.5" />
        </Link>
      ))}
    </div>
  )
}
