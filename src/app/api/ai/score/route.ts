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
import { scoreCategory } from "@/lib/constants"
import type { BusinessAnalysisResult, LeadScoreData } from "@/lib/types"

export const maxDuration = 90

const bodySchema = z.object({ companyId: z.uuid() })

const SYSTEM = `Ты — опытный руководитель отдела продаж. Оцени перспективность лида (компании) для продажи цифровых решений и автоматизации по шкале 0–100.

Критерии: насколько явны проблемы, которые решают наши продукты; наличие контакта и ЛПР; реакция клиента и стадия воронки; платёжеспособность ниши; соответствие каталогу продуктов; полнота данных.
Шкала: 90–100 — очень высокий приоритет, 70–89 — высокий, 40–69 — средний, 0–39 — низкий.
Не выдумывай факты. Если данных мало — снижай уверенность и укажи это в рисках и в том, как улучшить оценку.

Ответ — строго JSON:
{ "score": number, "explanation": string, "positives": string[], "risks": string[], "improvements": string[] }
improvements — конкретные действия, которые повысят шанс сделки. Пиши по-русски.`

export async function POST(request: Request) {
  try {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) throw new AIError("Неверный запрос", 400)
    const { supabase } = await aiRequestContext()
    const [company, products, settings] = await Promise.all([
      loadCompany(supabase, parsed.data.companyId),
      loadProducts(supabase),
      loadAISettings(supabase),
    ])

    const { data: last } = await supabase
      .from("business_analyses")
      .select("result")
      .eq("company_id", company.id)
      .eq("kind", "business_analysis")
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle()
    const analysis = last?.result as BusinessAnalysisResult | undefined
    const analysisBrief = analysis
      ? `Краткое описание: ${analysis.summary}\nПроблемы: ${(analysis.problems ?? []).map((p) => `${p.title} (${p.evidence_type})`).join("; ")}\nРешения: ${(analysis.solutions ?? []).map((s) => s.name).join("; ")}`
      : "AI-анализ бизнеса ещё не проводился."

    const { data, raw, model } = await chatJSON<Omit<LeadScoreData, "category">>({
      system: SYSTEM,
      user: `Дата: ${nowRu()}\n\n## Компания\n${companyBrief(company)}\n\n## Последний AI-анализ\n${analysisBrief}\n\n## Каталог продуктов\n${productsBrief(products)}`,
      temperature: Math.min(settings.temperature, 0.3),
      maxTokens: 1500,
    })

    const score = Math.round(Math.max(0, Math.min(100, Number(data.score))))
    if (!Number.isFinite(score)) throw new AIError("AI не вернул числовую оценку. Попробуйте ещё раз.", 502)
    const category = scoreCategory(score)!.label
    const result: LeadScoreData = {
      score,
      category,
      explanation: String(data.explanation ?? ""),
      positives: Array.isArray(data.positives) ? data.positives.map(String) : [],
      risks: Array.isArray(data.risks) ? data.risks.map(String) : [],
      improvements: Array.isArray(data.improvements) ? data.improvements.map(String) : [],
    }

    const { error: upErr } = await supabase
      .from("companies")
      .update({ ai_score: score, ai_score_category: category, ai_score_data: result, ai_scored_at: new Date().toISOString() })
      .eq("id", company.id)
    if (upErr) throw new AIError(`Оценка получена, но не сохранена: ${upErr.message}`, 500)

    await supabase.from("business_analyses").insert({
      company_id: company.id,
      kind: "lead_score",
      title: `AI-оценка: ${score}`,
      result,
      raw_text: raw,
      model,
    })

    return NextResponse.json({ score: result })
  } catch (e) {
    return aiErrorResponse(e)
  }
}
