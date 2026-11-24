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
import { Textarea } from "@/components/ui/textarea"
import { Field, FormSection } from "@/components/common/field"
import { SimpleSelect } from "@/components/common/simple-select"
import { PaidBadge } from "@/components/common/badges"
import { COMPANY_STATUSES, DEMO_STATUSES, type CompanyStatus, type DemoStatus } from "@/lib/constants"
import { useSaveCompany } from "@/lib/data/companies"
import { useLibrary } from "@/lib/data/library"
import { formatMoney } from "@/lib/format"
import { ADDITIONAL_CONTACTS } from "@/lib/company-contacts"
import type { Company } from "@/lib/types"

const schema = z.object({
  name: z.string().trim().min(1, "Укажите название компании").max(300),
  niche: z.string().max(300),
  city: z.string().max(200),
  website: z.string().max(1000),
  yandex_url: z.string().max(1000),
  gis_url: z.string().max(1000),
  contact: z.string().max(500),
  telegram: z.string().max(300),
  email: z.string().max(1000),
  vk: z.string().max(2000),
  whatsapp: z.string().max(2000),
  viber: z.string().max(2000),
  max: z.string().max(2000),
  instagram: z.string().max(2000),
  other_socials: z.string().max(2000),
  decision_maker: z.string().max(300),
  observations: z.string().max(10000),
  description: z.string().max(10000),
  proposed_product: z.string().max(500),
  demo_status: z.string(),
  demo_link: z.string().max(1000),
  first_message_date: z.string(),
  response: z.string().max(10000),
  follow_up_date: z.string(),
  next_step: z.string().max(2000),
  next_step_date: z.string(),
  status: z.string(),
  proposed_price: z
    .string()
    .trim()
    .refine((v) => v === "" || (Number.isFinite(Number(v.replace(",", "."))) && Number(v.replace(",", ".")) >= 0), {
      message: "Введите неотрицательное число",
    }),
  comment: z.string().max(10000),
})

export type CompanyFormValues = z.infer<typeof schema>

function toForm(c?: Partial<Company> | null): CompanyFormValues {
  return {
    name: c?.name ?? "",
    niche: c?.niche ?? "",
    city: c?.city ?? "",
    website: c?.website ?? "",
    yandex_url: c?.yandex_url ?? "",
    gis_url: c?.gis_url ?? "",
    contact: c?.contact ?? "",
    telegram: c?.telegram ?? "",
    email: c?.email ?? "",
    vk: c?.vk ?? "",
    whatsapp: c?.whatsapp ?? "",
    viber: c?.viber ?? "",
    max: c?.max ?? "",
    instagram: c?.instagram ?? "",
    other_socials: c?.other_socials ?? "",
    decision_maker: c?.decision_maker ?? "",
    observations: c?.observations ?? "",
    description: c?.description ?? "",
    proposed_product: c?.proposed_product ?? "",
    demo_status: c?.demo_status ?? "none",
    demo_link: c?.demo_link ?? "",
    first_message_date: c?.first_message_date ?? "",
    response: c?.response ?? "",
    follow_up_date: c?.follow_up_date ?? "",
    next_step: c?.next_step ?? "",
    next_step_date: c?.next_step_date ?? "",
    status: c?.status ?? "new",
    proposed_price: c?.proposed_price != null ? String(c.proposed_price) : "",
    comment: c?.comment ?? "",
  }
}

export function CompanyFormDialog({
  open,
  onOpenChange,
  company,
  defaults,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  company?: Company | null
  defaults?: Partial<Company>
  onSaved?: (company: Company, wasNew: boolean) => void
}) {
  const save = useSaveCompany()
  const { data: products = [] } = useLibrary("products")
  const form = useForm<CompanyFormValues>({ resolver: zodResolver(schema), defaultValues: toForm(company ?? defaults) })
  const { register, control, handleSubmit, reset, formState } = form
  const errors = formState.errors

  useEffect(() => {
    if (open) reset(toForm(company ?? defaults))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, company?.id])

  const onSubmit = handleSubmit(async (v) => {
    const price = v.proposed_price.trim() === "" ? null : Number(v.proposed_price.replace(",", "."))
    try {
      const saved = await save.mutateAsync({
        id: company?.id,
        values: {
          ...v,
          status: v.status as CompanyStatus,
          demo_status: v.demo_status as DemoStatus,
          proposed_price: price,
        },
      })
      toast.success(company ? "Компания сохранена" : "Компания добавлена")
      onOpenChange(false)
      onSaved?.(saved, !company)
    } catch (e) {
      toast.error("Не удалось сохранить компанию", { description: e instanceof Error ? e.message : undefined })
    }
  })

  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent className="flex max-h-[92vh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle className="text-lg font-semibold text-navy">
            {company ? `Редактирование: ${company.name}` : "Новая компания"}
          </DialogTitle>
          <DialogDescription>Обязательно только название. Остальные поля можно заполнить позже.</DialogDescription>
        </DialogHeader>

        <form id="company-form" onSubmit={onSubmit} className="flex-1 space-y-7 overflow-y-auto px-6 py-5">
          <FormSection title="Основная информация">
            <Field label="Название компании *" htmlFor="name" error={errors.name?.message} className="sm:col-span-2">
              <Input id="name" autoFocus {...register("name")} placeholder="Например, Студия красоты «Лотос»" />
            </Field>
            <Field label="Ниша" htmlFor="niche">
              <Input id="niche" {...register("niche")} placeholder="Салон красоты, стоматология…" />
            </Field>
            <Field label="Город" htmlFor="city">
              <Input id="city" {...register("city")} />
            </Field>
            <Field label="Сайт" htmlFor="website">
              <Input id="website" {...register("website")} placeholder="https://…" />
            </Field>
            <Field label="Карточка на Яндекс Картах" htmlFor="yandex_url">
              <Input id="yandex_url" {...register("yandex_url")} placeholder="https://yandex.ru/maps/…" />
            </Field>
            <Field label="Карточка в 2ГИС" htmlFor="gis_url">
              <Input id="gis_url" {...register("gis_url")} placeholder="https://2gis.ru/…" />
            </Field>
            <Field label="Описание бизнеса" htmlFor="description" className="sm:col-span-2">
              <Textarea id="description" rows={2} {...register("description")} />
            </Field>
          </FormSection>

          <FormSection title="Контакты">
            <Field label="Контакт (телефон, email)" htmlFor="contact">
              <Input id="contact" {...register("contact")} />
            </Field>
            <Field label="Telegram" htmlFor="telegram">
              <Input id="telegram" {...register("telegram")} placeholder="@username" />
            </Field>
            {ADDITIONAL_CONTACTS.map(({ key, label }) => (
              <Field key={key} label={label} htmlFor={key} error={errors[key]?.message}>
                <Input id={key} {...register(key)} />
              </Field>
            ))}
            <Field label="Кто принимает решение" htmlFor="decision_maker" className="sm:col-span-2">
              <Input id="decision_maker" {...register("decision_maker")} placeholder="Имя, должность" />
            </Field>
          </FormSection>

          <FormSection title="Анализ и предложение">
            <Field label="Что заметил" htmlFor="observations" className="sm:col-span-2">
              <Textarea id="observations" rows={3} {...register("observations")} placeholder="Слабые места, проблемы, возможности" />
            </Field>
            <Field label="Что предлагаю" htmlFor="proposed_product" hint="Можно выбрать из каталога или ввести своё">
              <Input id="proposed_product" list="vanto-products" {...register("proposed_product")} />
              <datalist id="vanto-products">
                {products.map((p) => (
                  <option key={p.id} value={p.name} />
                ))}
              </datalist>
            </Field>
            <Field label="Предложенная цена, ₽" htmlFor="proposed_price" error={errors.proposed_price?.message}>
              <Input id="proposed_price" inputMode="decimal" {...register("proposed_price")} placeholder="0" />
            </Field>
          </FormSection>

          <FormSection title="Демонстрация">
            <Field label="Статус демо">
              <Controller
                control={control}
                name="demo_status"
                render={({ field }) => <SimpleSelect value={field.value} onChange={field.onChange} options={DEMO_STATUSES} />}
              />
            </Field>
            <Field label="Ссылка на демо" htmlFor="demo_link">
              <Input id="demo_link" {...register("demo_link")} placeholder="https://…" />
            </Field>
          </FormSection>

          <FormSection title="Коммуникация">
            <Field label="Статус">
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <SimpleSelect value={field.value} onChange={field.onChange} options={COMPANY_STATUSES} />
                )}
              />
            </Field>
            <Field label="Дата первого сообщения" htmlFor="first_message_date">
              <Input id="first_message_date" type="date" {...register("first_message_date")} />
            </Field>
            <Field label="Дата повторного сообщения" htmlFor="follow_up_date">
              <Input id="follow_up_date" type="date" {...register("follow_up_date")} />
            </Field>
            <Field label="Дата следующего шага" htmlFor="next_step_date">
              <Input id="next_step_date" type="date" {...register("next_step_date")} />
            </Field>
            <Field label="Следующий шаг" htmlFor="next_step" className="sm:col-span-2">
              <Input id="next_step" {...register("next_step")} placeholder="Например: отправить демо в четверг" />
            </Field>
            <Field label="Ответ клиента" htmlFor="response" className="sm:col-span-2">
              <Textarea id="response" rows={2} {...register("response")} />
            </Field>
          </FormSection>

          <FormSection title="Оплата и комментарии">
            <Field label="Оплачено" hint="Рассчитывается автоматически по записанным платежам">
              <div className="flex h-9 items-center gap-2 rounded-lg border bg-muted/40 px-3 text-sm">
                <PaidBadge status={company?.paid_status ?? "no"} />
                <span className="text-muted-foreground">{formatMoney(company?.paid_amount ?? 0)}</span>
              </div>
            </Field>
            <div className="hidden sm:block" />
            <Field label="Комментарий" htmlFor="comment" className="sm:col-span-2">
              <Textarea id="comment" rows={3} {...register("comment")} />
            </Field>
          </FormSection>
        </form>

        <DialogFooter className="mx-0 mb-0 px-6 py-4">
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Отмена
          </Button>
          <Button type="submit" form="company-form" disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" />}
            {company ? "Сохранить" : "Добавить компанию"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
