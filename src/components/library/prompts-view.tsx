"use client"

import { useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { BookOpenText, Copy, Loader2, Pencil, Play, Plus, Search, Star, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { PageHeader } from "@/components/common/page-header"
import { EmptyState, ErrorState } from "@/components/common/empty-state"
import { Pill } from "@/components/common/badges"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { AINotConfigured } from "@/components/ai/analysis-report"
import { CompanyPicker } from "@/components/ai/company-picker"
import { PROMPT_CATEGORIES, labelOf } from "@/lib/constants"
import { useAIStatus, useGenerate } from "@/lib/ai/client"
import { useCompany } from "@/lib/data/companies"
import { useDeleteLibraryItem, useLibrary, useSaveLibraryItem } from "@/lib/data/library"
import { companyVars, fillTemplate, missingVariables } from "@/lib/template-vars"
import type { Prompt } from "@/lib/types"
import { cn } from "@/lib/utils"
import { CategoryFilter, countByCategory } from "./category-filter"
import { LibraryItemDialog } from "./library-item-dialog"

export function PromptsView() {
  const params = useSearchParams()
  const { data: prompts = [], isLoading, error } = useLibrary("prompts")
  const save = useSaveLibraryItem("prompts")
  const remove = useDeleteLibraryItem("prompts")
  const [category, setCategory] = useState("")
  const [q, setQ] = useState("")
  const [selectedId, setSelectedId] = useState("")
  const [form, setForm] = useState<{ open: boolean; item: Prompt | null }>({ open: false, item: null })
  const [del, setDel] = useState<Prompt | null>(null)
  const [companyId, setCompanyId] = useState(params.get("company") ?? "")

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return prompts
      .filter((p) => (category === "__fav" ? p.is_favorite : !category || p.category === category))
      .filter((p) => !s || [p.title, p.description, p.content].some((v) => v?.toLowerCase().includes(s)))
      .sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite) || a.title.localeCompare(b.title, "ru"))
  }, [prompts, category, q])

  const selected = prompts.find((p) => p.id === selectedId) ?? list[0] ?? null

  const toggleFav = (p: Prompt) =>
    save.mutate({ id: p.id, values: { is_favorite: !p.is_favorite } }, { onError: (e) => toast.error(e.message) })

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title="Библиотека промптов"
        description="Готовые сценарии для AI: запускайте их для конкретной компании — переменные подставятся автоматически"
        actions={
          <Button className="h-10 rounded-xl" onClick={() => setForm({ open: true, item: null })}>
            <Plus /> Новый промпт
          </Button>
        }
      />

      <div className="mb-4 space-y-3">
        <div className="relative max-w-md">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск промптов" className="h-10 bg-card pl-9" />
        </div>
        <CategoryFilter
          categories={PROMPT_CATEGORIES}
          value={category}
          onChange={setCategory}
          counts={countByCategory(prompts)}
          favorites={prompts.filter((p) => p.is_favorite).length}
        />
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : prompts.length === 0 ? (
        <div className="vanto-card">
          <EmptyState
            icon={BookOpenText}
            title="Промптов пока нет"
            description="Создайте первый промпт — например, для поиска проблем в бизнесе клиента"
            action={
              <Button onClick={() => setForm({ open: true, item: null })}>
                <Plus /> Новый промпт
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
          <ul className="vanto-card max-h-[calc(100vh-260px)] divide-y overflow-y-auto">
            {list.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">Ничего не найдено</li>}
            {list.map((p) => (
              <li key={p.id}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedId(p.id)}
                  onKeyDown={(e) => e.key === "Enter" && setSelectedId(p.id)}
                  className={cn(
                    "flex cursor-pointer items-start gap-2 px-4 py-3 transition hover:bg-muted/40",
                    selected?.id === p.id && "bg-accent/60"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-navy">{p.title}</div>
                    <div className="text-xs text-muted-foreground">{labelOf(PROMPT_CATEGORIES, p.category)}</div>
                    {p.description && <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{p.description}</div>}
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleFav(p)
                    }}
                    aria-label={p.is_favorite ? "Убрать из избранного" : "В избранное"}
                    className="rounded p-1 hover:bg-muted"
                  >
                    <Star className={cn("size-4", p.is_favorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground")} />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {selected ? (
            <PromptDetail
              key={selected.id}
              prompt={selected}
              companyId={companyId}
              onCompany={setCompanyId}
              onEdit={() => setForm({ open: true, item: selected })}
              onDelete={() => setDel(selected)}
            />
          ) : (
            <div className="vanto-card">
              <EmptyState icon={BookOpenText} title="Выберите промпт" />
            </div>
          )}
        </div>
      )}

      <LibraryItemDialog
        open={form.open}
        onOpenChange={(open) => setForm((s) => ({ ...s, open }))}
        title={form.item ? "Редактирование промпта" : "Новый промпт"}
        categories={PROMPT_CATEGORIES}
        withDescription
        initial={
          form.item
            ? { title: form.item.title, category: form.item.category, description: form.item.description ?? "", content: form.item.content }
            : null
        }
        onSave={async (v) => {
          const r = await save.mutateAsync({ id: form.item?.id, values: v })
          setSelectedId(r.id)
        }}
      />
      <ConfirmDialog
        open={Boolean(del)}
        onOpenChange={(o) => !o && setDel(null)}
        title="Удалить промпт?"
        description={del?.title}
        onConfirm={async () => {
          if (!del) return
          try {
            await remove.mutateAsync(del.id)
            setSelectedId("")
            toast.success("Промпт удалён")
          } catch (e) {
            toast.error("Не удалось удалить", { description: (e as Error).message })
          }
        }}
      />
    </div>
  )
}

function PromptDetail({
  prompt,
  companyId,
  onCompany,
  onEdit,
  onDelete,
}: {
  prompt: Prompt
  companyId: string
  onCompany: (id: string) => void
  onEdit: () => void
  onDelete: () => void
}) {
  const status = useAIStatus()
  const { data: company } = useCompany(companyId || undefined)
  const generate = useGenerate()
  const [result, setResult] = useState("")
  const vars = companyVars(company)
  const filled = company ? fillTemplate(prompt.content, vars) : prompt.content
  const missing = company ? missingVariables(prompt.content, vars) : []
  const notConfigured = status.data ? !status.data.configured : false

  const run = async () => {
    try {
      const r = await generate.mutateAsync({
        kind: "prompt_run",
        companyId: companyId || null,
        prompt: prompt.content,
        title: prompt.title,
      })
      setResult(r.text)
      toast.success("Готово, результат сохранён в истории AI")
    } catch (e) {
      toast.error("Не удалось выполнить промпт", { description: (e as Error).message })
    }
  }

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text)
    toast.success("Скопировано")
  }

  return (
    <div className="min-w-0 space-y-5">
      <section className="vanto-card p-5">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-navy">{prompt.title}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Pill className="bg-accent text-primary ring-primary/15">{labelOf(PROMPT_CATEGORIES, prompt.category)}</Pill>
              {prompt.description && <span className="text-sm text-muted-foreground">{prompt.description}</span>}
            </div>
          </div>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon-sm" onClick={() => copy(filled)} aria-label="Копировать">
              <Copy />
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={onEdit} aria-label="Редактировать">
              <Pencil />
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={onDelete} aria-label="Удалить">
              <Trash2 />
            </Button>
          </div>
        </div>

        <div className="mb-4 grid gap-1.5 sm:max-w-md">
          <span className="text-[13px] font-medium text-navy">Компания для подстановки</span>
          <CompanyPicker value={companyId} onChange={onCompany} allowEmpty emptyLabel="Без компании" />
        </div>

        <div className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Предпросмотр</div>
        <pre className="mt-2 max-h-80 overflow-y-auto rounded-xl bg-muted/40 p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">
          {filled}
        </pre>
        {missing.length > 0 && (
          <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
            У компании не заполнено: {missing.map((m) => `{{${m}}}`).join(", ")} — AI учтёт, что данных нет.
          </p>
        )}

        {notConfigured ? (
          <AINotConfigured className="mt-4" />
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={run} disabled={generate.isPending}>
              {generate.isPending ? <Loader2 className="animate-spin" /> : <Play />} Запустить с AI
            </Button>
            <Button variant="outline" className="bg-card" onClick={() => copy(filled)}>
              <Copy /> Скопировать промпт
            </Button>
          </div>
        )}
      </section>

      {(generate.isPending || result) && (
        <section className="vanto-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-navy">Результат</h2>
            {result && (
              <Button variant="ghost" size="sm" onClick={() => copy(result)}>
                <Copy /> Копировать
              </Button>
            )}
          </div>
          {generate.isPending ? (
            <div className="flex items-center gap-2 text-sm text-primary">
              <Loader2 className="size-4 animate-spin" /> AI выполняет промпт…
            </div>
          ) : (
            <Textarea rows={16} value={result} onChange={(e) => setResult(e.target.value)} className="text-sm leading-relaxed" />
          )}
        </section>
      )}
    </div>
  )
}
