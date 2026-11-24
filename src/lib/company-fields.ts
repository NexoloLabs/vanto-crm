import { COMPANY_STATUSES, DEMO_STATUSES, PAID_STATUSES, labelOf } from "./constants"
import type { Company } from "./types"
import { ADDITIONAL_CONTACTS } from "./company-contacts"

export type FieldType = "text" | "longtext" | "date" | "money" | "status" | "demo" | "paid" | "number"

export interface CompanyField {
  key: keyof Company
  label: string
  type: FieldType
  /** Можно ли импортировать в это поле */
  importable: boolean
  /** Синонимы заголовков для автосопоставления при импорте */
  aliases: string[]
}

/** 20 полей исходной таблицы (+ AI-оценка) в порядке отображения */
export const COMPANY_FIELDS: CompanyField[] = [
  { key: "number", label: "ID", type: "number", importable: false, aliases: ["id", "№", "номер", "#"] },
  { key: "name", label: "Компания", type: "text", importable: true, aliases: ["компания", "название", "company", "name", "наименование"] },
  { key: "niche", label: "Ниша", type: "text", importable: true, aliases: ["ниша", "сфера", "niche", "категория", "отрасль"] },
  { key: "city", label: "Город", type: "text", importable: true, aliases: ["город", "city", "населенный пункт", "населённый пункт"] },
  { key: "website", label: "Сайт или карточка", type: "text", importable: true, aliases: ["сайт", "сайт или карточка на карте", "карточка", "website", "url", "ссылка"] },
  { key: "contact", label: "Контакт", type: "text", importable: true, aliases: ["контакт", "телефон", "contact", "phone"] },
  { key: "telegram", label: "Telegram", type: "text", importable: true, aliases: ["telegram", "телеграм", "тг", "tg"] },
  ...ADDITIONAL_CONTACTS.map(({ key, label }): CompanyField => ({
    key, label, type: "text", importable: true,
    aliases: key === "email" ? ["email", "e-mail", "почта"] : [label.toLowerCase(), key],
  })),
  { key: "decision_maker", label: "Кто принимает решение", type: "text", importable: true, aliases: ["кто принимает решение", "лпр", "decision maker", "руководитель", "контактное лицо"] },
  { key: "observations", label: "Что заметил", type: "longtext", importable: true, aliases: ["что заметил", "наблюдения", "заметки", "observations", "проблемы"] },
  { key: "proposed_product", label: "Какой продукт предложить", type: "text", importable: true, aliases: ["какой продукт предложить", "продукт", "предложение", "что предлагаю", "product"] },
  { key: "demo_status", label: "Персональная демонстрация", type: "demo", importable: true, aliases: ["персональная демонстрация", "демонстрация", "демо", "demo"] },
  { key: "first_message_date", label: "Дата первого сообщения", type: "date", importable: true, aliases: ["дата первого сообщения", "первое сообщение", "first message"] },
  { key: "response", label: "Ответ", type: "longtext", importable: true, aliases: ["ответ", "response", "ответ клиента"] },
  { key: "follow_up_date", label: "Дата повторного сообщения", type: "date", importable: true, aliases: ["дата повторного сообщения", "повторное сообщение", "follow up", "фоллоуап"] },
  { key: "next_step", label: "Следующий шаг", type: "text", importable: true, aliases: ["следующий шаг", "next step", "дальнейшие действия"] },
  { key: "status", label: "Статус", type: "status", importable: true, aliases: ["статус", "status", "этап"] },
  { key: "proposed_price", label: "Предложенная цена", type: "money", importable: true, aliases: ["предложенная цена", "цена", "стоимость", "price", "сумма предложения"] },
  { key: "paid_status", label: "Оплачено", type: "paid", importable: false, aliases: ["оплачено", "paid"] },
  { key: "paid_amount", label: "Сумма оплаты", type: "money", importable: false, aliases: ["сумма оплаты", "оплата", "оплачено сумма"] },
  { key: "comment", label: "Комментарий", type: "longtext", importable: true, aliases: ["комментарий", "comment", "примечание", "заметка"] },
  { key: "demo_link", label: "Ссылка на демо", type: "text", importable: true, aliases: ["ссылка на демо", "demo link", "демо ссылка"] },
  { key: "next_step_date", label: "Дата следующего шага", type: "date", importable: true, aliases: ["дата следующего шага"] },
  { key: "description", label: "Описание бизнеса", type: "longtext", importable: true, aliases: ["описание", "описание бизнеса", "description"] },
  { key: "ai_score", label: "AI-оценка", type: "number", importable: false, aliases: ["ai-оценка", "оценка", "score"] },
  { key: "created_at", label: "Создано", type: "date", importable: false, aliases: [] },
]

export const FIELD_MAP = Object.fromEntries(COMPANY_FIELDS.map((f) => [f.key, f])) as Record<string, CompanyField>

/** Значение поля в человекочитаемом виде (экспорт, копирование) */
export function displayValue(c: Company, f: CompanyField): string {
  const v = c[f.key]
  if (v === null || v === undefined || v === "") return ""
  switch (f.type) {
    case "status":
      return labelOf(COMPANY_STATUSES, v as string)
    case "demo":
      return labelOf(DEMO_STATUSES, v as string)
    case "paid":
      return labelOf(PAID_STATUSES, v as string)
    case "date": {
      const s = String(v).slice(0, 10)
      const [y, m, d] = s.split("-")
      return y && m && d ? `${d}.${m}.${y}` : s
    }
    default:
      return String(v)
  }
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/g, " ").trim()

export function guessField(header: string): keyof Company | "" {
  const h = norm(header)
  if (!h) return ""
  for (const f of COMPANY_FIELDS) {
    if (!f.importable) continue
    if (norm(f.label) === h || f.aliases.some((a) => norm(a) === h)) return f.key
  }
  for (const f of COMPANY_FIELDS) {
    if (!f.importable) continue
    if (f.aliases.some((a) => norm(a).length > 3 && h.includes(norm(a)))) return f.key
  }
  return ""
}

function matchOption(list: readonly { value: string; label: string }[], raw: string) {
  const r = norm(raw)
  return list.find((o) => norm(o.label) === r || o.value === raw.trim().toLowerCase())?.value
}

/** Разбор даты из Excel/CSV: 31.12.2025, 2025-12-31, серийный номер Excel */
export function parseDateValue(raw: unknown): string | null | "invalid" {
  if (raw === null || raw === undefined || raw === "") return null
  if (raw instanceof Date) return isNaN(raw.getTime()) ? "invalid" : raw.toISOString().slice(0, 10)
  if (typeof raw === "number") {
    if (raw > 20000 && raw < 80000) {
      const d = new Date(Math.round((raw - 25569) * 86400 * 1000))
      return d.toISOString().slice(0, 10)
    }
    return "invalid"
  }
  const s = String(raw).trim()
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return `${m[1]}-${m[2]!.padStart(2, "0")}-${m[3]!.padStart(2, "0")}`
  m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{2,4})$/)
  if (m) {
    const y = m[3]!.length === 2 ? `20${m[3]}` : m[3]
    const mm = Number(m[2])
    const dd = Number(m[1])
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return "invalid"
    return `${y}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`
  }
  return "invalid"
}

export function parseMoneyValue(raw: unknown): number | null | "invalid" {
  if (raw === null || raw === undefined || raw === "") return null
  if (typeof raw === "number") return raw >= 0 ? raw : "invalid"
  const s = String(raw).replace(/[\s\u00a0₽рубRUB]/gi, "").replace(",", ".")
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) && n >= 0 ? n : "invalid"
}

/** Преобразование сырого значения ячейки в значение поля; ошибки возвращаются строкой */
export function parseFieldValue(f: CompanyField, raw: unknown): { value: unknown; error?: string } {
  const str = raw === null || raw === undefined ? "" : String(raw).trim()
  switch (f.type) {
    case "date": {
      const d = parseDateValue(raw)
      return d === "invalid" ? { value: null, error: `${f.label}: неверная дата «${str}»` } : { value: d }
    }
    case "money":
    case "number": {
      const n = parseMoneyValue(raw)
      return n === "invalid" ? { value: null, error: `${f.label}: не число «${str}»` } : { value: n }
    }
    case "status": {
      if (!str) return { value: undefined }
      const v = matchOption(COMPANY_STATUSES, str)
      return v ? { value: v } : { value: undefined, error: `Неизвестный статус «${str}» — будет «Новые»` }
    }
    case "demo": {
      if (!str) return { value: undefined }
      const v = matchOption(DEMO_STATUSES, str)
      if (v) return { value: v }
      if (/^(да|yes|есть|\+)$/i.test(str)) return { value: "ready" }
      if (/^(нет|no|-)$/i.test(str)) return { value: "none" }
      return { value: undefined, error: `Неизвестный статус демо «${str}»` }
    }
    default:
      return { value: str === "" ? null : str }
  }
}
