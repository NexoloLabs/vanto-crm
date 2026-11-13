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
import { AIError, chat } from "@/lib/ai/openai"
import { companyVars, fillTemplate } from "@/lib/template-vars"

export const maxDuration = 90

/**
 * Универсальная генерация текста:
 *  - prompt_run: запуск промпта из библиотеки для компании
 *  - message: персонализация шаблона сообщения
 *  - proposal / objection: коммерческое предложение и ответ на возражение
 */
const bodySchema = z.object({
  kind: z.enum(["prompt_run", "message", "proposal", "objection"]),
  companyId: z.uuid().nullable().optional(),
  prompt: z.string().trim().min(1).max(20000),
  title: z.string().max(300).optional(),
  save: z.boolean().optional(),
})

const SYSTEMS: Record<string, string> = {
  prompt_run: `Ты — AI-помощник менеджера по продажам цифровых решений для малого бизнеса. Выполни задачу пользователя.
Не выдумывай факты о компании: если информации нет — прямо скажи, что нужно уточнить. Отмечай предположения словом «вероятно». Пиши по-русски, структурированно, используй markdown-заголовки и списки.`,
  message: `Ты — менеджер, который пишет личные сообщения владельцам малого бизнеса в Telegram/WhatsApp.
Перепиши шаблон в персональное сообщение для конкретной компании: живо, коротко (до 700 знаков), уважительно, без канцелярита и спама, без выдуманных фактов и обещаний.
Используй только известные данные. Если в шаблоне остались переменные вида {{...}}, для которых нет данных, переформулируй фразу так, чтобы без них было естественно.
Верни только текст сообщения, без пояснений и кавычек.`,
  proposal: `Ты — опытный продавец цифровых решений. Подготовь краткое коммерческое предложение для компании по-русски: проблема → решение → польза → стоимость/сроки → следующий шаг. Не выдумывай фактов. Используй markdown.`,
  objection: `Ты — опытный продавец. Помоги ответить на возражение клиента: дай 2–3 варианта ответа разной тональности, коротко и по-человечески, по-русски.`,
}

export async function POST(request: Request) {
  try {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) throw new AIError("Неверный запрос", 400)
    const { kind, companyId, prompt, title, save = true } = parsed.data
    const { supabase, user } = await aiRequestContext()
    const settings = await loadAISettings(supabase)
    const company = companyId ? await loadCompany(supabase, companyId) : null
    const products = kind === "message" ? [] : await loadProducts(supabase)

    const filled = company ? fillTemplate(prompt, companyVars(company)) : prompt
    const userPrompt = [
      `Дата: ${nowRu()}`,
      company ? `## Данные компании из CRM\n${companyBrief(company)}` : "",
      products.length ? `## Каталог продуктов\n${productsBrief(products)}` : "",
      kind === "message" ? `## Шаблон сообщения\n${filled}` : `## Задача\n${filled}`,
      settings.extra ? `## Общие указания\n${settings.extra}` : "",
    ]
      .filter(Boolean)
      .join("\n\n")

    const { content, model } = await chat({
      system: SYSTEMS[kind]!,
      user: userPrompt,
      temperature: kind === "message" ? Math.max(settings.temperature, 0.6) : settings.temperature,
      maxTokens: kind === "message" ? 800 : 3500,
    })

    let saved = null
    if (save) {
      const { data, error } = await supabase
        .from("business_analyses")
        .insert({
          company_id: company?.id ?? null,
          kind,
          title: title ?? (company ? company.name : "Без компании"),
          input: { prompt: filled, by: user.email },
          result: { text: content },
          raw_text: content,
          model,
        })
        .select()
        .single()
      if (!error) saved = data
    }

    return NextResponse.json({ text: content, model, analysis: saved })
  } catch (e) {
    return aiErrorResponse(e)
  }
}
