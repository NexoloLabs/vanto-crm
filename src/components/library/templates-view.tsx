"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { Check, Copy, Loader2, MessageSquareText, Pencil, Plus, Search, Send, Star, Trash2, Wand2 } from "lucide-react"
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
import { TEMPLATE_CATEGORIES, labelOf, type CompanyStatus } from "@/lib/constants"
import { useAIStatus, useGenerate } from "@/lib/ai/client"
import { useCompany, useUpdateCompanies } from "@/lib/data/companies"
import { useDeleteLibraryItem, useLibrary, useSaveLibraryItem } from "@/lib/data/library"
import { todayISO, telegramHref } from "@/lib/format"
import { companyVars, fillTemplate, missingVariables } from "@/lib/template-vars"
import type { Company, MessageTemplate } from "@/lib/types"
import { cn } from "@/lib/utils"
import { CategoryFilter, countByCategory } from "./category-filter"
import { EmailComposerButton } from "./email-composer"
import { LibraryItemDialog } from "./library-item-dialog"

export function TemplatesView() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const companyId = params.get("company") ?? ""
  const { data: templates = [], isLoading, error } = useLibrary("message_templates")
  const save = useSaveLibraryItem("message_templates")
  const remove = useDeleteLibraryItem("message_templates")
  const [category, setCategory] = useState("")
  const [q, setQ] = useState("")
  const [selectedId, setSelectedId] = useState("")
  const [form, setForm] = useState<{ open: boolean; item: MessageTemplate | null }>({ open: false, item: null })
  const [del, setDel] = useState<MessageTemplate | null>(null)

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return templates
      .filter((t) => (category === "__fav" ? t.is_favorite : !category || t.category === category))
      .filter((t) => !s || [t.title, t.content].some((v) => v.toLowerCase().includes(s)))
      .sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite) || a.title.localeCompare(b.title, "ru"))
  }, [templates, category, q])

  const selected = templates.find((t) => t.id === selectedId) ?? list[0] ?? null

  const setCompany = (id: string) => {
    const sp = new URLSearchParams(params.toString())
    if (id) sp.set("company", id)
    else sp.delete("company")
    router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false })
  }

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title="Шаблоны сообщений"
        description="Выберите шаблон и компанию, чтобы подставить данные в сообщение."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <EmailComposerButton />
            <Button className="h-10 rounded-xl" onClick={() => setForm({ open: true, item: null })}>
              <Plus /> Новый шаблон
            </Button>
          </div>
        }
      />

      <div className="mb-4 space-y-3">
        <div className="relative max-w-md">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск шаблонов" className="h-10 bg-card pl-9" />
        </div>
        <CategoryFilter
          categories={TEMPLATE_CATEGORIES}
          value={category}
          onChange={setCategory}
          counts={countByCategory(templates)}
          favorites={templates.filter((t) => t.is_favorite).length}
        />
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : templates.length === 0 ? (
        <div className="vanto-card">
          <EmptyState
            icon={MessageSquareText}
            title="Шаблонов пока нет"
            description="Создайте шаблон первого сообщения — с переменными вроде {{company_name}}"
            action={
              <Button onClick={() => setForm({ open: true, item: null })}>
                <Plus /> Новый шаблон
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
          <ul className="vanto-card max-h-[calc(100vh-260px)] divide-y overflow-y-auto">
            {list.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">Ничего не найдено</li>}
            {list.map((t) => (
              <li key={t.id}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedId(t.id)}
                  onKeyDown={(e) => e.key === "Enter" && setSelectedId(t.id)}
                  className={cn(
                    "flex cursor-pointer items-start gap-2 px-4 py-3 transition hover:bg-muted/40",
                    selected?.id === t.id && "bg-accent/60"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-navy">{t.title}</div>
                    <div className="text-xs text-muted-foreground">{labelOf(TEMPLATE_CATEGORIES, t.category)}</div>
                    <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{t.content}</div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      save.mutate({ id: t.id, values: { is_favorite: !t.is_favorite } }, { onError: (err) => toast.error(err.message) })
                    }}
                    aria-label={t.is_favorite ? "Убрать из избранного" : "В избранное"}
                    className="rounded p-1 hover:bg-muted"
                  >
                    <Star className={cn("size-4", t.is_favorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground")} />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {selected ? (
            <TemplateWorkspace
              key={`${selected.id}-${companyId}`}
              template={selected}
              companyId={companyId}
              onCompany={setCompany}
              onEdit={() => setForm({ open: true, item: selected })}
              onDelete={() => setDel(selected)}
            />
          ) : (
            <div className="vanto-card">
              <EmptyState icon={MessageSquareText} title="Выберите шаблон" />
            </div>
          )}
        </div>
      )}

      <LibraryItemDialog
        open={form.open}
        onOpenChange={(open) => setForm((s) => ({ ...s, open }))}
        title={form.item ? "Редактирование шаблона" : "Новый шаблон"}
        categories={TEMPLATE_CATEGORIES}
        initial={form.item ? { title: form.item.title, category: form.item.category, content: form.item.content } : null}
        onSave={async (v) => {
          const r = await save.mutateAsync({ id: form.item?.id, values: { title: v.title, category: v.category, content: v.content } })
          setSelectedId(r.id)
        }}
      />
      <ConfirmDialog
        open={Boolean(del)}
        onOpenChange={(o) => !o && setDel(null)}
        title="Удалить шаблон?"
        description={del?.title}
        onConfirm={async () => {
          if (!del) return
          try {
            await remove.mutateAsync(del.id)
            setSelectedId("")
            toast.success("Шаблон удалён")
          } catch (e) {
            toast.error("Не удалось удалить", { description: (e as Error).message })
          }
        }}
      />
    </div>
  )
}

const SENT_STATUS: Partial<Record<string, CompanyStatus>> = {
  first_message: "first_message",
  follow_up: "follow_up",
}

function TemplateWorkspace({
  template,
  companyId,
  onCompany,
  onEdit,
  onDelete,
}: {
  template: MessageTemplate
  companyId: string
  onCompany: (id: string) => void
  onEdit: () => void
  onDelete: () => void
}) {
  const status = useAIStatus()
  const { data: company } = useCompany(companyId || undefined)
  const generate = useGenerate()
  const vars = companyVars(company)
  const filled = company ? fillTemplate(template.content, vars) : template.content
  const missing = company ? missingVariables(template.content, vars) : []
  const [text, setText] = useState<string | null>(null)
  const message = text ?? filled
  const notConfigured = status.data ? !status.data.configured : false

  const personalize = async () => {
    try {
      const r = await generate.mutateAsync({
        kind: "message",
        companyId: companyId || null,
        prompt: template.content,
        title: template.title,
      })
      setText(r.text)
      toast.success("Сообщение персонализировано", { description: "Проверьте и отредактируйте перед отправкой" })
    } catch (e) {
      toast.error("Не удалось персонализировать", { description: (e as Error).message })
    }
  }

  const copy = async () => {
    await navigator.clipboard.writeText(message)
    toast.success("Сообщение скопировано")
  }

  return (
    <div className="min-w-0 space-y-5">
      <section className="vanto-card p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-navy">{template.title}</h2>
            <Pill className="mt-1 bg-accent text-primary ring-primary/15">{labelOf(TEMPLATE_CATEGORIES, template.category)}</Pill>
          </div>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon-sm" onClick={onEdit} aria-label="Редактировать">
              <Pencil />
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={onDelete} aria-label="Удалить">
              <Trash2 />
            </Button>
          </div>
        </div>

        <div className="mb-4 grid gap-1.5 sm:max-w-md">
          <span className="text-[13px] font-medium text-navy">Компания</span>
          <CompanyPicker value={companyId} onChange={onCompany} allowEmpty emptyLabel="Без компании" />
        </div>

        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {text != null ? "Ваше сообщение (отредактировано)" : "Сообщение"}
          </span>
          {text != null && (
            <button className="text-xs font-medium text-primary hover:underline" onClick={() => setText(null)}>
              Вернуть шаблон
            </button>
          )}
        </div>
        <Textarea
          rows={10}
          value={message}
          onChange={(e) => setText(e.target.value)}
          className="text-sm leading-relaxed"
          disabled={generate.isPending}
        />
        <div className="mt-1 flex justify-between text-xs text-muted-foreground">
          <span>
            {missing.length > 0 && text == null && (
              <span className="text-amber-700 dark:text-amber-300">Не заполнено у компании: {missing.map((m) => `{{${m}}}`).join(", ")}</span>
            )}
          </span>
          <span className="tabular-nums">{message.length} симв.</span>
        </div>

        {notConfigured && <AINotConfigured className="mt-4" />}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={copy}>
            <Copy /> Копировать
          </Button>
          <EmailComposerButton recipient={company?.email ?? ""} subject={template.title} message={message} />
          <Button variant="outline" className="bg-card" onClick={personalize} disabled={generate.isPending || notConfigured}>
            {generate.isPending ? <Loader2 className="animate-spin" /> : <Wand2 />} Персонализировать с AI
          </Button>
          {company && <SentActions company={company} category={template.category} />}
        </div>
      </section>
    </div>
  )
}

function SentActions({ company, category }: { company: Company; category: string }) {
  const update = useUpdateCompanies()
  const [done, setDone] = useState(false)
  const tg = telegramHref(company.telegram)
  const nextStatus = SENT_STATUS[category]

  const markSent = async () => {
    const values: Partial<Company> = {}
    if (category === "first_message") values.first_message_date = todayISO()
    if (category === "follow_up") values.follow_up_date = todayISO()
    if (nextStatus && company.status !== nextStatus && company.status !== "paid") values.status = nextStatus
    if (!Object.keys(values).length) return
    try {
      await update.mutateAsync({ ids: [company.id], values })
      setDone(true)
      toast.success("Отмечено в карточке компании")
    } catch {
      /* ошибка показана в хуке */
    }
  }

  return (
    <>
      {tg && (
        <Button variant="outline" className="bg-card" render={<a href={tg} target="_blank" rel="noreferrer" />} nativeButton={false}>
          <Send /> Открыть Telegram
        </Button>
      )}
      {nextStatus && (
        <Button variant="outline" className="bg-card" onClick={markSent} disabled={done || update.isPending}>
          <Check /> {done ? "Отмечено" : "Отметить как отправленное"}
        </Button>
      )}
      <Button variant="ghost" render={<Link href={`/companies/${company.id}`} />} nativeButton={false}>
        Карточка
      </Button>
    </>
  )
}
