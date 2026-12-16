import { AWAITING_STATUSES, IN_WORK_STATUSES, type CompanyStatus } from "@/lib/constants"
import type { Company } from "@/lib/types"
import { ADDITIONAL_CONTACTS } from "@/lib/company-contacts"

export interface CompanyFilters {
  q: string
  statuses: CompanyStatus[]
  /** Быстрые срезы с главной */
  preset: "" | "in_work" | "awaiting" | "demo_done" | "paid"
  niches: string[]
  cities: string[]
  demo: string
  paid: string
  score: "" | "very_high" | "high" | "medium" | "low" | "none"
  demoOnly: boolean
}

export const EMPTY_FILTERS: CompanyFilters = {
  q: "",
  statuses: [],
  preset: "",
  niches: [],
  cities: [],
  demo: "",
  paid: "",
  score: "",
  demoOnly: false,
}

export const PRESET_LABELS: Record<Exclude<CompanyFilters["preset"], "">, string> = {
  in_work: "В работе",
  awaiting: "Ожидают ответа",
  demo_done: "Демонстрации проведены",
  paid: "Оплаченные заказы",
}

export function filtersFromParams(sp: URLSearchParams): CompanyFilters {
  const f: CompanyFilters = { ...EMPTY_FILTERS }
  const status = sp.get("status")
  if (status) f.statuses = status.split(",") as CompanyStatus[]
  const preset = sp.get("filter")
  if (preset && preset in PRESET_LABELS) f.preset = preset as CompanyFilters["preset"]
  f.q = sp.get("q") ?? ""
  f.niches = [...new Set(sp.getAll("niche").filter(Boolean))]
  f.cities = [...new Set(sp.getAll("city").filter(Boolean))]
  f.demo = sp.get("demo") ?? ""
  f.paid = sp.get("paid") ?? ""
  const score = sp.get("score")
  if (score) f.score = score as CompanyFilters["score"]
  f.demoOnly = sp.get("demoOnly") === "1"
  return f
}

export function writeFilters(params: URLSearchParams, filters: CompanyFilters) {
  for (const [key, list] of [["niche", filters.niches], ["city", filters.cities]] as const) {
    params.delete(key)
    for (const value of list) params.append(key, value)
  }
  const values = {
    q: filters.q,
    status: filters.statuses.join(","),
    filter: filters.preset,
    demo: filters.demo,
    paid: filters.paid,
    score: filters.score,
    demoOnly: filters.demoOnly ? "1" : "",
  }
  for (const [key, value] of Object.entries(values)) {
    if (value) params.set(key, value)
    else params.delete(key)
  }
}

export function activeFilterCount(f: CompanyFilters) {
  return (
    (f.statuses.length ? 1 : 0) +
    (f.preset ? 1 : 0) +
    (f.niches.length ? 1 : 0) +
    (f.cities.length ? 1 : 0) +
    (f.demo ? 1 : 0) +
    (f.paid ? 1 : 0) +
    (f.score ? 1 : 0) +
    (f.demoOnly ? 1 : 0)
  )
}

function scoreBucket(score: number | null) {
  if (score == null) return "none"
  if (score >= 90) return "very_high"
  if (score >= 70) return "high"
  if (score >= 40) return "medium"
  return "low"
}

export function matchesPreset(c: Company, preset: CompanyFilters["preset"]) {
  switch (preset) {
    case "in_work":
      return IN_WORK_STATUSES.includes(c.status)
    case "awaiting":
      return AWAITING_STATUSES.includes(c.status)
    case "demo_done":
      return c.demo_status === "done" || c.demo_status === "sent"
    case "paid":
      return c.paid_status !== "no"
    default:
      return true
  }
}

export function applyFilters(list: Company[], f: CompanyFilters) {
  const q = f.q.trim().toLowerCase()
  return list.filter((c) => {
    if (f.statuses.length && !f.statuses.includes(c.status)) return false
    if (!matchesPreset(c, f.preset)) return false
    if (f.niches.length && !f.niches.includes(c.niche ?? "")) return false
    if (f.cities.length && !f.cities.includes(c.city ?? "")) return false
    if (f.demo && c.demo_status !== f.demo) return false
    if (f.paid && c.paid_status !== f.paid) return false
    if (f.score && scoreBucket(c.ai_score) !== f.score) return false
    if (f.demoOnly && !c.is_demo) return false
    if (q) {
      const hay = [
        String(c.number),
        c.name,
        c.niche,
        c.city,
        c.website,
        c.contact,
        c.telegram,
        ...ADDITIONAL_CONTACTS.map(({ key }) => c[key]),
        c.decision_maker,
        c.observations,
        c.proposed_product,
        c.response,
        c.next_step,
        c.comment,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
}

export function uniqueValues(list: Company[], key: "niche" | "city") {
  return Array.from(new Set(list.map((c) => c[key]).filter((v): v is string => Boolean(v)))).sort((a, b) =>
    a.localeCompare(b, "ru")
  )
}
