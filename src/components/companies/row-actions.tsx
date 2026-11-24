"use client"

import Link from "next/link"
import { toast } from "sonner"
import {
  Banknote,
  Copy,
  ExternalLink,
  ListPlus,
  MessageSquareText,
  MoreHorizontal,
  Pencil,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { COMPANY_STATUSES, type CompanyStatus } from "@/lib/constants"
import type { Company } from "@/lib/types"
import { ADDITIONAL_CONTACTS } from "@/lib/company-contacts"

export interface RowActionHandlers {
  onEdit: (c: Company) => void
  onTask: (c: Company) => void
  onPayment: (c: Company) => void
  onStatus: (c: Company, status: CompanyStatus) => void
  onDelete: (c: Company) => void
}

export function contactsText(c: Company) {
  return [
    c.name,
    c.decision_maker && `ЛПР: ${c.decision_maker}`,
    c.contact && `Контакт: ${c.contact}`,
    c.telegram && `Telegram: ${c.telegram}`,
    ...ADDITIONAL_CONTACTS.map(({ key, label }) => c[key] && `${label}: ${c[key]}`),
    c.website && `Сайт: ${c.website}`,
    c.yandex_url && `Яндекс Карты: ${c.yandex_url}`,
    c.gis_url && `2ГИС: ${c.gis_url}`,
    c.city && `Город: ${c.city}`,
  ]
    .filter(Boolean)
    .join("\n")
}

export async function copyContacts(c: Company) {
  try {
    await navigator.clipboard.writeText(contactsText(c))
    toast.success("Контакты скопированы")
  } catch {
    toast.error("Не удалось скопировать — браузер запретил доступ к буферу обмена")
  }
}

export function CompanyRowActions({
  company,
  handlers,
  trigger,
  openHref,
}: {
  company: Company
  handlers: RowActionHandlers
  trigger?: React.ReactElement
  openHref?: string
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          trigger ?? (
            <Button variant="ghost" size="icon-sm" aria-label="Действия">
              <MoreHorizontal />
            </Button>
          )
        }
      />
      <DropdownMenuContent align="end" className="w-60">
        {openHref && (
          <DropdownMenuItem render={<Link href={openHref} />}>
            <ExternalLink /> Открыть карточку
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => handlers.onEdit(company)}>
          <Pencil /> Редактировать
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href={`/ai-analysis?company=${company.id}`} />}>
          <Sparkles /> Запустить AI-анализ
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href={`/templates?company=${company.id}`} />}>
          <MessageSquareText /> Создать сообщение
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handlers.onTask(company)}>
          <ListPlus /> Создать задачу
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Tag /> Изменить статус
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-56">
            <DropdownMenuRadioGroup
              value={company.status}
              onValueChange={(v) => v !== company.status && handlers.onStatus(company, v as CompanyStatus)}
            >
              {COMPANY_STATUSES.map((s) => (
                <DropdownMenuRadioItem key={s.value} value={s.value}>
                  <span className="size-2 rounded-full" style={{ background: s.color }} />
                  {s.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuItem onClick={() => handlers.onPayment(company)}>
          <Banknote /> Зафиксировать оплату
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => copyContacts(company)}>
          <Copy /> Скопировать контакты
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => handlers.onDelete(company)}>
          <Trash2 /> Удалить
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
