import { avitoListingId, splitContacts } from "./company-contacts"
import { toHref } from "./format"

export const GOOGLE_CARD_LABEL = "Google Maps: "

// Identify the source's actual card, not the business. Coordinates, names,
// websites and contact details may be shared by unrelated listings.
export function searchCardKey(value?: string | null): string | null {
  const href = toHref(value)
  if (!href || !URL.canParse(href)) return null
  const url = new URL(href)
  const host = url.hostname.replace(/^(?:www|m)\./, "")
  const path = url.pathname.replace(/\/+$/, "")
  const params = url.searchParams

  if (/^(?:maps\.)?yandex\.(?:ru|com|by|kz|uz|com\.tr)$/.test(host)) {
    const id = path.match(/\/org\/(?:[^/]+\/)?(\d+)(?:\/|$)/)?.[1] ??
      (path.startsWith("/maps") || host.startsWith("maps.") ? params.get("oid") : null)
    if (id && /^\d+$/.test(id)) return "yandex:" + id
    const share = path.match(/^\/maps\/-\/([\w-]+)$/)?.[1]
    return share ? "yandex:share:" + share : null
  }
  if (/^2gis\.(?:ru|com|kz|kg|uz|by)$/.test(host)) {
    const id = path.match(/\/firm\/(\d+)(?:\/|$)/)?.[1]
    return id ? "2gis:" + id : null
  }
  if (host === "maps.app.goo.gl" || host === "goo.gl") {
    const share = path.match(host === "goo.gl" ? /^\/maps\/([\w-]+)$/ : /^\/([\w-]+)$/)?.[1]
    return share ? "google:share:" + share : null
  }
  if (/^(?:maps\.)?google\.(?:com|ru)$/.test(host) && (path.startsWith("/maps") || host.startsWith("maps."))) {
    // A name-only /maps/place/ URL or a generic search is not a unique place.
    const place = params.get("query_place_id") || params.get("place_id") ||
      params.get("q")?.match(/^place_id:(.+)$/)?.[1]
    if (place) return "google:place:" + place
    const cid = params.get("cid")
    if (cid && /^\d+$/.test(cid)) return "google:cid:" + cid
    const token = params.get("ftid") || (path + "!" + (params.get("data") ?? "")).match(/!1s([^!/]+)/)?.[1]
    if (!token) return null
    const hex = token.replace(/%3a/ig, ":").match(/^0x[\da-f]+:(0x[\da-f]{1,16})$/i)?.[1]
    if (hex) return "google:cid:" + BigInt(hex).toString()
    return /^ChIJ[\w-]+$/.test(token) ? "google:place:" + token : null
  }
  if (host === "vk.com" || host === "vk.ru") {
    const group = path.toLowerCase().match(/^\/([\w.]+)$/)?.[1]
    if (!group || /^(?:(?:id|event)\d+|feed|search|groups|communities|im|login|away\.php|wall|video|market|share\.php)$/.test(group)) {
      return null
    }
    return "vk:" + group.replace(/^public(?=\d+$)/, "club")
  }
  const ad = avitoListingId(href)
  return ad ? "avito:" + ad : null
}

type SavedCard = {
  yandex_url?: string | null
  gis_url?: string | null
  vk?: string | null
  other_socials?: string | null
  observations?: string | null
}

export function savedCardKeys(companies: readonly SavedCard[]) {
  const keys = new Set<string>()
  for (const company of companies) {
    const google = company.observations?.split(/\r?\n/)
      .filter((line) => line.startsWith(GOOGLE_CARD_LABEL))
      .map((line) => line.slice(GOOGLE_CARD_LABEL.length)) ?? []
    for (const links of [company.yandex_url, company.gis_url, company.vk, company.other_socials, ...google]) {
      for (const link of splitContacts(links)) {
        const key = searchCardKey(link)
        if (key) keys.add(key)
      }
    }
  }
  return keys
}
