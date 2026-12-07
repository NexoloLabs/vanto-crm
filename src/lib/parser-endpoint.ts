export const DEFAULT_PARSER_ADDRESS = "http://localhost:3000/search"
export const PARSER_ADDRESS_KEY = "parser-address"
const FALLBACK_PARSER_PORT = "3010"

export function parserEndpoint(value: string, action: "search" | "export-card" = "search") {
  try {
    const url = new URL(value.trim())
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.search || url.hash) return null
    const path = url.pathname.replace(/\/+$/, "").replace(/\/search$/, "")
    url.pathname = `${path}/${action}`
    return url.href
  } catch {
    return null
  }
}

export async function resolveParserEndpoint(endpoint: string, signal?: AbortSignal) {
  const primary = new URL(endpoint)
  if (primary.protocol !== "http:" || primary.port !== "3000" ||
      !["localhost", "127.0.0.1", "[::1]"].includes(primary.hostname) ||
      !["/search", "/export-card"].includes(primary.pathname)) return endpoint

  if (primary.hostname === "[::1]") primary.hostname = "127.0.0.1"
  const fallback = new URL(primary)
  fallback.port = FALLBACK_PARSER_PORT
  const timeout = AbortSignal.timeout(1800)
  const probeSignal = signal ? AbortSignal.any([signal, timeout]) : timeout
  const isParser = async (address: URL) => {
    try {
      const response = await fetch(new URL("/health", address), { cache: "no-store", signal: probeSignal })
      return response.ok && (await response.json()).service === "business-finder"
    } catch {
      return false
    }
  }
  const [primaryReady, fallbackReady] = await Promise.all([isParser(primary), isParser(fallback)])
  if (primaryReady) return primary.href
  return fallbackReady ? fallback.href : endpoint
}
