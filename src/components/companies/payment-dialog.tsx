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
import { Field } from "@/components/common/field"
import { SimpleSelect } from "@/components/common/simple-select"
import { PAYMENT_METHODS } from "@/lib/constants"
import { useAddPayment } from "@/lib/data/companies"
import { formatMoney, todayISO } from "@/lib/format"
import type { Company } from "@/lib/types"

const schema = z.object({
  amount: z
    .string()
    .trim()
    .refine((v) => Number(v.replace(",", ".")) > 0, { message: "Сумма должна быть больше нуля" }),
  paid_at: z.string().min(1, "Укажите дату оплаты"),
  method: z.string(),
  comment: z.string().max(2000),
})
type Values = z.infer<typeof schema>

const METHOD_OPTIONS = PAYMENT_METHODS.map((m) => ({ value: m, label: m }))

export function PaymentDialog({
  open,
  onOpenChange,
  company,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  company: Company | null
}) {
  const add = useAddPayment()
  const rest = company?.proposed_price ? Math.max(0, Number(company.proposed_price) - Number(company.paid_amount)) : 0
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { amount: "", paid_at: todayISO(), method: "Перевод", comment: "" },
  })
  const { register, control, handleSubmit, reset, formState } = form

  useEffect(() => {
    if (open) reset({ amount: rest > 0 ? String(rest) : "", paid_at: todayISO(), method: "Перевод", comment: "" })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, company?.id])

  const onSubmit = handleSubmit(async (v) => {
    if (!company) return
    try {
      await add.mutateAsync({
        company_id: company.id,
        amount: Number(v.amount.replace(",", ".")),
        paid_at: v.paid_at,
        method: v.method || null,
        comment: v.comment || null,
      })
      toast.success("Оплата зафиксирована")
      onOpenChange(false)
    } catch (e) {
      toast.error("Не удалось сохранить оплату", { description: e instanceof Error ? e.message : undefined })
    }
  })

  return (
    <Dialog open={open} onOpenChange={(o) => !add.isPending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-navy">Зафиксировать оплату</DialogTitle>
          <DialogDescription>
            {company?.name}
            {company?.proposed_price ? (
              <>
                {" "}
                · цена {formatMoney(company.proposed_price)}, оплачено {formatMoney(company.paid_amount)}
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>
        <form id="payment-form" onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Сумма, ₽ *" htmlFor="amount" error={formState.errors.amount?.message}>
            <Input id="amount" inputMode="decimal" autoFocus {...register("amount")} />
          </Field>
          <Field label="Дата оплаты *" htmlFor="paid_at" error={formState.errors.paid_at?.message}>
            <Input id="paid_at" type="date" {...register("paid_at")} />
          </Field>
          <Field label="Способ оплаты" className="sm:col-span-2">
            <Controller
              control={control}
              name="method"
              render={({ field }) => (
                <SimpleSelect value={field.value} onChange={field.onChange} options={METHOD_OPTIONS} allowEmpty />
              )}
            />
          </Field>
          <Field label="Комментарий" htmlFor="pay-comment" className="sm:col-span-2">
            <Textarea id="pay-comment" rows={2} {...register("comment")} />
          </Field>
          <p className="text-xs text-muted-foreground sm:col-span-2">
            Можно вносить частичные оплаты — статус «Оплачено» пересчитается автоматически. В выручку попадают только
            зафиксированные платежи.
          </p>
        </form>
        <DialogFooter>
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)} disabled={add.isPending}>
            Отмена
          </Button>
          <Button type="submit" form="payment-form" disabled={add.isPending}>
            {add.isPending && <Loader2 className="animate-spin" />}
            Сохранить оплату
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
