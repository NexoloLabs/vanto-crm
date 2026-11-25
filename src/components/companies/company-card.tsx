"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  ArrowLeft,
  Banknote,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Gauge,
  ListPlus,
  Loader2,
  MessageSquareText,
  MonitorPlay,
  Pencil,
  Phone,
  Send,
  Sparkles,
  StickyNote,
  Trash2,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState, ErrorState } from "@/components/common/empty-state"
import { PaidBadge, Pill, PriorityBadge, StatusBadge } from "@/components/common/badges"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { AINotConfigured, AnalysisReport, LeadScoreCard } from "@/components/ai/analysis-report"
import { TaskFormDialog } from "@/components/tasks/task-form-dialog"
import { COMPANY_STATUSES, DEMO_STATUSES, HISTORY_TYPES, labelOf, TASK_CATEGORIES, type CompanyStatus } from "@/lib/constants"
import { useAIStatus, useRunAnalysis, useRunScore } from "@/lib/ai/client"
import { useCompany, useDeletePayment, usePayments } from "@/lib/data/companies"
import { useAddNote, useAnalyses, useHistory, useLibrary } from "@/lib/data/library"
import { useTasks, useToggleTask } from "@/lib/data/tasks"
import { contactHref, formatDate, formatDateTime, formatMoney, formatRelative, telegramHref, toHref, todayISO } from "@/lib/format"
import type { Analysis, Company, Payment, Task } from "@/lib/types"
import { ADDITIONAL_CONTACTS, companyContactHref, splitContacts } from "@/lib/company-contacts"
import { cn } from "@/lib/utils"
import { CompanyRowActions, copyContacts } from "./row-actions"
import { useCompanyActions } from "./use-company-actions"
import { SimpleSelect } from "@/components/common/simple-select"

function Card({
  title,
  icon: Icon,
  action,
  children,
  className,
  id,
}: {
  title: string
  icon: LucideIcon
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
  id?: string
}) {
  return (
    <section id={id} className={cn("vanto-card scroll-mt-24 p-5", className)}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold text-navy">
          <span className="grid size-7 place-items-center rounded-lg bg-accent text-primary">
            <Icon className="size-4" />
          </span>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[150px_1fr] gap-3 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-navy">{children ?? "—"}</dd>
    </div>
  )
}

function LinkValue({ value, href }: { value: string | null; href: string | null }) {
  if (!value) return <span className="text-muted-foreground">—</span>
  if (!href) return <>{value}</>
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
      <span className="truncate">{value}</span> <ExternalLink className="size-3 shrink-0" />
    </a>
  )
}

function Text({ value, empty = "Не заполнено" }: { value: string | null | undefined; empty?: string }) {
  if (!value) return <p className="text-sm text-muted-foreground">{empty}</p>
  return <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">{value}</p>
}

export function CompanyCard({ id, listHref }: { id: string; listHref: string }) {
  const { data: company, isLoading, error } = useCompany(id)
  const { handlers, dialogs } = useCompanyActions({ afterDeleteHref: listHref })

  if (error) return <ErrorState error={error} />
  if (isLoading)
    return (
      <div className="mx-auto max-w-[1400px] space-y-4">
        <Skeleton className="h-28 rounded-2xl" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-96 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    )
  if (!company)
    return (
      <div className="vanto-card mx-auto max-w-xl">
        <EmptyState
          icon={Building2}
          title="Компания не найдена"
          description="Возможно, она была удалена."
          action={
            <Button render={<Link href={listHref} />} nativeButton={false}>
              К списку компаний
            </Button>
          }
        />
      </div>
    )

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <CardHeader company={company} handlers={handlers} listHref={listHref} />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="min-w-0 space-y-5 lg:col-span-2">
          <MainInfo company={company} />
          <AIBlock company={company} />
          <Card title="Проблемы и наблюдения" icon={StickyNote} id="problems">
            <Text value={company.observations} empty="Наблюдения не заполнены. Запишите, что заметили в бизнесе клиента." />
          </Card>
          <Card title="Предлагаемые решения" icon={Sparkles}>
            <Row label="Продукт">{company.proposed_product}</Row>
            <Row label="Цена">{formatMoney(company.proposed_price, "—")}</Row>
          </Card>
          <Communication company={company} />
          <HistoryBlock company={company} />
        </div>
        <div className="min-w-0 space-y-5">
          <Contacts company={company} />
          <Demo company={company} />
          <TasksBlock company={company} />
          <SalesBlock company={company} onPayment={() => handlers.onPayment(company)} />
          <Card title="Комментарии" icon={MessageSquareText}>
            <Text value={company.comment} empty="Комментариев нет" />
          </Card>
        </div>
      </div>
      {dialogs}
    </div>
  )
}

function CardHeader({ company, handlers, listHref }: { company: Company; handlers: ReturnType<typeof useCompanyActions>["handlers"]; listHref: string }) {
  return (
    <div className="vanto-card animate-fade-up p-5">
      <Link href={listHref} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="size-4" /> Все компании
      </Link>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <div className="vanto-gradient grid size-14 shrink-0 place-items-center rounded-2xl text-xl font-bold text-white">
            {company.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-bold tracking-tight text-navy sm:text-2xl">{company.name}</h1>
              <span className="text-sm text-muted-foreground">#{company.number}</span>
              {company.is_demo && <Pill className="bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-400/25">Демо-данные</Pill>}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <StatusBadge status={company.status} />
              {[company.niche, company.city].filter(Boolean).join(" · ")}
              <span>· обновлено {formatRelative(company.updated_at)}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" className="bg-card" onClick={() => handlers.onEdit(company)}>
            <Pencil /> Редактировать
          </Button>
          <Button variant="outline" className="bg-card" render={<Link href={`/ai-analysis?company=${company.id}`} />} nativeButton={false}>
            <Sparkles /> AI-анализ
          </Button>
          <Button variant="outline" className="bg-card" render={<Link href={`/templates?company=${company.id}`} />} nativeButton={false}>
            <MessageSquareText /> Сообщение
          </Button>
          <Button variant="outline" className="bg-card" onClick={() => handlers.onTask(company)}>
            <ListPlus /> Задача
          </Button>
          <div className="w-48">
            <SimpleSelect
              value={company.status}
              onChange={(v) => v && v !== company.status && handlers.onStatus(company, v as CompanyStatus)}
              options={COMPANY_STATUSES}
            />
          </div>
          <Button onClick={() => handlers.onPayment(company)}>
            <Banknote /> Оплата
          </Button>
          <Button variant="outline" size="icon" className="bg-card" onClick={() => copyContacts(company)} aria-label="Копировать контакты">
            <Copy />
          </Button>
          <CompanyRowActions company={company} handlers={handlers} />
        </div>
      </div>
    </div>
  )
}

function MainInfo({ company: c }: { company: Company }) {
  return (
    <Card title="Основная информация" icon={Building2}>
      <dl className="grid gap-x-8 md:grid-cols-2">
        <Row label="Название">{c.name}</Row>
        <Row label="Ниша">{c.niche}</Row>
        <Row label="Город">{c.city}</Row>
        <Row label="Сайт">
          <LinkValue value={c.website} href={toHref(c.website)} />
        </Row>
        <Row label="Карты">
          {(c.yandex_url || c.gis_url) ? (
            <div className="flex flex-wrap gap-2">
              {c.yandex_url && (
                <a href={toHref(c.yandex_url) ?? undefined} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-sm text-primary hover:bg-accent">
                  Яндекс Карты <ExternalLink className="size-3" />
                </a>
              )}
              {c.gis_url && (
                <a href={toHref(c.gis_url) ?? undefined} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-sm text-primary hover:bg-accent">
                  2ГИС <ExternalLink className="size-3" />
                </a>
              )}
            </div>
          ) : <span className="text-muted-foreground">—</span>}
        </Row>
        <Row label="Создана">{formatDateTime(c.created_at)}</Row>
        <Row label="Статус изменён">{formatDateTime(c.status_changed_at)}</Row>
      </dl>
      {c.description && (
        <div className="mt-3 border-t pt-3">
          <div className="mb-1 text-xs text-muted-foreground">Описание бизнеса</div>
          <Text value={c.description} />
        </div>
      )}
    </Card>
  )
}

function Contacts({ company: c }: { company: Company }) {
  const channels = [
    { label: "Контакт", values: splitContacts(c.contact), resolve: (value: string) => toHref(value) ?? contactHref(value) },
    { label: "Telegram", values: splitContacts(c.telegram), resolve: telegramHref },
    ...ADDITIONAL_CONTACTS.map(({ key, label }) => ({
      label,
      values: splitContacts(c[key]),
      resolve: (value: string) => companyContactHref(key, value),
    })),
  ]
  const contacts = new Map<string, { label: string; value: string; href: string | null }>()
  for (const { label, values, resolve } of channels) {
    const uniqueValues = [...new Set(values)]
    uniqueValues.forEach((value, index) => {
      const href = resolve(value)
      const key = href ?? `${label}:${value}`
      if (contacts.has(key)) return
      const service = href?.startsWith("mailto:") ? "Email" : label
      const buttonLabel = href?.startsWith("tel:") ? value : uniqueValues.length > 1 ? `${service} ${index + 1}` : service
      contacts.set(key, { label: buttonLabel, value, href })
    })
  }
  const contactButtonClass = "inline-flex max-w-full min-w-0 items-center gap-1 rounded-md border border-border px-2 py-1 text-sm text-primary hover:bg-accent"

  return (
    <Card
      title="Контакты"
      icon={Phone}
      action={
        <Button variant="ghost" size="sm" onClick={() => copyContacts(c)}>
          <Copy /> Копировать
        </Button>
      }
    >
      {c.decision_maker && <dl><Row label="ЛПР">{c.decision_maker}</Row></dl>}
      {contacts.size > 0 ? (
        <div className="mt-1 flex flex-wrap gap-2">
          {[...contacts].map(([key, { label, value, href }]) =>
            href?.startsWith("tel:") ? (
              <button
                key={key}
                type="button"
                aria-label={`Скопировать номер ${value}`}
                title="Скопировать номер"
                className={contactButtonClass}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(value)
                    toast.success("Номер скопирован")
                  } catch {
                    toast.error("Не удалось скопировать номер")
                  }
                }}
              >
                <span className="truncate">{label}</span>
                <Copy className="size-3 shrink-0" aria-hidden />
              </button>
            ) : href ? (
              <a
                key={key}
                href={href}
                target={/^https?:\/\//i.test(href) ? "_blank" : undefined}
                rel="noreferrer"
                title={value}
                className={contactButtonClass}
              >
                <span className="truncate">{label}</span>
                <ExternalLink className="size-3 shrink-0" aria-hidden />
              </a>
            ) : (
              <span key={key} className="max-w-full text-sm text-muted-foreground [overflow-wrap:anywhere]">
                {label}: {value}
              </span>
            )
          )}
        </div>
      ) : <p className="text-sm text-muted-foreground">Контакты не указаны</p>}
    </Card>
  )
}

function AIBlock({ company }: { company: Company }) {
  const status = useAIStatus()
  const analyses = useAnalyses(company.id, "business_analysis")
  const products = useLibrary("products")
  const run = useRunAnalysis()
  const score = useRunScore()
  const [versionId, setVersionId] = useState<string>("")
  const list = (analyses.data ?? []) as Analysis[]
  const current = list.find((a) => a.id === versionId) ?? list[0]
  const notConfigured = status.data && !status.data.configured

  const runAnalysis = async () => {
    try {
      const r = await run.mutateAsync({ companyId: company.id })
      setVersionId(r.analysis.id)
      toast.success("AI-анализ готов и сохранён")
    } catch (e) {
      toast.error("AI-анализ не выполнен", { description: (e as Error).message })
    }
  }
  const runScore = async () => {
    try {
      const r = await score.mutateAsync({ companyId: company.id })
      toast.success(`AI-оценка: ${r.score.score}`, { description: r.score.category })
    } catch (e) {
      toast.error("Оценка не выполнена", { description: (e as Error).message })
    }
  }

  return (
    <Card
      title="AI-анализ"
      icon={Sparkles}
      id="ai"
      action={
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={runScore} disabled={score.isPending || notConfigured}>
            {score.isPending ? <Loader2 className="animate-spin" /> : <Gauge />} Оценить лид
          </Button>
          <Button size="sm" onClick={runAnalysis} disabled={run.isPending || notConfigured}>
            {run.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {list.length ? "Новый анализ" : "Запустить анализ"}
          </Button>
        </div>
      }
    >
      {notConfigured && <AINotConfigured className="mb-4" />}
      {run.isPending && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-accent/60 p-3 text-sm text-primary">
          <Loader2 className="size-4 animate-spin" /> Анализируем сайт и данные компании… Обычно это занимает 20–60 секунд.
        </div>
      )}

      <div className="mb-5 rounded-xl border bg-muted/30 p-4">
        <div className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">AI-оценка перспективности</div>
        {company.ai_score_data ? (
          <LeadScoreCard data={company.ai_score_data} scoredAt={company.ai_scored_at} />
        ) : (
          <p className="text-sm text-muted-foreground">Оценки ещё нет. Нажмите «Оценить лид».</p>
        )}
      </div>

      {analyses.isLoading ? (
        <Skeleton className="h-40" />
      ) : !current ? (
        <p className="text-sm text-muted-foreground">
          AI-анализ ещё не проводился. Он разберёт бизнес, найдёт проблемы и подберёт решения из каталога продуктов.
        </p>
      ) : (
        <>
          {list.length > 1 && (
            <div className="mb-4 flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Версия:</span>
              <div className="w-64">
                <SimpleSelect
                  size="sm"
                  value={current.id}
                  onChange={setVersionId}
                  options={list.map((a) => ({ value: a.id, label: `v${a.version} · ${formatDateTime(a.created_at)}` }))}
                />
              </div>
            </div>
          )}
          <AnalysisReport analysis={current} products={products.data ?? []} />
        </>
      )}
    </Card>
  )
}

function Communication({ company: c }: { company: Company }) {
  return (
    <Card
      title="Коммуникация"
      icon={Send}
      action={
        <Button variant="ghost" size="sm" render={<Link href={`/templates?company=${c.id}`} />} nativeButton={false}>
          <MessageSquareText /> Написать
        </Button>
      }
    >
      <dl className="grid gap-x-8 md:grid-cols-2">
        <Row label="Первое сообщение">{formatDate(c.first_message_date, "—")}</Row>
        <Row label="Повторное сообщение">{formatDate(c.follow_up_date, "—")}</Row>
        <Row label="Следующий шаг">{c.next_step}</Row>
        <Row label="Дата шага">{formatDate(c.next_step_date, "—")}</Row>
      </dl>
      <div className="mt-3 border-t pt-3">
        <div className="mb-1 text-xs text-muted-foreground">Ответ клиента</div>
        <Text value={c.response} empty="Ответа пока нет" />
      </div>
    </Card>
  )
}

function Demo({ company: c }: { company: Company }) {
  return (
    <Card title="Демонстрация" icon={MonitorPlay}>
      <dl>
        <Row label="Статус">{labelOf(DEMO_STATUSES, c.demo_status)}</Row>
        <Row label="Ссылка">
          <LinkValue value={c.demo_link} href={toHref(c.demo_link)} />
        </Row>
      </dl>
    </Card>
  )
}

function TasksBlock({ company }: { company: Company }) {
  const { data: all = [] } = useTasks()
  const toggle = useToggleTask()
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState<Task | null>(null)
  const today = todayISO()
  const tasks = useMemo(
    () =>
      all
        .filter((t) => t.company_id === company.id)
        .sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || (a.due_date ?? "9").localeCompare(b.due_date ?? "9")),
    [all, company.id]
  )

  return (
    <Card
      title="Задачи"
      icon={CalendarClock}
      action={
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setEdit(null)
            setOpen(true)
          }}
        >
          <ListPlus /> Добавить
        </Button>
      }
    >
      {tasks.length === 0 ? (
        <div className="text-sm text-muted-foreground">
          Задач нет.
          {company.next_step && (
            <button
              className="ml-1 font-medium text-primary hover:underline"
              onClick={() => {
                setEdit(null)
                setOpen(true)
              }}
            >
              Создать из «Следующего шага»
            </button>
          )}
        </div>
      ) : (
        <ul className="space-y-2">
          {tasks.map((t) => {
            const overdue = t.status !== "done" && t.due_date && t.due_date < today
            return (
              <li key={t.id} className="flex items-start gap-2.5 rounded-lg p-1.5 hover:bg-muted/40">
                <Checkbox
                  className="mt-0.5"
                  checked={t.status === "done"}
                  onCheckedChange={(v) => toggle.mutate({ id: t.id, done: Boolean(v) })}
                />
                <button
                  className="min-w-0 flex-1 text-left"
                  onClick={() => {
                    setEdit(t)
                    setOpen(true)
                  }}
                >
                  <div className={cn("text-sm font-medium text-navy", t.status === "done" && "text-muted-foreground line-through")}>
                    {t.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <span className={cn("inline-flex items-center gap-1", overdue && "font-medium text-rose-600 dark:text-rose-400")}>
                      <Clock className="size-3" />
                      {t.due_date ? formatDate(t.due_date) : "без даты"}
                      {t.due_time && ` ${t.due_time.slice(0, 5)}`}
                    </span>
                    · {labelOf(TASK_CATEGORIES, t.category)}
                  </div>
                </button>
                <PriorityBadge priority={t.priority} />
              </li>
            )
          })}
        </ul>
      )}
      <TaskFormDialog
        open={open}
        onOpenChange={setOpen}
        task={edit}
        lockCompany
        defaults={{
          company_id: company.id,
          title: company.next_step ?? "",
          due_date: company.next_step_date ?? null,
        }}
      />
    </Card>
  )
}

function SalesBlock({ company: c, onPayment }: { company: Company; onPayment: () => void }) {
  const { data: payments = [], isLoading } = usePayments(c.id)
  const del = useDeletePayment()
  const [toDelete, setToDelete] = useState<Payment | null>(null)
  const price = c.proposed_price ?? 0
  const pct = price > 0 ? Math.min(100, Math.round((c.paid_amount / price) * 100)) : 0

  return (
    <Card
      title="Продажа и оплата"
      icon={Banknote}
      action={
        <Button variant="ghost" size="sm" onClick={onPayment}>
          <Banknote /> Платёж
        </Button>
      }
    >
      <dl>
        <Row label="Цена">{formatMoney(c.proposed_price, "—")}</Row>
        <Row label="Оплачено">
          <span className="font-semibold">{formatMoney(c.paid_amount, "0 ₽")}</span>
        </Row>
        <Row label="Статус оплаты">
          <PaidBadge status={c.paid_status} />
        </Row>
      </dl>
      {price > 0 && (
        <div className="mt-2">
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">{pct}% от предложенной цены</div>
        </div>
      )}
      <div className="mt-4 border-t pt-3">
        <div className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Платежи</div>
        {isLoading ? (
          <Skeleton className="h-10" />
        ) : payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">Платежей нет</p>
        ) : (
          <ul className="space-y-1.5">
            {payments.map((p) => (
              <li key={p.id} className="group flex items-center gap-2 text-sm">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-navy tabular-nums">{formatMoney(p.amount)}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {formatDate(p.paid_at)}
                    {p.method && ` · ${p.method}`}
                    {p.comment && ` · ${p.comment}`}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="opacity-0 group-hover:opacity-100"
                  onClick={() => setToDelete(p)}
                  aria-label="Удалить платёж"
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Удалить платёж?"
        description={`Платёж ${formatMoney(toDelete?.amount)} будет удалён, сумма оплаты пересчитается.`}
        onConfirm={async () => {
          if (!toDelete) return
          try {
            await del.mutateAsync(toDelete)
            toast.success("Платёж удалён")
          } catch (e) {
            toast.error("Не удалось удалить", { description: (e as Error).message })
          }
        }}
      />
    </Card>
  )
}

function HistoryBlock({ company }: { company: Company }) {
  const { data = [], isLoading } = useHistory({ companyId: company.id, limit: 100 })
  const add = useAddNote()
  const [note, setNote] = useState("")

  const submit = async () => {
    if (!note.trim()) return
    try {
      await add.mutateAsync({ companyId: company.id, note: note.trim() })
      setNote("")
      toast.success("Заметка добавлена")
    } catch (e) {
      toast.error("Не удалось добавить заметку", { description: (e as Error).message })
    }
  }

  return (
    <Card title="История взаимодействий" icon={Clock}>
      <div className="mb-4 flex gap-2">
        <Textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Добавить заметку: звонок, ответ клиента, договорённость…"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit()
          }}
        />
        <Button onClick={submit} disabled={!note.trim() || add.isPending} className="self-end">
          {add.isPending ? <Loader2 className="animate-spin" /> : <StickyNote />} Добавить
        </Button>
      </div>
      {isLoading ? (
        <Skeleton className="h-24" />
      ) : data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Событий пока нет</p>
      ) : (
        <ol className="relative space-y-3 border-l border-border pl-5">
          {data.map((h) => (
            <li key={h.id} className="relative">
              <span
                className={cn(
                  "absolute top-1.5 -left-[25px] size-2.5 rounded-full ring-4 ring-white",
                  h.action_type === "note" ? "bg-amber-500" : "bg-primary"
                )}
              />
              <div className="text-sm text-navy">
                <span className="font-medium">{h.user_name ?? "Система"}</span>{" "}
                <span className={cn(h.action_type === "note" && "whitespace-pre-wrap")}>{h.description}</span>
              </div>
              <div className="text-xs text-muted-foreground">
                {labelOf(HISTORY_TYPES, h.action_type)} · {formatDateTime(h.created_at)}
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}
