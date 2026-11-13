"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { ExternalLink, Gauge, Globe, Loader2, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { PageHeader } from "@/components/common/page-header"
import { EmptyState } from "@/components/common/empty-state"
import { ScoreBadge, StatusBadge } from "@/components/common/badges"
import { SimpleSelect } from "@/components/common/simple-select"
import { useAIStatus, useRunAnalysis, useRunScore } from "@/lib/ai/client"
import { useCompanies, useCompany } from "@/lib/data/companies"
import { useAnalyses, useLibrary, useRecentAnalyses } from "@/lib/data/library"
import { formatDateTime, formatRelative } from "@/lib/format"
import { AINotConfigured, AnalysisReport, LeadScoreCard } from "./analysis-report"
import { CompanyPicker } from "./company-picker"

const KIND_LABEL: Record<string, string> = {
  business_analysis: "Анализ",
  lead_score: "Оценка",
  prompt_run: "Промпт",
  message: "Сообщение",
  proposal: "КП",
  objection: "Возражение",
}

export function AIAnalysisView() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const companyId = params.get("company") ?? ""
  const status = useAIStatus()
  const { data: company } = useCompany(companyId || undefined)
  const analyses = useAnalyses(companyId || undefined, "business_analysis")
  const products = useLibrary("products")
  const recent = useRecentAnalyses(15)
  const { data: companies = [] } = useCompanies()
  const run = useRunAnalysis()
  const score = useRunScore()
  const [web, setWeb] = useState(true)
  const [extra, setExtra] = useState("")
  const [versionId, setVersionId] = useState("")

  const list = analyses.data ?? []
  const current = list.find((a) => a.id === versionId) ?? list[0]
  const notConfigured = status.data ? !status.data.configured : false
  const companyName = (id: string | null) => companies.find((c) => c.id === id)?.name ?? "—"

  const selectCompany = (id: string) => {
    setVersionId("")
    const sp = new URLSearchParams(params.toString())
    if (id) sp.set("company", id)
    else sp.delete("company")
    router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false })
  }

  const runAnalysis = async () => {
    if (!companyId) return
    try {
      const r = await run.mutateAsync({ companyId, webSearch: web, extra: extra.trim() || undefined })
      setVersionId(r.analysis.id)
      toast.success("AI-анализ готов и сохранён")
    } catch (e) {
      toast.error("AI-анализ не выполнен", { description: (e as Error).message })
    }
  }

  const runScore = async () => {
    if (!companyId) return
    try {
      const r = await score.mutateAsync({ companyId })
      toast.success(`AI-оценка: ${r.score.score}`, { description: r.score.category })
    } catch (e) {
      toast.error("Оценка не выполнена", { description: (e as Error).message })
    }
  }

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title="AI-анализ бизнеса"
        description="Разбор бизнеса клиента: проблемы, возможности автоматизации и решения из вашего каталога"
      />
      {notConfigured && <AINotConfigured className="mb-5" />}

      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <div className="space-y-5">
          <section className="vanto-card space-y-4 p-5">
            <div className="grid gap-1.5">
              <span className="text-[13px] font-medium text-navy">Компания</span>
              <CompanyPicker value={companyId} onChange={selectCompany} />
            </div>
            {company && (
              <div className="rounded-xl bg-muted/40 p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/companies/${company.id}`} className="font-medium text-navy hover:text-primary">
                    {company.name}
                  </Link>
                  <ScoreBadge score={company.ai_score} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <StatusBadge status={company.status} />
                  {[company.niche, company.city].filter(Boolean).join(" · ")}
                </div>
                {company.website ? (
                  <div className="mt-1 truncate text-xs text-muted-foreground">Сайт: {company.website}</div>
                ) : (
                  <div className="mt-1 text-xs text-amber-700 dark:text-amber-300">Сайт не указан — анализ будет только по данным CRM</div>
                )}
              </div>
            )}
            <label className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 text-navy">
                <Globe className="size-4 text-primary" /> Веб-поиск
              </span>
              <Switch checked={web} onCheckedChange={setWeb} />
            </label>
            {web && status.data && !status.data.webSearch && (
              <p className="-mt-2 text-xs text-muted-foreground">
                Поиск не подключён (нет TAVILY_API_KEY) — будет загружен только сайт компании.
              </p>
            )}
            <div className="grid gap-1.5">
              <span className="text-[13px] font-medium text-navy">Дополнительные указания</span>
              <Textarea
                rows={3}
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
                placeholder="Например: сделай акцент на онлайн-записи"
              />
            </div>
            <div className="grid gap-2">
              <Button onClick={runAnalysis} disabled={!companyId || run.isPending || notConfigured}>
                {run.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />} Запустить анализ
              </Button>
              <Button variant="outline" onClick={runScore} disabled={!companyId || score.isPending || notConfigured}>
                {score.isPending ? <Loader2 className="animate-spin" /> : <Gauge />} Оценить перспективность
              </Button>
            </div>
            {status.data?.configured && (
              <p className="text-xs text-muted-foreground">Модель: {status.data.model}</p>
            )}
          </section>

          <section className="vanto-card p-5">
            <h2 className="mb-3 font-semibold text-navy">Последние AI-результаты</h2>
            {recent.isLoading ? (
              <Skeleton className="h-32" />
            ) : !recent.data?.length ? (
              <p className="text-sm text-muted-foreground">Пока пусто</p>
            ) : (
              <ul className="space-y-1">
                {recent.data.map((a) => (
                  <li key={a.id}>
                    <button
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted/50 disabled:opacity-60"
                      disabled={!a.company_id}
                      onClick={() => a.company_id && selectCompany(a.company_id)}
                    >
                      <span className="rounded bg-accent px-1.5 py-0.5 text-[11px] font-medium text-primary">
                        {KIND_LABEL[a.kind] ?? a.kind}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-navy">{a.company_id ? companyName(a.company_id) : a.title}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{formatRelative(a.created_at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="min-w-0 space-y-5">
          {!companyId ? (
            <div className="vanto-card">
              <EmptyState
                icon={Sparkles}
                title="Выберите компанию"
                description="AI загрузит сайт компании, учтёт ваши наблюдения и каталог продуктов, и подготовит отчёт из 14 разделов."
              />
            </div>
          ) : (
            <>
              {run.isPending && (
                <div className="vanto-card flex items-center gap-3 p-5 text-sm text-primary">
                  <Loader2 className="size-5 animate-spin" />
                  Анализируем сайт и данные компании… Обычно это занимает 20–60 секунд.
                </div>
              )}
              {company?.ai_score_data && (
                <section className="vanto-card p-5">
                  <h2 className="mb-3 font-semibold text-navy">AI-оценка перспективности</h2>
                  <LeadScoreCard data={company.ai_score_data} scoredAt={company.ai_scored_at} />
                </section>
              )}
              <section className="vanto-card p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold text-navy">Отчёт</h2>
                  <div className="flex items-center gap-2">
                    {list.length > 1 && current && (
                      <div className="w-64">
                        <SimpleSelect
                          size="sm"
                          value={current.id}
                          onChange={setVersionId}
                          options={list.map((a) => ({ value: a.id, label: `Версия ${a.version} · ${formatDateTime(a.created_at)}` }))}
                        />
                      </div>
                    )}
                    {company && (
                      <Button variant="ghost" size="sm" render={<Link href={`/companies/${company.id}`} />} nativeButton={false}>
                        Карточка <ExternalLink />
                      </Button>
                    )}
                  </div>
                </div>
                {analyses.isLoading ? (
                  <Skeleton className="h-64" />
                ) : !current ? (
                  <p className="text-sm text-muted-foreground">Для этой компании анализ ещё не проводился.</p>
                ) : (
                  <AnalysisReport analysis={current} products={products.data ?? []} />
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
