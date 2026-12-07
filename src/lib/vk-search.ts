import "server-only"
import { setTimeout as sleep } from "node:timers/promises"

interface VkQuery {
  query: string
  city: string
  limit: number
  offset: number
  contacts: boolean
}

interface Community {
  id: number
  name?: string
  is_closed?: number
  type?: string
  deactivated?: string
  city?: { id: number }
  activity?: string
  site?: string
  contacts?: { phone?: string; email?: string }[]
}

const cities = new Map<string, number>()

export class VkSearchError extends Error {
  constructor(message: string, readonly blocked = false) {
    super(`ВК: ${message}`)
  }
}

function isPublicCommunity(group: Community) {
  return Number.isSafeInteger(group.id) && group.id > 0 && group.is_closed === 0 &&
    !group.deactivated && (group.type === "group" || group.type === "page")
}

function normalizePhone(phone: string | undefined) {
  if (!phone) return ""
  const digits = phone.replace(/\D/g, "")
  if (phone.startsWith("+")) return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : ""
  if (digits.length === 10) return `+7${digits}`
  return /^[78]\d{10}$/.test(digits) ? `+7${digits.slice(1)}` : ""
}

function companyWebsite(value: string | undefined) {
  if (!value?.trim()) return ""
  try {
    const raw = value.trim()
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
    const social = /(^|\.)(?:vk\.com|vk\.ru|vkontakte\.ru|t\.me|telegram\.me|wa\.me|whatsapp\.com|max\.ru|ok\.ru|instagram\.com|viber\.com)$/i
    return url.hostname.includes(".") && !url.username && !url.password && !social.test(url.hostname) ? url.href : ""
  } catch {
    return ""
  }
}

export async function searchVk({ query, city, limit, offset, contacts }: VkQuery, token: string, signal: AbortSignal) {
  let nextCallAt = 0
  async function call<T>(method: "database.getCities" | "groups.search" | "groups.getById", params: Record<string, string>) {
    await sleep(Math.max(0, nextCallAt - Date.now()), undefined, { signal })
    signal.throwIfAborted()
    nextCallAt = Date.now() + 400
    const response = await fetch(`https://api.vk.com/method/${method}`, {
      method: "POST",
      body: new URLSearchParams({ ...params, access_token: token, v: "5.199" }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
    })
    if (response.status === 429) throw new VkSearchError("достигнут лимит запросов. Повторите поиск позже.", true)
    if (!response.ok) throw new VkSearchError(`сервер ответил HTTP ${response.status}.`)
    const data = await response.json() as { response?: T; error?: { error_code?: number } }
    if (data.error) {
      const code = Number(data.error.error_code) || 0
      if ([6, 9, 29].includes(code)) throw new VkSearchError("достигнут лимит запросов. Повторите поиск позже.", true)
      if ([14, 17].includes(code)) throw new VkSearchError("подтвердите аккаунт ВК и повторите поиск.", true)
      if ([5, 7, 15, 27, 28].includes(code)) {
        throw new VkSearchError(`проверьте пользовательский токен и доступ приложения к поиску сообществ (код ${code}).`, true)
      }
      throw new VkSearchError(`ошибка API ${code}.`)
    }
    if (!data.response) throw new VkSearchError("API не вернул данные.")
    return data.response
  }

  const cityKey = city.toLocaleLowerCase("ru")
  let cityId = cities.get(cityKey)
  if (!cityId) {
    const result = await call<{ items?: { id: number; title: string }[] }>("database.getCities", { country_id: "1", q: city, count: "20" })
    cityId = result.items?.find((item) => item.title?.toLocaleLowerCase("ru") === cityKey)?.id
    if (typeof cityId !== "number" || !Number.isSafeInteger(cityId) || cityId <= 0) {
      throw new VkSearchError(`город «${city}» не найден в справочнике.`, true)
    }
    if (cities.size < 100) cities.set(cityKey, cityId)
  }

  const result = await call<{ count?: number; items?: Community[] }>("groups.search", {
    q: query, country_id: "1", city_id: String(cityId), offset: String(offset), count: String(limit),
  })
  if (!Array.isArray(result.items)) throw new VkSearchError("API не вернул список сообществ.")
  const groups = result.items.filter(isPublicCommunity)
  const details = new Map<number, Community>()
  if (contacts && groups.length) {
    const response = await call<{ groups: Community[] } | Community[]>("groups.getById", {
      group_ids: groups.map((group) => group.id).join(","), fields: "activity,city,site,contacts",
    })
    const communities = Array.isArray(response) ? response : response.groups
    if (!Array.isArray(communities)) throw new VkSearchError("API не вернул данные сообществ.")
    for (const community of communities) details.set(community.id, community)
  }

  const items = groups.flatMap((group) => {
    const info = details.get(group.id)
    const name = group.name?.trim()
    if (!name || info?.deactivated || (info?.is_closed != null && info.is_closed !== 0) ||
        (info?.city?.id && info.city.id !== cityId)) return []
    const url = `https://vk.com/club${group.id}`
    const publicContacts = Array.isArray(info?.contacts) ? info.contacts : []
    const phone = [...new Set(publicContacts.map((contact) => normalizePhone(contact.phone)).filter(Boolean))].join("; ")
    const email = [...new Set(publicContacts.map((contact) => contact.email?.trim() ?? "")
      .filter((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)))].join("; ")
    return [{
      name, url, vk: url, category: info?.activity || "", phone, email, website: companyWebsite(info?.site),
      contactSource: phone || email ? url : "",
    }]
  })
  const next = offset + result.items.length
  const hasMore = typeof result.count === "number" ? next < result.count : result.items.length === limit
  return { items, nextOffset: next > offset && hasMore ? next : null }
}
