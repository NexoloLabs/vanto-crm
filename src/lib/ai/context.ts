import "server-only"
import { NextResponse } from "next/server"
import { getApiUser } from "@/lib/auth"
import { createClient } from "@/lib/supabase/server"
import type { Company, Product } from "@/lib/types"
import { COMPANY_STATUSES, DEMO_STATUSES, labelOf } from "@/lib/constants"
import { AIError } from "./openai"

export async function aiRequestContext() {
  const user = await getApiUser()
  if (!user) throw new AIError("Требуется вход в CRM", 401)
  const supabase = await createClient()
  return { user, supabase }
}

type SB = Awaited<ReturnType<typeof createClient>>

export async function loadCompany(supabase: SB, id: string) {
  const { data, error } = await supabase.from("companies").select("*").eq("id", id).maybeSingle()
  if (error) throw new AIError(error.message, 500)
  if (!data) throw new AIError("Компания не найдена", 404)
  return data as Company
}

export async function loadProducts(supabase: SB) {
  const { data } = await supabase.from("products").select("*").eq("is_active", true).order("name")
  return (data ?? []) as Product[]
}

export async function loadAISettings(supabase: SB) {
  const { data } = await supabase.from("app_settings").select("value").eq("key", "ai").maybeSingle()
  const v = (data?.value ?? {}) as { temperature?: number; use_web_search?: boolean; extra_instructions?: string }
  return {
    temperature: typeof v.temperature === "number" ? Math.min(1.2, Math.max(0, v.temperature)) : 0.4,
    useWebSearch: v.use_web_search !== false,
    extra: v.extra_instructions?.trim() || "",
  }
}

export function companyBrief(c: Company) {
  const lines: [string, unknown][] = [
    ["Название", c.name],
    ["Ниша", c.niche],
    ["Город", c.city],
    ["Сайт / карточка", c.website],
    ["Описание бизнеса", c.description],
    ["Контакт", c.contact],
    ["Telegram", c.telegram],
    ["Кто принимает решение", c.decision_maker],
    ["Что заметил менеджер (наблюдения)", c.observations],
    ["Какой продукт планируется предложить", c.proposed_product],
    ["Персональная демонстрация", labelOf(DEMO_STATUSES, c.demo_status)],
    ["Ссылка на демо", c.demo_link],
    ["Дата первого сообщения", c.first_message_date],
    ["Ответ клиента", c.response],
    ["Дата повторного сообщения", c.follow_up_date],
    ["Следующий шаг", c.next_step],
    ["Статус в воронке", labelOf(COMPANY_STATUSES, c.status)],
    ["Предложенная цена, ₽", c.proposed_price],
    ["Оплачено, ₽", c.paid_amount],
    ["Комментарий", c.comment],
  ]
  return lines
    .filter(([, v]) => v !== null && v !== undefined && v !== "" && v !== "-")
    .map(([k, v]) => `- ${k}: ${v}`)
    .join("\n")
}

export function productsBrief(products: Product[]) {
  if (products.length === 0) return "Каталог продуктов пуст."
  return products
    .map((p) => {
      const price =
        p.price_from != null || p.price_to != null
          ? `${p.price_from ?? "?"}–${p.price_to ?? "?"} ₽`
          : "цена не указана"
      return `- id=${p.id} | ${p.name} (${p.category}) | решает: ${p.problem_solved ?? "—"} | ниши: ${p.niches.join(", ") || "—"} | ${price} | сложность: ${p.complexity}${p.description ? ` | ${p.description}` : ""}`
    })
    .join("\n")
}

export function aiErrorResponse(e: unknown) {
  if (e instanceof AIError) return NextResponse.json({ error: e.message }, { status: e.status })
  console.error("[ai]", e)
  return NextResponse.json({ error: e instanceof Error ? e.message : "Неизвестная ошибка" }, { status: 500 })
}

export function nowRu() {
  return new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })
}
