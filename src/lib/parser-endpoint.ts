export const DEFAULT_PARSER_ADDRESS = "http://127.0.0.1:3000/search"
export const PARSER_ADDRESS_KEY = "parser-address"

export function parserEndpoint(value: string, action: "search" | "export-card" | "export-source" = "search") {
  try {
    const input = value.trim()
    if (!/^https?:\/\//i.test(input) || /[\\\p{Cc}]/u.test(input)) return null
    const url = new URL(input)
    if (url.username || url.password || url.search || url.hash) return null
    const path = url.pathname.replace(/\/+$/, "").replace(/\/(?:search|export-card|export-source|close)$/, "")
    // The local parser listens on IPv4. Keep HTTPS and addresses with a proxy
    // path unchanged so existing deployments retain their host and port.
    if (!path && url.protocol === "http:" && /^localhost\.?$/.test(url.hostname)) url.hostname = "127.0.0.1"
    url.pathname = path + "/" + action
    url.search = ""
    url.hash = ""
    return url.href
  } catch {
    return null
  }
}
