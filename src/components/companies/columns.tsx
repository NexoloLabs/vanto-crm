"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { ExternalLink } from "lucide-react"
import { PaidBadge, ScoreBadge, StatusBadge } from "@/components/common/badges"
import { DEMO_STATUSES, labelOf } from "@/lib/constants"
import { formatDate, formatMoney, telegramHref, toHref } from "@/lib/format"
import { ADDITIONAL_CONTACTS, companyContactHref, splitContacts } from "@/lib/company-contacts"
import type { Company } from "@/lib/types"

export interface CompanyColumn {
  id: string
  label: string
  width: number
  minWidth?: number
  sort?: (c: Company) => string | number | null
  render: (c: Company, detailsHref: string) => ReactNode
  /** Колонка видна по умолчанию */
  defaultVisible: boolean
}

function Clamp({ text }: { text: string | null }) {
  if (!text) return <span className="text-muted-foreground">—</span>
  return (
    <span className="line-clamp-2 text-[13px] leading-snug" title={text}>
      {text}
    </span>
  )
}

function Plain({ text }: { text: string | null | undefined }) {
  return text ? <span className="truncate">{text}</span> : <span className="text-muted-foreground">—</span>
}

function mapSource(href: string) {
  try {
    const { hostname, pathname } = new URL(href)
    if (/^(?:www\.)?yandex\.(?:ru|com|by|kz)$/.test(hostname) && /^\/maps(?:\/|$)/.test(pathname)) return "yandex"
    if (/^(?:[\w-]+\.)?2gis\.(?:ru|com|kz|uz|kg|ae)$/.test(hostname)) return "gis"
    if (/^(?:www\.)?google\.(?:com|ru)$/.test(hostname) && /^\/maps(?:\/|$)/.test(pathname)) return "google"
    if (/^maps\.google\.(?:com|ru)$/.test(hostname) || hostname === "maps.app.goo.gl" || (hostname === "goo.gl" && pathname.startsWith("/maps/"))) return "google"
  } catch {
    return
  }
}

function CompanyMaps({ company }: { company: Company }) {
  const legacyLinks = (company.website ?? "").split(";").map(toHref).filter((href) => href !== null)
  const googleLink = company.observations?.match(/^Google Maps:[ \t]*(\S+)/m)?.[1]
  const links = [
    { label: "Яндекс", name: "Яндекс Карты", href: toHref(company.yandex_url) ?? legacyLinks.find((href) => mapSource(href) === "yandex") },
    { label: "2ГИС", name: "2ГИС", href: toHref(company.gis_url) ?? legacyLinks.find((href) => mapSource(href) === "gis") },
    { label: "Google", name: "Google Maps", href: toHref(googleLink) ?? legacyLinks.find((href) => mapSource(href) === "google") },
  ].filter((link) => link.href)

  if (!links.length) return <Plain text={null} />

  return (
    <div className="flex flex-wrap gap-1">
      {links.map(({ label, name, href }) => (
        <a
          key={name}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${company.name} — ${name}`}
          className="rounded border border-border bg-card px-1.5 py-0.5 text-xs font-medium text-primary hover:bg-accent hover:underline"
        >
          {label}
        </a>
      ))}
    </div>
  )
}

const demoClass: Record<string, string> = {
  none: "text-muted-foreground",
  in_progress: "text-amber-600 dark:text-amber-400",
  ready: "text-violet-600 dark:text-violet-400",
  sent: "text-blue-600 dark:text-blue-400",
  done: "text-emerald-600 dark:text-emerald-400",
}

const lower = (v: string | null) => (v ? v.toLowerCase() : null)

export const COMPANY_COLUMNS: CompanyColumn[] = [
  { id: "number", label: "ID", width: 64, sort: (c) => c.number, defaultVisible: true, render: (c) => <span className="text-muted-foreground tabular-nums">#{c.number}</span> },
  {
    id: "name",
    label: "Компания",
    width: 220,
    minWidth: 140,
    sort: (c) => lower(c.name),
    defaultVisible: true,
    render: (c, detailsHref) => (
      <Link href={detailsHref} className="block truncate font-semibold text-navy hover:text-primary" title={c.name}>
        {c.name}
        {c.is_demo && <span className="ml-1.5 rounded bg-amber-100 px-1 py-px text-[10px] font-medium text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">демо</span>}
      </Link>
    ),
  },
  { id: "niche", label: "Ниша", width: 150, sort: (c) => lower(c.niche), defaultVisible: true, render: (c) => <Plain text={c.niche} /> },
  { id: "city", label: "Город", width: 120, sort: (c) => lower(c.city), defaultVisible: true, render: (c) => <Plain text={c.city} /> },
  { id: "maps", label: "Карты", width: 190, minWidth: 85, defaultVisible: false, render: (c) => <CompanyMaps company={c} /> },
  {
    id: "website",
    label: "Сайт / карточка",
    width: 170,
    sort: (c) => lower(c.website),
    defaultVisible: false,
    render: (c) => {
      const href = toHref(c.website)
      if (!c.website) return <span className="text-muted-foreground">—</span>
      return href ? (
        <a href={href} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 text-primary hover:underline" onClick={(e) => e.stopPropagation()}>
          <span className="truncate">{c.website.replace(/^https?:\/\/(www\.)?/, "")}</span>
          <ExternalLink className="size-3 shrink-0" />
        </a>
      ) : (
        <Plain text={c.website} />
      )
    },
  },
  { id: "contact", label: "Контакт", width: 150, sort: (c) => lower(c.contact), defaultVisible: true, render: (c) => <Plain text={c.contact} /> },
  {
    id: "telegram",
    label: "Telegram",
    width: 130,
    sort: (c) => lower(c.telegram),
    defaultVisible: false,
    render: (c) => {
      const href = telegramHref(c.telegram)
      if (!c.telegram) return <span className="text-muted-foreground">—</span>
      return href ? (
        <a href={href} target="_blank" rel="noreferrer" className="truncate text-primary hover:underline" onClick={(e) => e.stopPropagation()}>
          {c.telegram}
        </a>
      ) : (
        <Plain text={c.telegram} />
      )
    },
  },
  ...ADDITIONAL_CONTACTS.map(({ key, label }): CompanyColumn => ({
    id: key,
    label,
    width: 165,
    defaultVisible: false,
    sort: (c) => lower(c[key]),
    render: (c) => {
      const values = splitContacts(c[key])
      if (!values.length) return <Plain text={null} />
      return (
        <div className="grid min-w-0 gap-0.5">
          {values.map((value, index) => {
            const href = companyContactHref(key, value)
            return href ? (
              <a key={index} href={href} target="_blank" rel="noreferrer" title={value} className="truncate text-primary hover:underline">
                {value}
              </a>
            ) : <span key={index} className="truncate" title={value}>{value}</span>
          })}
        </div>
      )
    },
  })),
  { id: "decision_maker", label: "Кто принимает решение", width: 170, sort: (c) => lower(c.decision_maker), defaultVisible: false, render: (c) => <Plain text={c.decision_maker} /> },
  { id: "observations", label: "Что заметил", width: 240, sort: (c) => lower(c.observations), defaultVisible: false, render: (c) => <Clamp text={c.observations} /> },
  { id: "proposed_product", label: "Продукт", width: 180, sort: (c) => lower(c.proposed_product), defaultVisible: true, render: (c) => <Plain text={c.proposed_product} /> },
  {
    id: "demo_status",
    label: "Демонстрация",
    width: 130,
    sort: (c) => DEMO_STATUSES.findIndex((d) => d.value === c.demo_status),
    defaultVisible: false,
    render: (c) => <span className={demoClass[c.demo_status]}>{labelOf(DEMO_STATUSES, c.demo_status)}</span>,
  },
  { id: "first_message_date", label: "Первое сообщение", width: 140, sort: (c) => c.first_message_date, defaultVisible: false, render: (c) => formatDate(c.first_message_date) },
  { id: "response", label: "Ответ", width: 220, sort: (c) => lower(c.response), defaultVisible: false, render: (c) => <Clamp text={c.response} /> },
  { id: "follow_up_date", label: "Повторное сообщение", width: 150, sort: (c) => c.follow_up_date, defaultVisible: false, render: (c) => formatDate(c.follow_up_date) },
  { id: "next_step", label: "Следующий шаг", width: 200, sort: (c) => lower(c.next_step), defaultVisible: true, render: (c) => <Clamp text={c.next_step} /> },
  { id: "next_step_date", label: "Дата шага", width: 110, sort: (c) => c.next_step_date, defaultVisible: false, render: (c) => formatDate(c.next_step_date) },
  { id: "status", label: "Статус", width: 170, sort: (c) => c.status, defaultVisible: true, render: (c) => <StatusBadge status={c.status} /> },
  { id: "proposed_price", label: "Цена", width: 120, sort: (c) => c.proposed_price, defaultVisible: true, render: (c) => <span className="tabular-nums">{formatMoney(c.proposed_price)}</span> },
  { id: "paid_status", label: "Оплачено", width: 100, sort: (c) => c.paid_status, defaultVisible: true, render: (c) => <PaidBadge status={c.paid_status} /> },
  { id: "paid_amount", label: "Сумма оплаты", width: 130, sort: (c) => Number(c.paid_amount), defaultVisible: false, render: (c) => <span className="tabular-nums">{formatMoney(c.paid_amount)}</span> },
  { id: "comment", label: "Комментарий", width: 220, sort: (c) => lower(c.comment), defaultVisible: false, render: (c) => <Clamp text={c.comment} /> },
  { id: "ai_score", label: "AI-оценка", width: 100, sort: (c) => c.ai_score, defaultVisible: true, render: (c) => <ScoreBadge score={c.ai_score} /> },
  { id: "created_at", label: "Создано", width: 110, sort: (c) => c.created_at, defaultVisible: false, render: (c) => formatDate(c.created_at) },
  { id: "updated_at", label: "Изменено", width: 110, sort: (c) => c.updated_at, defaultVisible: false, render: (c) => formatDate(c.updated_at) },
]

export const COLUMN_MAP = Object.fromEntries(COMPANY_COLUMNS.map((c) => [c.id, c])) as Record<string, CompanyColumn>

export interface TablePrefs {
  visible: string[]
  widths: Record<string, number>
  pinned: string[]
  sort: { id: string; desc: boolean } | null
  pageSize: number
}

export const DEFAULT_PREFS: TablePrefs = {
  visible: COMPANY_COLUMNS.filter((c) => c.defaultVisible).map((c) => c.id),
  widths: {},
  pinned: ["name"],
  sort: { id: "number", desc: true },
  pageSize: 25,
}
