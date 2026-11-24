"use client"

import { useMemo, useState } from "react"
import {
  addDays,
  differenceInCalendarDays,
  format,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from "date-fns"
import { ru } from "date-fns/locale"
import {
  Banknote,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Gauge,
  MessageCircleReply,
  MonitorPlay,
  Percent,
  Receipt,
  Send,
  Sparkles,
  type LucideIcon,
} from "lucide-react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/common/page-header"
import { ErrorState } from "@/components/common/empty-state"
import { COMPANY_STATUSES, SCORE_CATEGORIES, TASK_CATEGORIES, labelOf } from "@/lib/constants"
import { useCompanies, usePayments } from "@/lib/data/companies"
import { useRecentAnalyses } from "@/lib/data/library"
import { useTasks } from "@/lib/data/tasks"
import { formatMoney, formatNumber, toISODate } from "@/lib/format"
import type { Company, Payment, Task } from "@/lib/types"
import { cn } from "@/lib/utils"

const PERIODS = [
  { value: "7d", label: "7 дней" },
  { value: "30d", label: "30 дней" },
  { value: "90d", label: "90 дней" },
  { value: "12m", label: "12 месяцев" },
  { value: "all", label: "Всё время" },
  { value: "custom", label: "Период" },
] as const
type Period = (typeof PERIODS)[number]["value"]

const AXIS = { fontSize: 11, fill: "var(--muted-foreground)" }
const TOOLTIP = {
  borderRadius: 12,
  border: "1px solid var(--border)",
  fontSize: 12,
  background: "var(--card)",
  color: "var(--card-foreground)",
}
const PALETTE = ["#4f5bf0", "#7c4dff", "#c026d3", "#f59e0b", "#10b981", "#0ea5e9", "#ef4444", "#64748b", "#14b8a6", "#a855f7"]

const shortMoney = (v: number) => (v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}м` : v >= 1000 ? `${Math.round(v / 1000)}к` : String(v))
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0)

function inRange(value: string | null | undefined, from: string, to: string) {
  if (!value) return false
  const d = value.slice(0, 10)
  return d >= from && d <= to
}

export function AnalyticsView() {
  const companies = useCompanies()
  const payments = usePayments()
  const tasks = useTasks()
  const analyses = useRecentAnalyses(1000)
  const [period, setPeriod] = useState<Period>("30d")
  const [custom, setCustom] = useState({ from: toISODate(subDays(new Date(), 30)), to: toISODate(new Date()) })

  const range = useMemo(() => {
    const today = new Date()
    const to = toISODate(today)
    switch (period) {
      case "7d":
        return { from: toISODate(subDays(today, 6)), to }
      case "30d":
        return { from: toISODate(subDays(today, 29)), to }
      case "90d":
        return { from: toISODate(subDays(today, 89)), to }
      case "12m":
        return { from: toISODate(startOfMonth(subMonths(today, 11))), to }
      case "custom":
        return custom.from <= custom.to ? custom : { from: custom.to, to: custom.from }
      case "all": {
        const dates = [
          ...(companies.data ?? []).map((c) => c.created_at.slice(0, 10)),
          ...(payments.data ?? []).map((p) => p.paid_at.slice(0, 10)),
        ].sort()
        return { from: dates[0] ?? to, to }
      }
    }
  }, [period, custom, companies.data, payments.data])

  const error = companies.error || payments.error || tasks.error
  const loading = companies.isLoading || payments.isLoading || tasks.isLoading

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title="Аналитика"
        description="Только реальные данные CRM. Выручка считается по зафиксированным платежам."
      />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-card p-1 ring-1 ring-border">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              onClick={() => setPeriod(p.value)}
              className={cn(
                "shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition",
                period === p.value ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        {period === "custom" && (
          <div className="flex items-center gap-2 text-sm">
            <Input type="date" className="h-9 w-40 bg-card" value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} />
            —
            <Input type="date" className="h-9 w-40 bg-card" value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} />
          </div>
        )}
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : loading ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
            {Array.from({ length: 12 }, (_, i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      ) : (
        <AnalyticsBody
          range={range}
          companies={companies.data ?? []}
          payments={payments.data ?? []}
          tasks={tasks.data ?? []}
          aiRuns={(analyses.data ?? []).filter((a) => inRange(a.created_at, range.from, range.to)).length}
        />
      )}
    </div>
  )
}

function buckets(from: string, to: string) {
  const start = parseISO(from)
  const end = parseISO(to)
  const days = differenceInCalendarDays(end, start) + 1
  const unit: "day" | "week" | "month" = days <= 31 ? "day" : days <= 180 ? "week" : "month"
  const out: { key: string; label: string }[] = []
  let cur =
    unit === "day" ? startOfDay(start) : unit === "week" ? startOfWeek(start, { weekStartsOn: 1 }) : startOfMonth(start)
  while (cur <= end) {
    out.push({
      key: toISODate(cur),
      label: format(cur, unit === "month" ? "LLL yy" : "d MMM", { locale: ru }),
    })
    cur = unit === "day" ? addDays(cur, 1) : unit === "week" ? addDays(cur, 7) : startOfMonth(addDays(cur, 32))
  }
  const keyOf = (value: string) => {
    const d = parseISO(value.slice(0, 10))
    const k = unit === "day" ? d : unit === "week" ? startOfWeek(d, { weekStartsOn: 1 }) : startOfMonth(d)
    return toISODate(k)
  }
  return { list: out, keyOf }
}

function AnalyticsBody({
  range,
  companies,
  payments,
  tasks,
  aiRuns,
}: {
  range: { from: string; to: string }
  companies: Company[]
  payments: Payment[]
  tasks: Task[]
  aiRuns: number
}) {
  const { from, to } = range

  const data = useMemo(() => {
    const created = companies.filter((c) => inRange(c.created_at, from, to))
    const periodPayments = payments.filter((p) => inRange(p.paid_at, from, to))
    const revenue = periodPayments.reduce((s, p) => s + Number(p.amount), 0)
    const paidCompanies = new Set(periodPayments.map((p) => p.company_id))
    const firstMessages = companies.filter((c) => inRange(c.first_message_date, from, to))
    const responded = firstMessages.filter((c) => c.response?.trim())
    const demos = companies.filter((c) => c.demo_status === "done" || c.demo_status === "sent")
    const pipeline = companies
      .filter((c) => !["paid", "rejected", "deferred"].includes(c.status))
      .reduce((s, c) => s + Number(c.proposed_price ?? 0), 0)
    const allPaid = companies.filter((c) => c.paid_status !== "no").length
    const tasksDone = tasks.filter((t) => t.status === "done" && inRange(t.completed_at, from, to)).length
    const today = toISODate(new Date())
    const overdue = tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date < today).length
    const scored = companies.filter((c) => c.ai_score != null)
    const avgScore = scored.length ? Math.round(scored.reduce((s, c) => s + c.ai_score!, 0) / scored.length) : null

    const metrics: { label: string; value: string; hint?: string; icon: LucideIcon; color: string }[] = [
      { label: "Новые компании", value: formatNumber(created.length), hint: `всего ${formatNumber(companies.length)}`, icon: Building2, color: "#4f5bf0" },
      { label: "Первые сообщения", value: formatNumber(firstMessages.length), hint: "за период", icon: Send, color: "#7c4dff" },
      { label: "Доля ответов", value: `${pct(responded.length, firstMessages.length)}%`, hint: `${responded.length} из ${firstMessages.length}`, icon: MessageCircleReply, color: "#c026d3" },
      { label: "Демо отправлено/проведено", value: formatNumber(demos.length), hint: "всего", icon: MonitorPlay, color: "#f59e0b" },
      { label: "Оплативших клиентов", value: formatNumber(paidCompanies.size), hint: "за период", icon: CheckCircle2, color: "#10b981" },
      { label: "Конверсия в оплату", value: `${pct(allPaid, companies.length)}%`, hint: "от всех компаний", icon: Percent, color: "#14b8a6" },
      { label: "Выручка", value: formatMoney(revenue, "0 ₽"), hint: `${periodPayments.length} платежей`, icon: Banknote, color: "#0ea5e9" },
      { label: "Средний чек", value: formatMoney(paidCompanies.size ? revenue / paidCompanies.size : 0, "0 ₽"), hint: "на клиента", icon: Receipt, color: "#6366f1" },
      { label: "Потенциал воронки", value: formatMoney(pipeline, "0 ₽"), hint: "цены в активных сделках", icon: BarChart3, color: "#8b5cf6" },
      { label: "Средняя AI-оценка", value: avgScore == null ? "—" : String(avgScore), hint: `оценено ${scored.length}`, icon: Gauge, color: "#3b82f6" },
      { label: "Задач выполнено", value: formatNumber(tasksDone), hint: `просрочено сейчас: ${overdue}`, icon: Clock, color: overdue ? "#ef4444" : "#64748b" },
      { label: "AI-запусков", value: formatNumber(aiRuns), hint: "анализы, оценки, тексты", icon: Sparkles, color: "#a855f7" },
    ]

    const b = buckets(from, to)
    const timeline = new Map(b.list.map((x) => [x.key, { label: x.label, revenue: 0, companies: 0, messages: 0 }]))
    for (const p of periodPayments) {
      const row = timeline.get(b.keyOf(p.paid_at))
      if (row) row.revenue += Number(p.amount)
    }
    for (const c of created) {
      const row = timeline.get(b.keyOf(c.created_at))
      if (row) row.companies += 1
    }
    for (const c of firstMessages) {
      const row = timeline.get(b.keyOf(c.first_message_date!))
      if (row) row.messages += 1
    }

    const funnel = COMPANY_STATUSES.map((s) => ({
      name: s.short,
      value: companies.filter((c) => c.status === s.value).length,
      color: s.from,
    }))

    const nicheMap = new Map<string, { total: number; paid: number; revenue: number }>()
    for (const c of companies) {
      const k = c.niche?.trim() || "Без ниши"
      const row = nicheMap.get(k) ?? { total: 0, paid: 0, revenue: 0 }
      row.total += 1
      if (c.paid_status !== "no") row.paid += 1
      nicheMap.set(k, row)
    }
    const companyById = new Map(companies.map((c) => [c.id, c]))
    const productMap = new Map<string, number>()
    for (const p of periodPayments) {
      const c = companyById.get(p.company_id)
      const niche = c?.niche?.trim() || "Без ниши"
      const row = nicheMap.get(niche)
      if (row) row.revenue += Number(p.amount)
      const product = c?.proposed_product?.trim() || "Не указан"
      productMap.set(product, (productMap.get(product) ?? 0) + Number(p.amount))
    }
    const niches = [...nicheMap.entries()]
      .map(([name, v]) => ({ name, ...v, conversion: pct(v.paid, v.total) }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8)
    const products = [...productMap.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8)

    const scores = SCORE_CATEGORIES.map((s, i) => ({
      name: s.label.replace(" приоритет", ""),
      value: companies.filter((c) => c.ai_score != null && c.ai_score >= s.min && (i === 0 || c.ai_score < SCORE_CATEGORIES[i - 1]!.min)).length,
      color: s.color,
    }))
    const unscored = companies.length - scored.length

    const taskCats = TASK_CATEGORIES.map((c) => ({
      name: c.label,
      done: tasks.filter((t) => t.category === c.value && t.status === "done" && inRange(t.completed_at, from, to)).length,
      open: tasks.filter((t) => t.category === c.value && t.status !== "done").length,
    })).filter((r) => r.done || r.open)

    return { metrics, timeline: [...timeline.values()], funnel, niches, products, scores, unscored, taskCats }
  }, [companies, payments, tasks, from, to, aiRuns])

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        {data.metrics.map((m, i) => (
          <div key={m.label} className="vanto-card animate-fade-up p-4" style={{ animationDelay: `${i * 25}ms` }}>
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-lg" style={{ background: `${m.color}14`, color: m.color }}>
                <m.icon className="size-4" />
              </span>
              <span className="text-xs leading-tight font-medium text-muted-foreground">{m.label}</span>
            </div>
            <div className="mt-2 truncate text-xl font-bold tracking-tight text-navy tabular-nums">{m.value}</div>
            {m.hint && <div className="truncate text-xs text-muted-foreground">{m.hint}</div>}
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Выручка" subtitle="Зафиксированные платежи">
          <AreaChart data={data.timeline} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
            <defs>
              <linearGradient id="an-rev" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4f5bf0" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#4f5bf0" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} minTickGap={16} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={shortMoney} />
            <Tooltip contentStyle={TOOLTIP} formatter={(v) => [formatMoney(Number(v), "0 ₽"), "Выручка"]} />
            <Area type="monotone" dataKey="revenue" stroke="#4f5bf0" strokeWidth={2.5} fill="url(#an-rev)" />
          </AreaChart>
        </ChartCard>

        <ChartCard title="Активность" subtitle="Новые компании и первые сообщения">
          <BarChart data={data.timeline} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} minTickGap={16} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip contentStyle={TOOLTIP} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="companies" name="Новые компании" fill="#4f5bf0" radius={[4, 4, 0, 0]} />
            <Bar dataKey="messages" name="Первые сообщения" fill="#c4b5fd" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartCard>

        <ChartCard title="Воронка продаж" subtitle="Компании по статусам сейчас">
          <BarChart data={data.funnel} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
            <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
            <YAxis type="category" dataKey="name" tick={AXIS} tickLine={false} axisLine={false} width={110} />
            <Tooltip contentStyle={TOOLTIP} formatter={(v) => [v, "Компаний"]} />
            <Bar dataKey="value" radius={[0, 6, 6, 0]}>
              {data.funnel.map((f) => (
                <Cell key={f.name} fill={f.color} />
              ))}
            </Bar>
          </BarChart>
        </ChartCard>

        <ChartCard title="AI-оценка перспективности" subtitle={`Без оценки: ${data.unscored}`}>
          {data.scores.every((s) => s.value === 0) ? (
            <NoData text="Оценок ещё нет — запустите «Оценить лид» в карточках компаний" />
          ) : (
            <PieChart>
              <Pie data={data.scores} dataKey="value" nameKey="name" innerRadius={60} outerRadius={95} paddingAngle={2}>
                {data.scores.map((s) => (
                  <Cell key={s.name} fill={s.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={TOOLTIP} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          )}
        </ChartCard>

        <ChartCard title="Ниши" subtitle="Компании и конверсия в оплату">
          {data.niches.length === 0 ? (
            <NoData />
          ) : (
            <BarChart data={data.niches} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="name" tick={AXIS} tickLine={false} axisLine={false} interval={0} tickFormatter={(v: string) => (v.length > 12 ? `${v.slice(0, 11)}…` : v)} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={TOOLTIP}
                formatter={(v, name, item) =>
                  name === "Оплатили"
                    ? [`${v} (${(item.payload as { conversion: number }).conversion}%)`, name]
                    : [v, name]
                }
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="total" name="Всего" fill="#c7d2fe" radius={[4, 4, 0, 0]} />
              <Bar dataKey="paid" name="Оплатили" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          )}
        </ChartCard>

        <ChartCard title="Выручка по продуктам" subtitle="По полю «Предлагаемый продукт» за период">
          {data.products.length === 0 ? (
            <NoData text="За период платежей нет" />
          ) : (
            <BarChart data={data.products} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
              <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={shortMoney} />
              <YAxis
                type="category"
                dataKey="name"
                tick={AXIS}
                tickLine={false}
                axisLine={false}
                width={130}
                tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 17)}…` : v)}
              />
              <Tooltip contentStyle={TOOLTIP} formatter={(v) => [formatMoney(Number(v), "0 ₽"), "Выручка"]} />
              <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                {data.products.map((p, i) => (
                  <Cell key={p.name} fill={PALETTE[i % PALETTE.length]} />
                ))}
              </Bar>
            </BarChart>
          )}
        </ChartCard>

        <ChartCard title="Задачи по категориям" subtitle="Выполнено за период и открыто сейчас" className="lg:col-span-2">
          {data.taskCats.length === 0 ? (
            <NoData text="Задач пока нет" />
          ) : (
            <BarChart data={data.taskCats} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="name" tick={AXIS} tickLine={false} axisLine={false} interval={0} tickFormatter={(v: string) => labelOf(TASK_CATEGORIES, v).slice(0, 18)} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip contentStyle={TOOLTIP} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="done" name="Выполнено" stackId="t" fill="#10b981" />
              <Bar dataKey="open" name="Открыто" stackId="t" fill="#c7d2fe" radius={[4, 4, 0, 0]} />
            </BarChart>
          )}
        </ChartCard>
      </div>
    </div>
  )
}

function ChartCard({
  title,
  subtitle,
  children,
  className,
}: {
  title: string
  subtitle?: string
  children: React.ReactElement
  className?: string
}) {
  return (
    <section className={cn("vanto-card p-5", className)}>
      <div className="mb-3">
        <h2 className="font-semibold text-navy">{title}</h2>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="h-[280px]">
        {children.type === NoData ? children : <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>}
      </div>
    </section>
  )
}

function NoData({ text = "Нет данных за период" }: { text?: string }) {
  return <div className="grid h-full place-items-center text-center text-sm text-muted-foreground">{text}</div>
}
