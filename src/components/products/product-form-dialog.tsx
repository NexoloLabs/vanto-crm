"use client"

import { useEffect } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Field } from "@/components/common/field"
import { SimpleSelect } from "@/components/common/simple-select"
import { COMPLEXITY, PRODUCT_CATEGORIES } from "@/lib/constants"
import { useSaveLibraryItem } from "@/lib/data/library"
import type { Product } from "@/lib/types"

const money = z
  .string()
  .trim()
  .refine((v) => v === "" || (!Number.isNaN(Number(v.replace(/\s/g, "").replace(",", "."))) && Number(v.replace(/\s/g, "").replace(",", ".")) >= 0), "Введите число")

const schema = z
  .object({
    name: z.string().trim().min(1, "Укажите название").max(300),
    description: z.string().max(5000),
    category: z.string(),
    problem_solved: z.string().max(5000),
    niches: z.string().max(2000),
    price_from: money,
    price_to: money,
    complexity: z.enum(["low", "medium", "high"]),
    demo_link: z.string().trim().max(1000),
    notes: z.string().max(5000),
    is_active: z.boolean(),
  })
  .refine((v) => !v.price_from || !v.price_to || toNum(v.price_from)! <= toNum(v.price_to)!, {
    path: ["price_to"],
    message: "Цена «до» меньше цены «от»",
  })
type Values = z.infer<typeof schema>

function toNum(v: string) {
  const s = v.replace(/\s/g, "").replace(",", ".")
  return s === "" ? null : Number(s)
}

function toForm(p?: Product | null): Values {
  return {
    name: p?.name ?? "",
    description: p?.description ?? "",
    category: p?.category ?? "other",
    problem_solved: p?.problem_solved ?? "",
    niches: p?.niches?.join(", ") ?? "",
    price_from: p?.price_from != null ? String(p.price_from) : "",
    price_to: p?.price_to != null ? String(p.price_to) : "",
    complexity: p?.complexity ?? "medium",
    demo_link: p?.demo_link ?? "",
    notes: p?.notes ?? "",
    is_active: p?.is_active ?? true,
  }
}

export function ProductFormDialog({
  open,
  onOpenChange,
  product,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  product: Product | null
}) {
  const save = useSaveLibraryItem("products")
  const { register, control, handleSubmit, reset, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: toForm(product),
  })
  const errors = formState.errors

  useEffect(() => {
    if (open) reset(toForm(product))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, product?.id])

  const onSubmit = handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        id: product?.id,
        values: {
          name: v.name,
          description: v.description,
          category: v.category,
          problem_solved: v.problem_solved,
          niches: v.niches
            .split(/[,;\n]/)
            .map((s) => s.trim())
            .filter(Boolean),
          price_from: toNum(v.price_from),
          price_to: toNum(v.price_to),
          complexity: v.complexity,
          demo_link: v.demo_link,
          notes: v.notes,
          is_active: v.is_active,
        },
      })
      toast.success(product ? "Продукт сохранён" : "Продукт добавлен")
      onOpenChange(false)
    } catch (e) {
      toast.error("Не удалось сохранить", { description: (e as Error).message })
    }
  })

  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent className="flex max-h-[92vh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-navy">{product ? "Редактирование продукта" : "Новый продукт"}</DialogTitle>
          <DialogDescription>AI-анализ в первую очередь предлагает решения из этого каталога.</DialogDescription>
        </DialogHeader>
        <form id="product-form" onSubmit={onSubmit} className="-mx-1 grid flex-1 gap-4 overflow-y-auto px-1 sm:grid-cols-2">
          <Field label="Название *" error={errors.name?.message} className="sm:col-span-2">
            <Input autoFocus {...register("name")} placeholder="Например: Telegram-бот для записи" />
          </Field>
          <Field label="Категория">
            <Controller
              control={control}
              name="category"
              render={({ field }) => <SimpleSelect value={field.value} onChange={field.onChange} options={PRODUCT_CATEGORIES} />}
            />
          </Field>
          <Field label="Сложность внедрения">
            <Controller
              control={control}
              name="complexity"
              render={({ field }) => <SimpleSelect value={field.value} onChange={field.onChange} options={COMPLEXITY} />}
            />
          </Field>
          <Field label="Описание" className="sm:col-span-2">
            <Textarea rows={3} {...register("description")} />
          </Field>
          <Field label="Какую проблему решает" className="sm:col-span-2">
            <Textarea rows={3} {...register("problem_solved")} />
          </Field>
          <Field label="Подходящие ниши" hint="Через запятую" className="sm:col-span-2">
            <Input {...register("niches")} placeholder="Салоны красоты, стоматологии, автосервисы" />
          </Field>
          <Field label="Цена от, ₽" error={errors.price_from?.message}>
            <Input inputMode="decimal" {...register("price_from")} />
          </Field>
          <Field label="Цена до, ₽" error={errors.price_to?.message}>
            <Input inputMode="decimal" {...register("price_to")} />
          </Field>
          <Field label="Ссылка на демо" className="sm:col-span-2">
            <Input {...register("demo_link")} placeholder="https://" />
          </Field>
          <Field label="Комментарии" className="sm:col-span-2">
            <Textarea rows={2} {...register("notes")} />
          </Field>
          <label className="flex items-center gap-3 text-sm text-navy sm:col-span-2">
            <Controller
              control={control}
              name="is_active"
              render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
            />
            Активен (предлагается AI)
          </label>
        </form>
        <DialogFooter>
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Отмена
          </Button>
          <Button type="submit" form="product-form" disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" />} Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
