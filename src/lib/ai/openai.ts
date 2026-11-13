import "server-only"

export function aiConfig() {
  const key = process.env.OPENAI_API_KEY?.trim()
  return {
    configured: Boolean(key),
    key,
    baseUrl: (process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/$/, ""),
    model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
    webSearch: Boolean(process.env.TAVILY_API_KEY?.trim()),
  }
}

export class AIError extends Error {
  constructor(
    message: string,
    public status = 500
  ) {
    super(message)
  }
}

export const AI_NOT_CONFIGURED =
  "AI не подключён: не задана переменная окружения OPENAI_API_KEY. Добавьте ключ в .env.local (локально) или в Vercel → Settings → Environment Variables и перезапустите приложение."

interface ChatOptions {
  system: string
  user: string
  json?: boolean
  temperature?: number
  maxTokens?: number
}

export async function chat({ system, user, json, temperature = 0.4, maxTokens = 4000 }: ChatOptions) {
  const cfg = aiConfig()
  if (!cfg.configured) throw new AIError(AI_NOT_CONFIGURED, 503)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 110_000)
  let res: Response
  try {
    res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.key}` },
      body: JSON.stringify({
        model: cfg.model,
        temperature,
        max_tokens: maxTokens,
        ...(json ? { response_format: { type: "json_object" } } : {}),
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    })
  } catch (e) {
    throw new AIError(
      controller.signal.aborted ? "AI-сервис не ответил вовремя. Попробуйте ещё раз." : `Не удалось связаться с AI-сервисом: ${(e as Error).message}`,
      502
    )
  } finally {
    clearTimeout(timer)
  }

  if (!res.ok) {
    let detail = ""
    try {
      const body = (await res.json()) as { error?: { message?: string } }
      detail = body.error?.message ?? ""
    } catch {}
    if (res.status === 401) throw new AIError("AI-сервис отклонил ключ (401). Проверьте OPENAI_API_KEY.", 502)
    if (res.status === 429) throw new AIError("Превышен лимит запросов или закончился баланс AI-сервиса (429).", 502)
    if (res.status === 404) throw new AIError(`Модель «${cfg.model}» не найдена. Проверьте OPENAI_MODEL.`, 502)
    throw new AIError(`Ошибка AI-сервиса (${res.status})${detail ? `: ${detail}` : ""}`, 502)
  }

  const data = (await res.json()) as { choices?: { message?: { content?: string } }[]; model?: string }
  const content = data.choices?.[0]?.message?.content?.trim()
  if (!content) throw new AIError("AI-сервис вернул пустой ответ", 502)
  return { content, model: data.model ?? cfg.model }
}

export async function chatJSON<T>(opts: Omit<ChatOptions, "json">): Promise<{ data: T; raw: string; model: string }> {
  const { content, model } = await chat({ ...opts, json: true })
  const cleaned = content.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "")
  try {
    return { data: JSON.parse(cleaned) as T, raw: content, model }
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/)
    if (m) {
      try {
        return { data: JSON.parse(m[0]) as T, raw: content, model }
      } catch {}
    }
    throw new AIError("AI вернул ответ в неверном формате. Попробуйте запустить ещё раз.", 502)
  }
}
