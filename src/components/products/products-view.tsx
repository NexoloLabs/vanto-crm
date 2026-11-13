"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { ExternalLink, Package, Pencil, Plus, Search, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { PageHeader } from "@/components/common/page-header"
import { EmptyState, ErrorState } from "@/components/common/empty-state"
import { ComplexityBadge, Pill } from "@/components/common/badges"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { SimpleSelect } from "@/components/common/simple-select"
import { COMPLEXITY, PRODUCT_CATEGORIES, labelOf } from "@/lib/constants"
import { useDeleteLibraryItem, useLibrary, useSaveLibraryItem } from "@/lib/data/library"
import { formatMoney, toHref } from "@/lib/format"
import type { Product } from "@/lib/types"
import { cn } from "@/lib/utils"
import { ProductFormDialog } from "./product-form-dialog"

function priceRange(p: Product) {
  if (p.price_from != null && p.price_to != null && p.price_from !== p.price_to)
    return `${formatMoney(p.price_from)} – ${formatMoney(p.price_to)}`
  if (p.price_from != null) return `от ${formatMoney(p.price_from)}`
  if (p.price_to != null) return `до ${formatMoney(p.price_to)}`
  return "Цена не указана"
}

export function ProductsView() {
  const { data: products = [], isLoading, error } = useLibrary("products")
  const save = useSaveLibraryItem("products")
  const remove = useDeleteLibraryItem("products")
  const [q, setQ] = useState("")
  const [category, setCategory] = useState("")
  const [complexity, setComplexity] = useState("")
  const [activeOnly, setActiveOnly] = useState(false)
  const [form, setForm] = useState<{ open: boolean; item: Product | null }>({ open: false, item: null })
  const [del, setDel] = useState<Product | null>(null)

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return products.filter(
      (p) =>
        (!category || p.category === category) &&
        (!complexity || p.complexity === complexity) &&
        (!activeOnly || p.is_active) &&
        (!s || [p.name, p.description, p.problem_solved, p.notes, ...p.niches].some((v) => v?.toLowerCase().includes(s)))
    )
  }, [products, q, category, complexity, activeOnly])

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title="Каталог продуктов"
        description="Ваши готовые решения. AI-анализ подбирает их в первую очередь."
        actions={
          <Button className="h-10 rounded-xl" onClick={() => setForm({ open: true, item: null })}>
            <Plus /> Добавить продукт
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск по названию, нише, проблеме" className="h-10 bg-card pl-9" />
        </div>
        <SimpleSelect className="h-10 lg:w-56" value={category} onChange={setCategory} options={PRODUCT_CATEGORIES} allowEmpty emptyLabel="Все категории" />
        <SimpleSelect className="h-10 lg:w-48" value={complexity} onChange={setComplexity} options={COMPLEXITY} allowEmpty emptyLabel="Любая сложность" />
        <label className="flex items-center gap-2 text-sm text-navy">
          <Switch checked={activeOnly} onCheckedChange={setActiveOnly} /> Только активные
        </label>
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="vanto-card">
          <EmptyState
            icon={Package}
            title={products.length ? "Ничего не найдено" : "Каталог пуст"}
            description={products.length ? "Измените фильтры" : "Добавьте продукты, которые вы продаёте, — AI будет предлагать их клиентам"}
            action={
              !products.length && (
                <Button onClick={() => setForm({ open: true, item: null })}>
                  <Plus /> Добавить продукт
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((p, i) => (
            <article
              key={p.id}
              className={cn("vanto-card animate-fade-up flex flex-col p-5", !p.is_active && "opacity-60")}
              style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-semibold text-navy">{p.name}</h3>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <Pill className="bg-accent text-primary ring-primary/15">{labelOf(PRODUCT_CATEGORIES, p.category)}</Pill>
                    <ComplexityBadge value={p.complexity} />
                    {!p.is_active && <Pill className="bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-400/25">Неактивен</Pill>}
                  </div>
                </div>
                <div className="flex shrink-0">
                  <Button variant="ghost" size="icon-sm" onClick={() => setForm({ open: true, item: p })} aria-label="Редактировать">
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon-sm" onClick={() => setDel(p)} aria-label="Удалить">
                    <Trash2 />
                  </Button>
                </div>
              </div>
              {p.description && <p className="mt-3 line-clamp-3 text-sm text-foreground/85">{p.description}</p>}
              {p.problem_solved && (
                <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                  <span className="font-medium text-navy">Решает: </span>
                  {p.problem_solved}
                </p>
              )}
              {p.niches.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {p.niches.slice(0, 6).map((n) => (
                    <span key={n} className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                      {n}
                    </span>
                  ))}
                  {p.niches.length > 6 && <span className="text-xs text-muted-foreground">+{p.niches.length - 6}</span>}
                </div>
              )}
              {p.notes && <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{p.notes}</p>}
              <div className="min-h-4 flex-1" />
              <div className="flex items-center justify-between gap-2 border-t pt-3">
                <span className="text-sm font-semibold text-navy tabular-nums">{priceRange(p)}</span>
                <div className="flex items-center gap-2">
                  {p.demo_link && toHref(p.demo_link) && (
                    <a
                      href={toHref(p.demo_link)!}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      Демо <ExternalLink className="size-3" />
                    </a>
                  )}
                  <Switch
                    size="sm"
                    checked={p.is_active}
                    onCheckedChange={(v) => save.mutate({ id: p.id, values: { is_active: v } }, { onError: (e) => toast.error(e.message) })}
                    aria-label="Активен"
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ProductFormDialog open={form.open} onOpenChange={(open) => setForm((s) => ({ ...s, open }))} product={form.item} />
      <ConfirmDialog
        open={Boolean(del)}
        onOpenChange={(o) => !o && setDel(null)}
        title="Удалить продукт?"
        description={`«${del?.name}» исчезнет из каталога. Сохранённые AI-анализы не изменятся.`}
        onConfirm={async () => {
          if (!del) return
          try {
            await remove.mutateAsync(del.id)
            toast.success("Продукт удалён")
          } catch (e) {
            toast.error("Не удалось удалить", { description: (e as Error).message })
          }
        }}
      />
    </div>
  )
}
