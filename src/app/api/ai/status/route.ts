import { NextResponse } from "next/server"
import { getApiUser } from "@/lib/auth"
import { aiConfig } from "@/lib/ai/openai"

export async function GET() {
  const user = await getApiUser()
  if (!user) return NextResponse.json({ error: "Требуется вход" }, { status: 401 })
  const cfg = aiConfig()
  return NextResponse.json({
    configured: cfg.configured,
    model: cfg.configured ? cfg.model : null,
    baseUrl: cfg.configured ? new URL(cfg.baseUrl).host : null,
    webSearch: cfg.webSearch,
  })
}
