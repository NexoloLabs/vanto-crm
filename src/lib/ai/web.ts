import "server-only"

export interface WebSource {
  title?: string
  url: string
  status: "ok" | "error" | "skipped"
  note?: string
}

const PRIVATE_HOST =
  /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?$|\[?f[cd][0-9a-f]{2}:)/i

function safeUrl(raw: string | null | undefined): URL | null {
  if (!raw) return null
  let s = raw.trim()
  if (!/^https?:\/\//i.test(s)) {
    if (!/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(s)) return null
    s = `https://${s}`
  }
  try {
    const u = new URL(s)
    if (!["http:", "https:"].includes(u.protocol)) return null
    if (PRIVATE_HOST.test(u.hostname) || u.hostname.endsWith(".local") || u.hostname.endsWith(".internal")) return null
    return u
  } catch {
    return null
  }
}

function htmlToText(html: string) {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim()
  const desc = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i)?.[1]
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<(br|p|div|li|h[1-6]|tr)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#\d+;/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim()
  return { title, text: [desc && `Описание: ${desc}`, text].filter(Boolean).join("\n") }
}

/** Загрузка текста сайта компании (публичная страница, без JS) */
export async function fetchWebsite(raw: string | null | undefined, maxChars = 12000) {
  const u = safeUrl(raw)
  if (!u) return { source: raw ? ({ url: raw, status: "skipped", note: "Не похоже на ссылку на сайт" } as WebSource) : null, text: "" }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12_000)
  try {
    const res = await fetch(u, {
      signal: controller.signal,
      redirect: "follow",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; VantoCRM/1.0)", Accept: "text/html,*/*;q=0.8", "Accept-Language": "ru,en;q=0.8" },
    })
    if (!res.ok) return { source: { url: u.href, status: "error", note: `HTTP ${res.status}` } as WebSource, text: "" }
    const type = res.headers.get("content-type") ?? ""
    if (!type.includes("html") && !type.includes("text")) {
      return { source: { url: u.href, status: "skipped", note: "Не HTML-страница" } as WebSource, text: "" }
    }
    const html = (await res.text()).slice(0, 600_000)
    const { title, text } = htmlToText(html)
    return {
      source: { url: u.href, title, status: text ? "ok" : "error", note: text ? undefined : "Страница пустая (возможно, сайт на JS)" } as WebSource,
      text: text.slice(0, maxChars),
    }
  } catch (e) {
    return {
      source: { url: u.href, status: "error", note: controller.signal.aborted ? "Таймаут" : (e as Error).message } as WebSource,
      text: "",
    }
  } finally {
    clearTimeout(timer)
  }
}

/** Веб-поиск через Tavily (только если задан TAVILY_API_KEY) */
export async function webSearch(query: string, maxResults = 5) {
  const key = process.env.TAVILY_API_KEY?.trim()
  if (!key) return { sources: [] as WebSource[], text: "", enabled: false }
  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ query, max_results: maxResults, search_depth: "basic", include_answer: false }),
      signal: AbortSignal.timeout(20_000),
    })
    if (!res.ok) return { sources: [{ url: "https://tavily.com", status: "error", note: `Поиск: HTTP ${res.status}` } as WebSource], text: "", enabled: true }
    const data = (await res.json()) as { results?: { title: string; url: string; content: string }[] }
    const results = data.results ?? []
    return {
      enabled: true,
      sources: results.map((r) => ({ title: r.title, url: r.url, status: "ok" }) as WebSource),
      text: results.map((r, i) => `[${i + 1}] ${r.title} (${r.url})\n${r.content}`).join("\n\n").slice(0, 10000),
    }
  } catch (e) {
    return { sources: [{ url: "https://tavily.com", status: "error", note: (e as Error).message } as WebSource], text: "", enabled: true }
  }
}
