import { toHref } from "./format"
import type { Company } from "./types"

export function mapSource(href: string) {
  try {
    const { hostname, pathname } = new URL(href)
    if (/^(?:www\.)?yandex\.(?:ru|com|by|kz)$/.test(hostname) && /^\/maps(?:\/|$)/.test(pathname)) return "yandex"
    if (/^(?:[\w-]+\.)?2gis\.(?:ru|com|kz|uz|kg|ae)$/.test(hostname)) return "2gis"
    if (/^(?:www\.)?google\.(?:com|ru)$/.test(hostname) && /^\/maps(?:\/|$)/.test(pathname)) return "google"
    if (/^maps\.google\.(?:com|ru)$/.test(hostname) || hostname === "maps.app.goo.gl" || (hostname === "goo.gl" && pathname.startsWith("/maps/"))) return "google"
  } catch {
    return
  }
}

export function companyMapLinks(company: Pick<Company, "website" | "observations" | "yandex_url" | "gis_url">) {
  const legacyLinks = (company.website ?? "").split(";").map(toHref).filter((href) => href !== null)
  const googleLink = company.observations?.match(/^Google Maps:[ \t]*(\S+)/m)?.[1]
  return [
    { source: "yandex", label: "Яндекс", name: "Яндекс Карты", href: toHref(company.yandex_url) ?? legacyLinks.find((href) => mapSource(href) === "yandex") },
    { source: "2gis", label: "2ГИС", name: "2ГИС", href: toHref(company.gis_url) ?? legacyLinks.find((href) => mapSource(href) === "2gis") },
    { source: "google", label: "Google", name: "Google Maps", href: toHref(googleLink) ?? legacyLinks.find((href) => mapSource(href) === "google") },
  ].flatMap(({ href, ...link }) => href ? [{ ...link, href }] : [])
}
