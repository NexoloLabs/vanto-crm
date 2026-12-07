import { getApiUser } from "@/lib/auth"
import { searchVk, VkSearchError } from "@/lib/vk-search"
import { z } from "zod"

const querySchema = z.object({
  query: z.string().trim().min(1).max(255),
  city: z.string().trim().min(1).max(80),
  limit: z.number().int().min(1).max(50),
  offset: z.number().int().min(0).max(10_000),
  contacts: z.boolean(),
})

const responseOptions = { headers: { "Cache-Control": "no-store" } }

export async function POST(request: Request) {
  const user = await getApiUser()
  if (!user) return Response.json({ error: "Требуется вход" }, { ...responseOptions, status: 401 })

  const token = request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9._~-]{1,2048})$/i)?.[1]
  if (!token) {
    return Response.json({ error: "Введите пользовательский токен ВК.", code: "SOURCE_BLOCKED" }, { ...responseOptions, status: 400 })
  }
  const query = querySchema.safeParse(await request.json().catch(() => null))
  if (!query.success) return Response.json({ error: "Некорректные данные поиска ВК." }, { ...responseOptions, status: 400 })

  try {
    return Response.json(await searchVk(query.data, token, request.signal), responseOptions)
  } catch (error) {
    if (error instanceof VkSearchError) {
      return Response.json({ error: error.message, code: error.blocked ? "SOURCE_BLOCKED" : undefined }, {
        ...responseOptions, status: error.blocked ? 422 : 502,
      })
    }
    return Response.json({ error: "Не удалось получить данные от ВК." }, { ...responseOptions, status: 502 })
  }
}
