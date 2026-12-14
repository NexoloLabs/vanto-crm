import { splitContacts } from "./company-contacts"
import { mapSource } from "./company-maps"
import type { Company } from "./types"

const providers = {
  yandex: "Яндекс Карты",
  "2gis": "2ГИС",
  google: "Google Maps",
  vk: "ВКонтакте",
  website: "Сайт",
} as const

export type Source = keyof typeof providers
export type ExportLink = { source: Source; name: string; href: string; error?: string }
type Entry = { company: Company; folder: string; links: ExportLink[] }
type Group = { filename: string; entries: Entry[] }

function canonical(source: Source, value: string): ExportLink | null {
  const vkHandle = source === "vk" && /^@?[\w.]{1,100}$/.test(value) && !value.includes(".")
  const input = vkHandle ? "https://vk.ru/" + value.replace(/^@/, "") :
    value.startsWith("//") ? "https:" + value :
      /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : "https://" + value
  try {
    const url = new URL(input)
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port ||
        url.href.length > 4096 || /[\p{Cc}\\]/u.test(value)) return null
    url.hash = ""
    if (source === "website") {
      source = mapSource(url.href) ?? (/^(?:(?:www|m)\.)?vk\.(ru|com)$/i.test(url.hostname) ? "vk" : "website")
    }
    if (source === "vk") {
      if (!/^(?:(?:www|m)\.)?vk\.(ru|com)$/i.test(url.hostname) || !/^\/[\w.]{1,100}\/?$/.test(url.pathname)) return null
      url.hostname = "vk.ru"
      url.pathname = url.pathname.toLowerCase().replace(/\/$/, "")
      url.search = ""
    } else if (source !== "website" && mapSource(url.href) !== source) return null
    if (source !== "website") url.protocol = "https:"
    return { source, href: url.href, name: source === "website" ? "Сайт · " + url.hostname : providers[source] }
  } catch {
    return null
  }
}

// Don't use the first map as a fallback: a company may have several of every kind.
// Old imports stored maps under website and Google Maps in a labelled note.
export function companyExportLinks(company: Company): ExportLink[] {
  const links = new Map<string, ExportLink>()
  const read = (source: Source, field?: string | null) => {
    for (const [index, raw] of splitContacts(field).entries()) {
      const link = canonical(source, raw)
      if (!link) {
        links.set(source + ":" + raw, {
          source, name: providers[source] + " №" + (index + 1), href: "",
          error: "Некорректная или небезопасная ссылка в CRM.",
        })
      } else {
        const cardId = link.source === "yandex" ? new URL(link.href).pathname.match(/\/org\/(?:[^/]+\/)?(\d+)(?:\/|$)/)?.[1] :
          link.source === "2gis" ? new URL(link.href).pathname.match(/\/firm\/(\d+)(?:\/|$)/)?.[1] : undefined
        const key = cardId ? link.source + ":" + cardId : link.href
        if (!links.has(key)) links.set(key, link)
      }
    }
  }
  read("yandex", company.yandex_url)
  read("2gis", company.gis_url)
  for (const row of company.observations?.matchAll(/^Google Maps:[ \t]*([^\r\n]+)/gim) ?? []) {
    read("google", row[1].split(";").map(item => item.trim().split(/\s+/)[0]).join(";"))
  }
  read("vk", company.vk)
  read("website", company.website)
  return [...links.values()]
}

const clean = (value: string | null) => value?.normalize("NFC").trim().replace(/\s+/gu, " ") || ""
const fold = (value: string) => value.toLocaleLowerCase("ru-RU")

// Windows device names and forbidden characters, plus path traversal, bidi and
// byte-length limits. Keep Cyrillic and don't cut a surrogate pair in half.
export function part(value: string, fallback: string, maxBytes = 90) {
  const normalized = clean(value).replace(/[<>:"/\\|?*\p{Cc}\p{Cf}]/gu, "_").replace(/^[. ]+/, "")
  const encoder = new TextEncoder()
  let out = "", bytes = 0
  for (const char of normalized) {
    bytes += encoder.encode(char).length
    if (bytes > maxBytes) break
    out += char
  }
  out = out.replace(/[. ]+$/, "") || fallback
  return /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\s*\.|$)/i.test(out) ? "_" + out : out
}

function unique(stem: string, used: Set<string>) {
  let name = stem
  for (let i = 2; used.has(fold(name)); i++) name = stem + " (" + i + ")"
  used.add(fold(name))
  return name
}

export function exportGroups(selected: Company[]): Group[] {
  const seen = new Set<string>()
  const groups = new Map<string, { city: string; niche: string; records: Company[] }>()
  for (const company of selected) {
    if (seen.has(company.id)) continue
    seen.add(company.id)
    const city = clean(company.city), niche = clean(company.niche)
    // Group by actual labels, not the filename (e.g. "A/B" and "A:B").
    const key = JSON.stringify([fold(niche), fold(city)])
    const group = groups.get(key) ?? { city, niche, records: [] }
    group.records.push(company)
    groups.set(key, group)
  }
  const names = new Set<string>()
  return [...groups].sort(([a], [b]) => a.localeCompare(b, "ru")).map(([, group]) => {
    const stem = part(group.niche, "Без ниши") + " — " + part(group.city, "Без города")
    const folders = new Set<string>()
    return {
      filename: unique(stem, names) + ".zip",
      entries: group.records.map(company => ({
        company,
        folder: unique(String(company.number) + " — " + part(company.name, "Компания", 120), folders),
        links: companyExportLinks(company),
      })),
    }
  })
}
