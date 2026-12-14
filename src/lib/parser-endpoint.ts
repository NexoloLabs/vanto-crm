export const DEFAULT_PARSER_ADDRESS = "http://localhost:3000/search"
export const PARSER_ADDRESS_KEY = "parser-address"

export function parserEndpoint(value: string, action: "search" | "export-card" | "export-source" = "search") {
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
