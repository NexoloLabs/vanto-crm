"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { TaskFormDialog } from "@/components/tasks/task-form-dialog"
import { STATUS_MAP, type CompanyStatus } from "@/lib/constants"
import { useChangeStatus, useDeleteCompanies } from "@/lib/data/companies"
import type { Company } from "@/lib/types"
import { CompanyFormDialog } from "./company-form-dialog"
import { PaymentDialog } from "./payment-dialog"
import type { RowActionHandlers } from "./row-actions"

/** Диалоги и обработчики быстрых действий над компанией */
export function useCompanyActions(opts: { afterDeleteHref?: string } = {}) {
  const router = useRouter()
  const [edit, setEdit] = useState<{ open: boolean; company: Company | null }>({ open: false, company: null })
  const [task, setTask] = useState<{ open: boolean; company: Company | null }>({ open: false, company: null })
  const [payment, setPayment] = useState<{ open: boolean; company: Company | null }>({ open: false, company: null })
  const [del, setDel] = useState<{ open: boolean; company: Company | null }>({ open: false, company: null })
  const status = useChangeStatus()
  const remove = useDeleteCompanies()

  const handlers: RowActionHandlers = {
    onEdit: (company) => setEdit({ open: true, company }),
    onTask: (company) => setTask({ open: true, company }),
    onPayment: (company) => setPayment({ open: true, company }),
    onStatus: async (company, s: CompanyStatus) => {
      try {
        await status.change([company.id], s)
        toast.success(`Статус: ${STATUS_MAP[s].label}`, { description: company.name })
        if (s === "paid" && company.paid_status === "no") {
          toast.info("Не забудьте зафиксировать оплату", {
            description: "Выручка считается только по записанным платежам",
            action: { label: "Записать", onClick: () => setPayment({ open: true, company }) },
          })
        }
      } catch {
        /* ошибка показана в мутации */
      }
    },
    onDelete: (company) => setDel({ open: true, company }),
  }

  const openCreate = () => setEdit({ open: true, company: null })

  const dialogs = (
    <>
      <CompanyFormDialog
        open={edit.open}
        onOpenChange={(open) => setEdit((s) => ({ ...s, open }))}
        company={edit.company}
        onSaved={(c, wasNew) => {
          if (wasNew) {
            toast.info("Открыть карточку компании?", {
              action: { label: "Открыть", onClick: () => router.push(`/companies/${c.id}`) },
            })
          }
          if (c.next_step && c.next_step !== edit.company?.next_step) {
            toast("Создать задачу из «Следующего шага»?", {
              description: c.next_step,
              duration: 10000,
              action: { label: "Создать", onClick: () => setTask({ open: true, company: c }) },
            })
          }
        }}
      />
      <TaskFormDialog
        open={task.open}
        onOpenChange={(open) => setTask((s) => ({ ...s, open }))}
        defaults={
          task.company
            ? {
                company_id: task.company.id,
                title: task.company.next_step ?? "",
                due_date: task.company.next_step_date ?? task.company.follow_up_date ?? null,
              }
            : undefined
        }
      />
      <PaymentDialog
        open={payment.open}
        onOpenChange={(open) => setPayment((s) => ({ ...s, open }))}
        company={payment.company}
      />
      <ConfirmDialog
        open={del.open}
        onOpenChange={(open) => setDel((s) => ({ ...s, open }))}
        title="Удалить компанию?"
        description={
          <>
            Компания «{del.company?.name}» будет удалена вместе с платежами и AI-анализами. Задачи останутся без привязки.
            Действие нельзя отменить.
          </>
        }
        onConfirm={async () => {
          if (!del.company) return
          try {
            await remove.mutateAsync([del.company.id])
            toast.success("Компания удалена")
            if (opts.afterDeleteHref) router.push(opts.afterDeleteHref)
          } catch (e) {
            toast.error("Не удалось удалить", { description: e instanceof Error ? e.message : undefined })
          }
        }}
      />
    </>
  )

  return { handlers, dialogs, openCreate }
}
