"use client"

import Link from "next/link"
import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  ExternalLink,
  Lightbulb,
  MessageCircle,
  PackageCheck,
  PackagePlus,
  Target,
  type LucideIcon,
} from "lucide-react"
import { ComplexityBadge, Pill } from "@/components/common/badges"
import type { Analysis, AnalysisProblem, BusinessAnalysisResult, LeadScoreData, Product } from "@/lib/types"
import { formatDateTime } from "@/lib/format"
import { scoreCategory } from "@/lib/constants"
import { cn } from "@/lib/utils"

const EVIDENCE: Record<AnalysisProblem["evidence_type"], { label: string; className: string }> = {
  fact: { label: "Факт", className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25" },
  assumption: { label: "Предположение", className: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25" },
  needs_verification: { label: "Нужно проверить", className: "bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/25" },
}

const PRIORITY: Record<string, { label: string; className: string }> = {
  high: { label: "Высокий приоритет", className: "bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25" },
  medium: { label: "Средний приоритет", className: "bg-blue-50 text-blue-700 ring-blue-600/15 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-400/25" },
  low: { label: "Низкий приоритет", className: "bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-400/25" },
}

const arr = (v: unknown): string[] => (Array.isArray(v) ? v.map(String).filter(Boolean) : [])

function Section({ n, title, children }: { n?: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-navy">
        {n != null && (
          <span className="grid size-6 place-items-center rounded-md bg-accent text-[11px] font-bold text-primary">{n}</span>
        )}
        {title}
      </h3>
      {children}
    </section>
  )
}

function List({ items, empty = "Нет данных", icon: Icon }: { items: string[]; empty?: string; icon?: LucideIcon }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">{empty}</p>
  return (
    <ul className="space-y-1.5 text-sm text-foreground/90">
      {items.map((t, i) => (
        <li key={i} className="flex gap-2">
          {Icon ? <Icon className="mt-0.5 size-4 shrink-0 text-primary" /> : <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary/60" />}
          <span>{t}</span>
        </li>
      ))}
    </ul>
  )
}

export function AnalysisReport({ analysis, products = [] }: { analysis: Analysis; products?: Product[] }) {
  const r = (analysis.result ?? {}) as Partial<BusinessAnalysisResult>
  const productMap = new Map(products.map((p) => [p.id, p]))
  const problems = Array.isArray(r.problems) ? r.problems : []
  const solutions = Array.isArray(r.solutions) ? r.solutions : []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Pill className="bg-accent text-primary ring-primary/15">Версия {analysis.version}</Pill>
        <span>{formatDateTime(analysis.created_at)}</span>
        {analysis.model && <span>· {analysis.model}</span>}
      </div>

      <Section n={1} title="Краткое описание бизнеса">
        <p className="text-sm leading-relaxed text-foreground/90">{r.summary || "—"}</p>
      </Section>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-500/25 dark:bg-emerald-500/10">
          <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="size-4" /> Факты
          </div>
          <List items={arr(r.facts)} empty="Подтверждённых фактов мало" />
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-500/25 dark:bg-amber-500/10">
          <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-amber-800 dark:text-amber-300">
            <Lightbulb className="size-4" /> Предположения
          </div>
          <List items={arr(r.assumptions)} empty="—" />
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 dark:border-sky-500/25 dark:bg-sky-500/10">
          <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-sky-800 dark:text-sky-300">
            <CircleHelp className="size-4" /> Нужно проверить
          </div>
          <List items={arr(r.to_verify)} empty="—" />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Section n={2} title="Основные услуги">
          <List items={arr(r.services)} />
        </Section>
        <Section n={3} title="Целевая аудитория">
          <p className="text-sm text-foreground/90">{r.target_audience || "—"}</p>
        </Section>
      </div>

      <Section n={4} title="Возможные проблемы">
        {problems.length === 0 ? (
          <p className="text-sm text-muted-foreground">Проблемы не выявлены</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {problems.map((p, i) => {
              const ev = EVIDENCE[p.evidence_type] ?? EVIDENCE.assumption
              return (
                <div key={i} className="rounded-xl border bg-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 font-medium text-navy">
                      <AlertTriangle className="size-4 shrink-0 text-amber-500" /> {p.title}
                    </div>
                    <Pill className={ev.className}>{ev.label}</Pill>
                  </div>
                  <p className="mt-2 text-sm text-foreground/85">{p.description}</p>
                  {p.evidence && <p className="mt-2 text-xs text-muted-foreground">Основание: {p.evidence}</p>}
                  {p.impact && <p className="mt-1 text-xs text-muted-foreground">Влияние: {p.impact}</p>}
                </div>
              )
            })}
          </div>
        )}
      </Section>

      <div className="grid gap-6 md:grid-cols-3">
        <Section n={5} title="Слабые места пути клиента">
          <List items={arr(r.customer_journey_gaps)} />
        </Section>
        <Section n={6} title="Возможности автоматизации">
          <List items={arr(r.automation_opportunities)} />
        </Section>
        <Section n={7} title="Где теряются время и заявки">
          <List items={arr(r.time_and_lead_losses)} />
        </Section>
      </div>

      <Section n={8} title="Рекомендуемые решения">
        {solutions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Решения не предложены</p>
        ) : (
          <div className="space-y-3">
            {solutions.map((s, i) => {
              const product = s.catalog_product_id ? productMap.get(s.catalog_product_id) : undefined
              const pr = PRIORITY[s.priority] ?? PRIORITY.medium!
              return (
                <div key={i} className="rounded-xl border bg-card p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-navy">{s.name}</span>
                    {s.is_new_product ? (
                      <Pill className="bg-violet-50 text-violet-700 ring-violet-600/20 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-400/25">
                        <PackagePlus className="size-3" /> Новый продукт
                      </Pill>
                    ) : (
                      <Pill className="bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25">
                        <PackageCheck className="size-3" /> Из каталога{product ? `: ${product.name}` : ""}
                      </Pill>
                    )}
                    <Pill className={pr.className}>{pr.label}</Pill>
                    {s.complexity && <ComplexityBadge value={s.complexity} />}
                    {s.estimated_cost && <span className="ml-auto text-sm font-semibold text-navy">{s.estimated_cost}</span>}
                  </div>
                  <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm md:grid-cols-2">
                    {[
                      ["Проблема", s.problem],
                      ["Почему важно", s.why_important],
                      ["Как работает", s.how_it_works],
                      ["Польза для бизнеса", s.business_value],
                    ].map(([k, v]) =>
                      v ? (
                        <div key={k}>
                          <dt className="text-xs text-muted-foreground">{k}</dt>
                          <dd className="text-foreground/90">{v}</dd>
                        </div>
                      ) : null
                    )}
                  </dl>
                  {arr(s.sales_arguments).length > 0 && (
                    <div className="mt-3">
                      <div className="text-xs text-muted-foreground">Аргументы</div>
                      <List items={arr(s.sales_arguments)} />
                    </div>
                  )}
                  {product?.demo_link && (
                    <a
                      href={product.demo_link}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      Демо продукта <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Section>

      <div className="grid gap-6 md:grid-cols-2">
        <Section n={9} title="Сценарии внедрения">
          <List items={arr(r.implementation_scenarios)} />
        </Section>
        <div className="grid gap-4 sm:grid-cols-2">
          <Section n={10} title="Сложность">
            <p className="text-sm text-foreground/90">{r.overall_complexity || "—"}</p>
          </Section>
          <Section n={11} title="Примерная стоимость">
            <p className="text-sm font-semibold text-navy">{r.estimated_total_cost || "—"}</p>
          </Section>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Section n={12} title="Ожидаемая польза">
          <List items={arr(r.expected_benefits)} icon={Target} />
        </Section>
        <Section n={13} title="Аргументы для продажи">
          <List items={arr(r.sales_arguments)} icon={CheckCircle2} />
        </Section>
        <Section n={14} title="С чего начать разговор">
          <List items={arr(r.conversation_starters)} icon={MessageCircle} />
        </Section>
      </div>

      {r.data_limitations && (
        <div className="rounded-xl border border-dashed bg-muted/40 p-3 text-xs text-muted-foreground">
          Ограничения данных: {r.data_limitations}
        </div>
      )}

      {analysis.sources?.length > 0 && (
        <div className="text-xs text-muted-foreground">
          <div className="mb-1 font-medium">Источники</div>
          <ul className="space-y-0.5">
            {analysis.sources.map((s, i) => (
              <li key={i} className="flex gap-1.5">
                <span className={cn(s.status === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")}>●</span>
                <a href={s.url} target="_blank" rel="noreferrer" className="truncate hover:text-primary hover:underline">
                  {s.title || s.url}
                </a>
                {"note" in s && (s as { note?: string }).note && <span>— {(s as { note?: string }).note}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export function LeadScoreCard({ data, scoredAt, compact }: { data: LeadScoreData; scoredAt?: string | null; compact?: boolean }) {
  const cat = scoreCategory(data.score)
  const color = cat?.color ?? "#94a3b8"
  const pct = Math.max(0, Math.min(100, data.score))
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div
          className="grid size-20 shrink-0 place-items-center rounded-full"
          style={{ background: `conic-gradient(${color} ${pct * 3.6}deg, var(--muted) 0deg)` }}
        >
          <div className="grid size-[64px] place-items-center rounded-full bg-card text-xl font-bold tabular-nums text-navy">
            {data.score}
          </div>
        </div>
        <div className="min-w-0">
          <div className="font-semibold" style={{ color }}>
            {cat?.label}
          </div>
          {scoredAt && <div className="text-xs text-muted-foreground">Оценено {formatDateTime(scoredAt)}</div>}
        </div>
      </div>
      <p className="text-sm text-foreground/90">{data.explanation}</p>
      {!compact && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <div className="mb-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">Положительные факторы</div>
            <List items={arr(data.positives)} empty="—" />
          </div>
          <div>
            <div className="mb-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">Риски</div>
            <List items={arr(data.risks)} empty="—" />
          </div>
          <div>
            <div className="mb-1.5 text-xs font-semibold text-primary">Как повысить шанс</div>
            <List items={arr(data.improvements)} empty="—" />
          </div>
        </div>
      )}
    </div>
  )
}

export function AINotConfigured({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300", className)}>
      <div className="font-semibold">AI не подключён</div>
      <p className="mt-1">
        Не задана переменная окружения <code>OPENAI_API_KEY</code>. Добавьте её в <code>.env.local</code> или в Vercel →
        Settings → Environment Variables и перезапустите приложение. Без ключа AI-функции не выдают ответов — CRM не
        подставляет выдуманные результаты.
      </p>
      <Link href="/settings#integrations" className="mt-2 inline-block font-medium underline">
        Состояние интеграций
      </Link>
    </div>
  )
}
