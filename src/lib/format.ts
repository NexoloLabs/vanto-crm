import { format, formatDistanceToNow, isValid, parseISO } from "date-fns"
import { ru } from "date-fns/locale"

const moneyFmt = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 })

export function formatMoney(value: number | string | null | undefined, empty = "—") {
  if (value === null || value === undefined || value === "") return empty
  const n = typeof value === "string" ? Number(value) : value
  if (!Number.isFinite(n)) return empty
  return `${moneyFmt.format(n)} ₽`
}

export function formatNumber(value: number) {
  return moneyFmt.format(value)
}

function toDate(value: string | Date | null | undefined) {
  if (!value) return null
  const d = typeof value === "string" ? parseISO(value) : value
  return isValid(d) ? d : null
}

export function formatDate(value: string | Date | null | undefined, empty = "—") {
  const d = toDate(value)
  return d ? format(d, "dd.MM.yyyy") : empty
}

export function formatDateTime(value: string | Date | null | undefined, empty = "—") {
  const d = toDate(value)
  return d ? format(d, "dd.MM.yyyy, HH:mm") : empty
}

export function formatRelative(value: string | Date | null | undefined) {
  const d = toDate(value)
  return d ? formatDistanceToNow(d, { addSuffix: true, locale: ru }) : "—"
}

export function formatLongDate(value: Date = new Date()) {
  const s = format(value, "EEEE, d MMMM yyyy", { locale: ru })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Дата в формате YYYY-MM-DD в локальном часовом поясе */
export function toISODate(d: Date) {
  return format(d, "yyyy-MM-dd")
}

export function todayISO() {
  return toISODate(new Date())
}

export function initials(name: string | null | undefined) {
  if (!name) return "?"
  return name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("")
}

/** Делает из «example.com», «@nick» или «t.me/nick» корректную ссылку */
export function toHref(value: string | null | undefined): string | null {
  if (!value) return null
  const v = value.trim()
  if (/^https?:\/\//i.test(v)) return v
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(v)) return `https://${v}`
  return null
}

export function telegramHref(value: string | null | undefined): string | null {
  if (!value) return null
  const v = value.trim()
  if (/^https?:\/\//i.test(v)) return v
  const m = v.match(/^@?([A-Za-z0-9_]{4,})$/)
  return m ? `https://t.me/${m[1]}` : null
}

export function contactHref(value: string | null | undefined): string | null {
  if (!value) return null
  const v = value.trim()
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return `mailto:${v}`
  const digits = v.replace(/[^\d+]/g, "")
  if (digits.replace(/\D/g, "").length >= 10) return `tel:${digits}`
  return null
}
