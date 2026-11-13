import { NextResponse } from "next/server"
import { z } from "zod"
import {
  aiErrorResponse,
  aiRequestContext,
  companyBrief,
  loadAISettings,
  loadCompany,
  loadProducts,
  nowRu,
  productsBrief,
} from "@/lib/ai/context"
import { AIError, chatJSON } from "@/lib/ai/openai"
import { fetchWebsite, webSearch, type WebSource } from "@/lib/ai/web"
import type { BusinessAnalysisResult } from "@/lib/types"

export const maxDuration = 120

const bodySchema = z.object({
  companyId: z.uuid(),
  webSearch: z.boolean().optional(),
  extra: z.string().max(4000).optional(),
})

const SYSTEM = `Ты — опытный бизнес-аналитик и консультант по автоматизации малого бизнеса в России.
Твоя задача — подготовить честный и практичный анализ бизнеса для менеджера, который продаёт цифровые решения (калькуляторы, формы заявок, онлайн-запись, Telegram-ботов, AI-ассистентов, автоматизацию, CRM, интеграции, лендинги).

Жёсткие правила:
1. Никогда не выдумывай факты о компании. Фактом считается только то, что явно есть во входных данных (поля CRM, текст сайта, результаты поиска).
2. Чётко разделяй: facts (подтверждённые данными), assumptions (предположения на основе типичного бизнеса ниши), to_verify (что нужно уточнить у клиента).
3. У каждой проблемы укажи evidence_type: "fact", "assumption" или "needs_verification", и в evidence — на чём основан вывод.
4. Сначала подбирай решения из каталога продуктов (укажи catalog_product_id из каталога, is_new_product=false). Если подходящего продукта нет — предложи новый продукт с catalog_product_id=null и is_new_product=true.
5. Стоимость указывай реалистично в рублях, диапазоном. Если в каталоге есть цена — опирайся на неё.
6. Если данных мало — так и напиши в data_limitations и сделай меньше выводов, а не больше.
7. Пиши по-русски, конкретно, без воды и маркетинговых штампов.

Ответ — строго JSON-объект со схемой:
{
  "summary": string,                       // 1. Краткое описание бизнеса
  "services": string[],                    // 2. Основные услуги
  "target_audience": string,               // 3. Целевая аудитория
  "facts": string[], "assumptions": string[], "to_verify": string[],
  "problems": [{ "title": string, "description": string, "evidence": string, "evidence_type": "fact"|"assumption"|"needs_verification", "impact": string }],  // 4. Проблемы
  "customer_journey_gaps": string[],       // 5. Слабые места пути клиента
  "automation_opportunities": string[],    // 6. Возможности автоматизации
  "time_and_lead_losses": string[],        // 7. Где теряются время и заявки
  "solutions": [{ "name": string, "problem": string, "why_important": string, "how_it_works": string, "business_value": string, "complexity": "low"|"medium"|"high", "estimated_cost": string, "priority": "high"|"medium"|"low", "sales_arguments": string[], "catalog_product_id": string|null, "is_new_product": boolean }],  // 8. Решения
  "implementation_scenarios": string[],    // 9. Сценарии внедрения
  "overall_complexity": string,            // 10. Сложность
  "estimated_total_cost": string,          // 11. Примерная стоимость
  "expected_benefits": string[],           // 12. Ожидаемая польза
  "sales_arguments": string[],             // 13. Аргументы для продажи
  "conversation_starters": string[],       // 14. С чего начать разговор с клиентом
  "data_limitations": string
}`

export async function POST(request: Request) {
  try {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) throw new AIError("Неверный запрос", 400)
    const { supabase, user } = await aiRequestContext()
    const [company, products, settings] = await Promise.all([
      loadCompany(supabase, parsed.data.companyId),
      loadProducts(supabase),
      loadAISettings(supabase),
    ])

    const sources: WebSource[] = []
    const site = await fetchWebsite(company.website)
    if (site.source) sources.push(site.source)

    let searchText = ""
    const wantSearch = parsed.data.webSearch ?? settings.useWebSearch
    if (wantSearch) {
      const q = [company.name, company.city, company.niche].filter(Boolean).join(" ")
      const s = await webSearch(q)
      sources.push(...s.sources)
      searchText = s.text
    }

    const userPrompt = `Дата: ${nowRu()}

## Данные компании из CRM
${companyBrief(company)}

## Текст сайта компании
${site.text ? site.text : "Сайт не загружен или недоступен — опирайся только на данные CRM."}

## Результаты веб-поиска
${searchText || (wantSearch ? "Веб-поиск не подключён или ничего не нашёл." : "Веб-поиск отключён.")}

## Каталог продуктов (используй в первую очередь)
${productsBrief(products)}
${parsed.data.extra ? `\n## Дополнительные указания менеджера\n${parsed.data.extra}` : ""}
${settings.extra ? `\n## Общие указания из настроек CRM\n${settings.extra}` : ""}

Подготовь анализ по схеме.`

    const { data, raw, model } = await chatJSON<BusinessAnalysisResult>({
      system: SYSTEM,
      user: userPrompt,
      temperature: settings.temperature,
      maxTokens: 6000,
    })

    // Проверяем, что ссылки на каталог реальные
    const ids = new Set(products.map((p) => p.id))
    data.solutions = (Array.isArray(data.solutions) ? data.solutions : []).map((s) => {
      const valid = s.catalog_product_id && ids.has(s.catalog_product_id)
      return { ...s, catalog_product_id: valid ? s.catalog_product_id : null, is_new_product: !valid }
    })

    const { data: saved, error } = await supabase
      .from("business_analyses")
      .insert({
        company_id: company.id,
        kind: "business_analysis",
        title: `AI-анализ: ${company.name}`,
        input: { web_search: wantSearch, site_loaded: Boolean(site.text), extra: parsed.data.extra ?? null, by: user.email },
        result: data,
        raw_text: raw,
        sources,
        model,
      })
      .select()
      .single()
    if (error) throw new AIError(`Анализ получен, но не сохранён: ${error.message}`, 500)

    return NextResponse.json({ analysis: saved })
  } catch (e) {
    return aiErrorResponse(e)
  }
}
