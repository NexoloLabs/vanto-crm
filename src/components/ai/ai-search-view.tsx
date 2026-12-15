"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Download, Loader2, Pencil, Plus, Search, Square } from "lucide-react"
import { toast } from "sonner"
import { PageHeader } from "@/components/common/page-header"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useSaveSearchNiche, useSearchNiches } from "@/lib/data/ai-search-niches"
import { useCompanies, useSaveCompany } from "@/lib/data/companies"
import { avitoListingId, companyContactHref } from "@/lib/company-contacts"
import { toHref } from "@/lib/format"
import { DEFAULT_PARSER_ADDRESS, PARSER_ADDRESS_KEY, parserEndpoint } from "@/lib/parser-endpoint"
import { useLocalStorage } from "@/lib/use-local-storage"
import { cn } from "@/lib/utils"
import { BulkSearchFields } from "./bulk-search-fields"
import {
  initialBulkSelection, planBulkSearch, remainingResults, validSearchLimit, type SearchTask,
} from "@/lib/company-search-plan"

// По убыванию численности населения города на 1 января 2025 года (Росстат).
const CITIES: [name: string, slug: string, timeZone: string][] = [
  ["Москва", "moscow", "МСК"],
  ["Санкт-Петербург", "spb", "МСК"],
  ["Новосибирск", "novosibirsk", "МСК+4"],
  ["Екатеринбург", "ekaterinburg", "МСК+2"],
  ["Казань", "kazan", "МСК"],
  ["Красноярск", "krasnoyarsk", "МСК+4"],
  ["Нижний Новгород", "n_novgorod", "МСК"],
  ["Челябинск", "chelyabinsk", "МСК+2"],
  ["Уфа", "ufa", "МСК+2"],
  ["Краснодар", "krasnodar", "МСК"],
  ["Самара", "samara", "МСК+1"],
  ["Ростов-на-Дону", "rostov", "МСК"],
  ["Омск", "omsk", "МСК+3"],
  ["Воронеж", "voronezh", "МСК"],
  ["Пермь", "perm", "МСК+2"],
  ["Волгоград", "volgograd", "МСК"],
  ["Саратов", "saratov", "МСК+1"],
  ["Тюмень", "tyumen", "МСК+2"],
  ["Тольятти", "tolyatti", "МСК+1"],
  ["Барнаул", "barnaul", "МСК+4"],
  ["Ижевск", "izhevsk", "МСК+1"],
  ["Хабаровск", "habarovsk", "МСК+7"],
  ["Иркутск", "irkutsk", "МСК+5"],
  ["Владивосток", "vladivostok", "МСК+7"],
  ["Калининград", "kaliningrad", "МСК−1"],
  ["Сочи", "sochi", "МСК"],
]

const SOURCES = [
  { id: "yandex", label: "Яндекс Карты" },
  { id: "2gis", label: "2ГИС" },
  { id: "google", label: "Google Maps" },
  { id: "vk", label: "ВК" },
  { id: "avito", label: "Авито" },
] as const
type Source = (typeof SOURCES)[number]["id"]
const CONTACT_FIELDS = ["phone", "email", "telegram", "vk", "instagram", "whatsapp", "viber", "max", "website", "other", "contactSource"] as const
const DETAIL_FIELDS = ["address", "category", "hours", "latitude", "longitude", "url", "listingTitle", "description", "price"] as const
type ContactField = (typeof CONTACT_FIELDS)[number]

type ResultItem = {
  key: string
  name: string
  niche: string
  city: string
  address: string
  rating: string
  reviewCount: string
  ratingSource: Source | ""
  hours: string
  latitude: string
  longitude: string
  category: string
  listingTitle: string
  description: string
  price: string
  url: string
  yandexUrl: string
  gisUrl: string
  googleUrl: string
  source: string
  phone: string
  email: string
  contactSource: string
  telegram: string
  vk: string
  instagram: string
  whatsapp: string
  viber: string
  max: string
  website: string
  other: string
}

type ParserItem = Partial<
  Pick<ResultItem, ContactField | "name" | "address" | "category" | "hours" | "url" | "listingTitle" | "description" | "price"> &
  Record<"rating" | "reviewCount" | "latitude" | "longitude", string | number> &
  { contactsUnavailable: boolean }
>

type LogEntry = { text: string; err?: boolean }
type SourceProgress = { id: Source; label: string; found: number; target: number }
type QueueProgress = { finished: number; total: number; skipped: number; failed: number; current: string }
const BULK_PAGE_SIZE = 50
type SearchRun = { controller: AbortController; close?: () => Promise<void> }

function normalizeKey(name?: string, address?: string) {
  return `${name || ""}|${address || ""}`.toLowerCase().replace(/\s+/g, " ").trim()
}

function normalizeName(name?: string) {
  return (name || "").toLowerCase().replace(/\s+/g, " ").trim()
}

function normalizePhone(p?: string) {
  const phone = p?.trim() ?? ""
  const digits = phone.replace(/\D/g, "")
  if (phone.includes("@") || digits.length < 8) return ""
  if (phone.startsWith("+")) return digits
  if (digits.length === 10) return "7" + digits
  return digits.replace(/^8(?=\d{10}$)/, "7")
}

function mapKey(value: string) {
  const avitoId = avitoListingId(value)
  if (avitoId) return `avito.ru/${avitoId}`
  try {
    const url = new URL(value)
    const id = url.pathname.match(/\/(?:org\/(?:[^/]+\/)?|firm\/)(\d+)(?:\/|$)/)?.[1]
    const host = url.hostname.replace(/^www\./, "")
    if (host === "vk.com" || host === "vk.ru") {
      return "vk.ru" + url.pathname.replace(/\/$/, "").toLowerCase().replace(/^\/public(?=\d+$)/, "/club")
    }
    if (host === "google.com") {
      const place = url.pathname.match(/!1s([^!]+)/)?.[1] ?? url.searchParams.get("query_place_id") ?? url.searchParams.get("cid")
      if (place) return `google.com/${place}`
    }
    return id ? `${host}/${id}` : `${host}${url.pathname.replace(/\/$/, "")}`
  } catch {
    return value.trim()
  }
}

const splitv = (s?: string) => String(s || "").split(/;\s*/).map((x) => x.trim()).filter(Boolean)
const union = (a?: string, b?: string) => [...new Set([...splitv(a), ...splitv(b)])].join("; ")
const googleNote = "Google Maps: "

// Профили на max.ru — не сайт компании, поэтому в «Сайт» их не кладём
const isMaxProfile = (value: string) => {
  try {
    const host = new URL(value).hostname.replace(/^www\./, "").toLowerCase()
    return host === "max.ru" || host.endsWith(".max.ru")
  } catch {
    return /(^|[/.@])max\.ru([/?#]|$)/i.test(value)
  }
}
const cleanWebsite = (value?: string) => splitv(value).flatMap((url) => {
  const href = toHref(url)
  return href && !isMaxProfile(href) ? [href] : []
}).join("; ")
const isViberProfile = (url: string) => /^(?:viber:\/\/|https?:\/\/(?:[\w.-]+\.)?viber\.com(?:[/:?#]|$))/i.test(url)
const gisRatingInAddress = /^([0-4][.,]\d{1,2}|5[.,]0{1,2})(?:\s*[·•(]?\s*\d+\s*(?:оцен\S*|отзыв\S*)\)?)?$/

const SOCIAL_LABELS: Array<[ContactField, string]> = [
  ["telegram", "Telegram"],
  ["vk", "VK"],
  ["instagram", "Instagram"],
  ["whatsapp", "WhatsApp"],
  ["viber", "Viber"],
  ["max", "MAX"],
  ["website", "Сайт"],
  ["other", "Соцсеть"],
  ["contactSource", "Источник контакта"],
]

export function AISearchView() {
  const nichesQuery = useSearchNiches()
  const saveNiche = useSaveSearchNiche()
  const niches = nichesQuery.data ?? []
  const companiesQuery = useCompanies()
  const { data: crmCompanies = [] } = companiesQuery
  const saveCompany = useSaveCompany()
  const [nicheId, setNicheId] = useState<number>()
  const [nicheForm, setNicheForm] = useState<{ id?: number; name: string } | null>(null)
  const [queryDrafts, setQueryDrafts] = useState<Partial<Record<number, string>>>({})
  const [citySlug, setCitySlug] = useState(CITIES[0]?.[1] || "moscow")
  const [targetPerSource, setTargetPerSource] = useState("5")
  const [bulk, setBulk] = useState(false)
  const [selection, setSelection] = useState(initialBulkSelection)
  const [queue, setQueue] = useState<QueueProgress | null>(null)
  const [resultsPage, setResultsPage] = useState(0)
  const logPanel = useRef<HTMLDivElement>(null)
  const plan = useMemo(() => planBulkSearch(selection, nichesQuery.data ?? [], CITIES), [selection, nichesQuery.data])
  const [collectContacts, setCollectContacts] = useState(true)
  const [scanWebsites, setScanWebsites] = useState(false)
  const [districtsText, setDistrictsText] = useState("")
  const [noWebsite, setNoWebsite] = useState(false)
  const [useYandex, setUseYandex] = useState(true)
  const [use2gis, setUse2gis] = useState(true)
  const [useGoogle, setUseGoogle] = useState(false)
  const [useVk, setUseVk] = useState(true)
  const [useAvito, setUseAvito] = useState(false)
  const [sourceGroup, setSourceGroup] = useState<"maps" | "social">("maps")
  const [server, setServer] = useLocalStorage(PARSER_ADDRESS_KEY, DEFAULT_PARSER_ADDRESS)
  const [running, setRunning] = useState(false)
  const [adding, setAdding] = useState(false)
  const [progress, setProgress] = useState<SourceProgress[]>([])
  const [log, setLog] = useState<LogEntry[]>([])
  const [results, setResults] = useState<ResultItem[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const activeRun = useRef<SearchRun | null>(null)
  const pendingClose = useRef<Promise<void> | null>(null)

  useEffect(() => () => {
    const run = activeRun.current
    activeRun.current = null
    run?.controller.abort()
    void run?.close?.()
  }, [])

  useEffect(() => {
    if (queue && logPanel.current) logPanel.current.scrollTop = logPanel.current.scrollHeight
  }, [queue, log])

  const crmKeys = useMemo(() => {
    const maps = new Set<string>()
    const byName = new Map<string, typeof crmCompanies>()
    const phones = new Set<string>()
    for (const c of crmCompanies) {
      const n = normalizeName(c.name)
      const namesakes = byName.get(n) ?? []
      namesakes.push(c)
      byName.set(n, namesakes)
      const googleUrl = c.observations?.split("\n").find((line) => line.startsWith(googleNote))?.slice(googleNote.length)
      for (const url of [c.yandex_url, c.gis_url, googleUrl]) {
        if (url) maps.add(mapKey(url))
      }
      for (const url of splitv(c.vk ?? undefined)) {
        const href = toHref(url)
        if (href) maps.add(mapKey(href))
      }
      for (const url of splitv(c.other_socials ?? undefined)) {
        const id = avitoListingId(url)
        if (id) maps.add(`avito.ru/${id}`)
      }
      for (const phone of splitv(c.contact ?? undefined)) {
        const normalized = normalizePhone(phone)
        if (normalized) phones.add(normalized)
      }
    }
    return { maps, byName, phones }
  }, [crmCompanies])

  const cityName = CITIES.find(([, s]) => s === citySlug)?.[0] || citySlug
  const selectedNiche = niches.find((item) => item.id === nicheId) ?? niches[0]
  const niche = selectedNiche?.name ?? ""
  const savedQueriesText = selectedNiche?.queries.join("\n") ?? ""
  const queriesText = selectedNiche ? queryDrafts[selectedNiche.id] ?? savedQueriesText : ""
  const nicheControlsDisabled = running || saveNiche.isPending

  const saveNicheName = async () => {
    const name = nicheForm?.name.trim()
    if (!nicheForm || !name || nicheControlsDisabled) return

    try {
      const saved = await saveNiche.mutateAsync(
        nicheForm.id === undefined ? { name } : { id: nicheForm.id, name }
      )
      setNicheId(saved.id)
      setNicheForm(null)
      toast.success(nicheForm.id === undefined ? "Ниша добавлена" : "Название ниши сохранено")
    } catch (error) {
      toast.error("Не удалось сохранить нишу", { description: (error as Error).message })
    }
  }

  const saveNicheQueries = async () => {
    if (!selectedNiche || nicheControlsDisabled) return
    const { id } = selectedNiche
    const queries = queriesText.split("\n").map((line) => line.trim()).filter(Boolean)

    try {
      await saveNiche.mutateAsync({ id, queries })
      setQueryDrafts((drafts) => {
        const next = { ...drafts }
        delete next[id]
        return next
      })
      toast.success("Запросы ниши сохранены")
    } catch (error) {
      toast.error("Не удалось сохранить запросы", { description: (error as Error).message })
    }
  }

  const enabled = {
    yandex: sourceGroup === "maps" && useYandex,
    "2gis": sourceGroup === "maps" && use2gis,
    google: sourceGroup === "maps" && useGoogle,
    vk: sourceGroup === "social" && useVk,
    avito: sourceGroup === "social" && useAvito,
  }
  const sources = SOURCES.filter(({ id }) => enabled[id])
  const bulkError = companiesQuery.isLoadingError ? "Не удалось загрузить компании CRM для проверки дублей."
    : companiesQuery.isPending ? "Загрузка компаний для проверки дублей…"
    : plan.error || (!sources.length ? "Выберите хотя бы один источник." : "")

  const appendLog = (text: string, err?: boolean) => {
    setLog((prev) => [...(bulk ? prev.slice(-499) : prev), { text, err }])
  }

  const runSearch = async () => {
    if (activeRun.current || adding) return
    if (bulk && bulkError) {
      toast.error(bulkError)
      return
    }
    if (!sources.length) {
      appendLog("Выберите хотя бы один источник.", true)
      toast.error("Выберите хотя бы один источник")
      return
    }
    const queries = queriesText.split("\n").map((s) => s.trim()).filter(Boolean)
    if (!bulk && !queries.length) {
      appendLog("Добавьте хотя бы один запрос.", true)
      toast.error("Добавьте хотя бы один запрос")
      return
    }
    const endpoint = parserEndpoint(server)
    if (!endpoint) {
      appendLog("Укажите корректный HTTP(S)-адрес сервера парсера.", true)
      toast.error("Укажите корректный адрес сервера парсера")
      return
    }
    const target = bulk ? plan.targetPerSource : Number(targetPerSource)
    if (!bulk && !validSearchLimit(targetPerSource)) {
      toast.error("Введите количество компаний от 1 до 200")
      return
    }
    // сайт узнаём из контактов, поэтому при фильтре «без сайта» собираем их принудительно
    const collect = collectContacts || noWebsite || (sourceGroup === "maps" && scanWebsites)
    const districts = [...new Set(districtsText.split(/[,\n]/).map((d) => d.trim()).filter(Boolean))]
    const closeEndpoint = endpoint.replace(/\/search$/, "/close")

    const total = plan.tasks.length * sources.length
    let completed = 0
    let failed = 0
    let skipped = 0
    let connectionErrors = 0
    let parserUnavailable = false
    const report = (current: string, finished = completed, errors = failed) => {
      if (bulk) setQueue({ current, finished, total, failed: errors, skipped })
    }
    const run: SearchRun = { controller: new AbortController() }
    const { signal } = run.controller
    activeRun.current = run
    if (bulk) report("Подготовка очереди…")
    else setQueue(null)
    setResultsPage(0)
    setResults([])
    setSelected(new Set())
    setLog([])
    setProgress(sources.map((source) => ({ ...source, found: 0, target })))
    setRunning(true)
    if (pendingClose.current) await pendingClose.current
    if (signal.aborted) return

    const index = new Map<string, ResultItem>()
    const list: ResultItem[] = []
    let hasShortfall = false

    const isInCrm = (name: string, phone: string, url: string, src: Source, cityName: string) => {
      if (url && crmKeys.maps.has(mapKey(url))) return true
      if (splitv(phone).some((p) => crmKeys.phones.has(normalizePhone(p)))) return true
      if (src === "avito") return false
      return crmKeys.byName.get(normalizeName(name))?.some((company) => {
        if (company.city && normalizeName(company.city) !== normalizeName(cityName)) return false
        const existingUrl = src === "yandex" ? company.yandex_url : src === "2gis" ? company.gis_url : src === "vk" ? company.vk :
          company.observations?.split("\n").find((line) => line.startsWith(googleNote))
        return !url || !existingUrl
      })
    }

    const mergeItems = (items: ParserItem[], src: Source, sourceLabel: string, limitRemaining: number, task: SearchTask) => {
      const { niche, cityName } = task
      let addedForSource = 0
      let skippedSite = 0
      let unknownWebsite = 0
      let skippedCrm = 0
      let duplicates = 0
      for (const raw of items) {
        const name = raw?.name?.trim()
        if (!name) continue
        let sourceUrl = toHref(raw.url) ?? ""
        if (src === "avito") {
          if (!avitoListingId(sourceUrl)) continue
          const path = new URL(sourceUrl).pathname.replace(/\/$/, "")
          sourceUrl = `https://www.avito.ru${path}`
        }
        const otherLinks = splitv(src === "avito" ? union(raw.other, sourceUrl) : raw.other)
        const misplacedRating = src === "2gis" ? raw.address?.trim().match(gisRatingInAddress)?.[1] : undefined
        const it = {
          ...raw,
          address: misplacedRating ? "" : raw.address,
          rating: raw.rating || misplacedRating,
          viber: union(raw.viber, otherLinks.filter(isViberProfile).join("; ")),
          max: union(raw.max, [...splitv(raw.website), ...otherLinks].filter(isMaxProfile).join("; ")),
          other: otherLinks.filter((url) => !isViberProfile(url) && !isMaxProfile(url)).join("; "),
        }
        const website = cleanWebsite(it.website)
        if (noWebsite && splitv(website).length) {
          skippedSite += 1
          continue
        }
        if (noWebsite && raw.contactsUnavailable) {
          unknownWebsite += 1
          continue
        }
        const address = String(it.address || "")
        const phone = String(it.phone || "")
        const mapUrl = sourceUrl
        const yandexUrl = src === "yandex" ? mapUrl : ""
        const gisUrl = src === "2gis" ? mapUrl : ""
        const googleUrl = src === "google" ? mapUrl : ""
        const rating = String(it.rating ?? "")
        const reviewCount = String(it.reviewCount ?? "")
        // Same name and street can occur in two cities. Stable URLs and phones stay global.
        const keys = src !== "avito" && (address || !mapUrl) ? [task.citySlug + ":" + normalizeKey(name, address)] : []
        if (mapUrl) keys.push("url:" + mapKey(mapUrl))
        splitv(phone).forEach((p) => {
          const np = normalizePhone(p)
          if (np) keys.push("p" + np)
        })
        const existing = keys.map((k) => index.get(k)).find(Boolean)
        if (existing) {
          duplicates += 1
          for (const f of CONTACT_FIELDS) existing[f] = union(existing[f], f === "website" ? website : it[f])
          for (const f of DETAIL_FIELDS) {
            if (!existing[f] && it[f] != null) existing[f] = f === "url" ? mapUrl : String(it[f])
          }
          if ((rating || reviewCount) && (!existing.ratingSource || existing.ratingSource === src)) {
            existing.ratingSource = src
            existing.rating ||= rating
            existing.reviewCount ||= reviewCount
          }
          if (!existing.yandexUrl && yandexUrl) existing.yandexUrl = yandexUrl
          if (!existing.gisUrl && gisUrl) existing.gisUrl = gisUrl
          if (!existing.googleUrl && googleUrl) existing.googleUrl = googleUrl
          if (!existing.source.split(", ").includes(sourceLabel)) existing.source += ", " + sourceLabel
          keys.forEach((k) => index.set(k, existing))
          continue
        }
        if (isInCrm(name, phone, mapUrl, src, cityName)) {
          skippedCrm += 1
          continue
        }
        if (addedForSource >= limitRemaining) continue
        const row: ResultItem = {
          key: keys[0],
          name,
          niche,
          city: cityName,
          address,
          rating,
          reviewCount,
          ratingSource: rating || reviewCount ? src : "",
          hours: String(it.hours ?? ""),
          latitude: String(it.latitude ?? ""),
          longitude: String(it.longitude ?? ""),
          category: String(it.category || ""),
          listingTitle: String(it.listingTitle || ""),
          description: String(it.description || ""),
          price: String(it.price || ""),
          url: mapUrl,
          yandexUrl,
          gisUrl,
          googleUrl,
          source: sourceLabel,
          phone,
          email: String(it.email ?? ""),
          contactSource: String(it.contactSource ?? ""),
          telegram: String(it.telegram || ""),
          vk: String(it.vk || ""),
          instagram: String(it.instagram || ""),
          whatsapp: String(it.whatsapp || ""),
          viber: it.viber,
          max: it.max,
          website,
          other: String(it.other || ""),
        }
        list.push(row)
        keys.forEach((k) => index.set(k, row))
        addedForSource += 1
      }
      setResults([...list])
      return { added: addedForSource, skippedSite, skippedCrm, duplicates, unknownWebsite }
    }

    for (const { id: src, label: srcLabel } of sources) {
      let closing: Promise<void> | undefined
      const closeSource = () => {
        if (closing) return closing
        closing = fetch(closeEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ source: src }),
          signal: AbortSignal.timeout(5000),
        }).then(() => {}, () => {}).finally(() => {
          if (pendingClose.current === closing) pendingClose.current = null
        })
        pendingClose.current = closing
        return closing
      }
      run.close = closeSource

      // In an ordinary search, phrases/districts are fallbacks for one source-wide target.
      const tasks = bulk ? plan.tasks : queries.flatMap((query) =>
        (src === "yandex" && districts.length ? districts : [""]).map((district) => ({
          niche, citySlug, cityName, query, district, limit: target,
        }))
      )
      let attempted = 0
      let taskStart = 0
      let collectedForSource = 0
      let failedQueries = 0
      let avitoBlocked = false
      let hitLegacyLimit = false
      let qi = 0
      let offset = 0
      const batchSize = collect ? 5 : 15
      let legacyLimit: number | undefined
      if (src === "avito") {
        appendLog("[Авито] Если в Chrome появится проверка безопасности, пройдите её в открытой вкладке.")
      }
      while (!signal.aborted && collectedForSource < target && qi < tasks.length) {
        attempted = qi + 1
        const task = tasks[qi]
        const { query, district, cityName, citySlug } = task
        const remaining = remainingResults(bulk, target, collectedForSource, task.limit, taskStart)
        const limit = legacyLimit ?? Math.min(batchSize, remaining)
        report(`${cityName} · ${task.niche} · ${srcLabel} · «${query}» · ${task.limit - remaining}/${task.limit}`, completed + qi, failed + failedQueries)
        appendLog(`[${srcLabel}]${bulk ? " " + task.niche + ":" : ""} «${query}», ${[cityName, district].filter(Boolean).join(", ")}, карточки ${offset + 1}–${offset + limit}…${collect ? " (собираю контакты)" : ""}`)
        try {
          const r = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              source: src, query, city: cityName, slug: citySlug, district: district || undefined,
              limit, offset, contacts: collect, websites: sourceGroup === "maps" && scanWebsites,
            }),
            signal,
          })
          const data = await r.json().catch(() => ({}))
          if (signal.aborted) return
          connectionErrors = 0
          if (bulk && [401, 403, 429].includes(r.status)) {
            failedQueries += 1
            parserUnavailable = true
            appendLog(`  ошибка: ${data?.error || "HTTP " + r.status}. Очередь прервана.`, true)
            break
          }
          if (src === "avito" && data.error === "Неизвестный источник") {
            failedQueries += 1
            appendLog("  ошибка: запущена версия парсера без Авито. Перезапустите актуальный parser-server-updated.exe.", true)
            break
          }
          if (data?.code === "SOURCE_BLOCKED" && typeof data.error === "string") {
            failedQueries += 1
            avitoBlocked = src === "avito"
            appendLog(`  ошибка: ${data.error}`, true)
            break
          }
          if (!r.ok || data?.error) throw new Error(data?.error || `HTTP ${r.status}`)
          if (!Array.isArray(data?.items)) throw new Error("Парсер не вернул список карточек")
          const items = data.items as ParserItem[]
          const { added, skippedSite, skippedCrm, duplicates, unknownWebsite } = mergeItems(items, src, srcLabel, remaining, task)
          collectedForSource += added
          const found = collectedForSource
          setProgress((current) => current.map((source) => source.id === src ? { ...source, found } : source))
          appendLog(`  получено ${items.length}, добавлено ${added}, в CRM ${skippedCrm}, повторы ${duplicates}${noWebsite ? `, с сайтом ${skippedSite}` : ""}${unknownWebsite ? `, сайт не удалось проверить ${unknownWebsite}` : ""} (итого ${collectedForSource}/${target})`)
          if (typeof data.warning === "string") appendLog(`  ${data.warning}`, true)
          if ((bulk || src === "avito") && data.code === "SOURCE_BLOCKED") {
            avitoBlocked = src === "avito"
            failedQueries += 1
            break
          }
          if (added < remaining) {
            const validOffset = src === "vk"
              ? data.nextOffset >= offset + items.length && data.nextOffset <= offset + limit
              : data.nextOffset === offset + items.length
            if (Number.isSafeInteger(data.nextOffset) && validOffset && data.nextOffset > offset) {
              offset = data.nextOffset
              continue
            }
            if (data.nextOffset === undefined && offset === 0 && items.length >= limit) {
              if (limit < 200) {
                legacyLimit = Math.min(200, limit * 2)
                continue
              }
              hitLegacyLimit = true
            } else if (data.nextOffset !== null && (data.nextOffset !== undefined || offset > 0)) {
              throw new Error("Парсер вернул неверное смещение следующей порции")
            }
          }
        } catch (e) {
          if (signal.aborted) return
          failedQueries += 1
          const msg = e instanceof Error ? e.message : "Неизвестная ошибка"
          const disconnected = /failed to fetch|networkerror|load failed/i.test(msg)
          const friendly = disconnected
            ? `не удалось подключиться к ${endpoint} (проверьте, что сервер запущен и доступен)`
            : msg
          appendLog(`  ошибка: ${friendly}`, true)
          if (bulk && disconnected && ++connectionErrors >= 3) {
            parserUnavailable = true
            appendLog("Нет связи с парсером. Очередь прервана, найденные компании сохранены в результатах.", true)
            break
          }
        }
        taskStart = collectedForSource
        qi += 1
        offset = 0
        legacyLimit = undefined
      }
      // Only a blocked/unavailable source can end a bulk loop before all its tasks.
      if (bulk) {
        completed += attempted
        skipped += tasks.length - attempted
        failed += failedQueries
        report("Завершение: " + srcLabel)
      }
      if (!avitoBlocked) await closeSource()
      if (signal.aborted) return
      run.close = undefined
      const shortfall = collectedForSource < target
      hasShortfall ||= shortfall
      const reason = avitoBlocked
        ? "поиск приостановлен Авито"
        : failedQueries
        ? `запросы с ошибками: ${failedQueries}`
        : hitLegacyLimit ? "достигнут лимит версии парсера" : "доступные карточки по запросам закончились"
      appendLog(`[${srcLabel}] собрано: ${collectedForSource}/${target}${shortfall ? ` (${reason})` : ""}`, shortfall)
      if (parserUnavailable) {
        skipped = total - completed
        break
      }
    }

    report(parserUnavailable ? "Очередь прервана" : failed ? "Завершено с ошибками" : "Поиск завершён")
    appendLog(parserUnavailable ? "Не все запросы выполнены." : hasShortfall ? "Поиск завершён с недобором." : "Готово.")
    activeRun.current = null
    setRunning(false)
  }

  const stop = () => {
    const run = activeRun.current
    if (!run) return
    activeRun.current = null
    run.controller.abort()
    void run.close?.()
    setQueue((status) => status && { ...status, skipped: status.total - status.finished, current: "Поиск остановлен" })
    appendLog("Поиск остановлен.")
    setRunning(false)
  }

  const toggleSelect = (key: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (checked) next.add(key)
      else next.delete(key)
      return next
    })
  }

  const toggleSelectAll = (checked: boolean) => {
    if (!checked) {
      setSelected(new Set())
      return
    }
    setSelected(new Set(results.map((r) => r.key)))
  }

  const addSelectedToCrm = async () => {
    const toAdd = results.filter((r) => selected.has(r.key))
    if (!toAdd.length) {
      toast.error("Выберите компании для добавления")
      return
    }
    setAdding(true)
    let ok = 0
    let fail = 0
    const addedKeys = new Set<string>()
    for (const r of toAdd) {
      try {
        await saveCompany.mutateAsync({
          values: {
            name: r.name,
            niche: r.niche || niche,
            city: r.city || cityName,
            website: r.website || null,
            yandex_url: r.yandexUrl || null,
            gis_url: r.gisUrl || null,
            contact: r.phone || splitv(r.email)[0] || null,
            telegram: r.telegram || null,
            email: r.email || null,
            vk: r.vk || null,
            instagram: r.instagram || null,
            whatsapp: r.whatsapp || null,
            viber: r.viber || null,
            max: r.max || null,
            other_socials: r.other || null,
            description: r.description || r.category || null,
            observations: [
              r.listingTitle ? `Объявление Авито: ${r.listingTitle}` : "",
              r.price ? `Цена в объявлении: ${r.price}` : "",
              r.address ? `Адрес: ${r.address}` : "",
              r.rating ? `Рейтинг: ${r.rating}` : "",
              r.reviewCount ? `Отзывов: ${r.reviewCount}` : "",
              r.hours ? `Часы работы: ${r.hours}` : "",
              r.latitude && r.longitude ? `Координаты: ${r.latitude}, ${r.longitude}` : "",
              r.googleUrl ? googleNote + r.googleUrl : "",
              r.contactSource ? `Источник контактов: ${r.contactSource}` : "",
            ].filter(Boolean).join("\n") || null,
          },
        })
        ok += 1
        addedKeys.add(r.key)
      } catch {
        fail += 1
      }
    }
    if (addedKeys.size) {
      setResults((prev) => prev.filter((r) => !addedKeys.has(r.key)))
      setSelected((prev) => {
        const next = new Set(prev)
        for (const k of addedKeys) next.delete(k)
        return next
      })
    }
    setAdding(false)
    if (ok) toast.success(`Добавлено в CRM: ${ok}`)
    if (fail) toast.error(`Не удалось добавить: ${fail}`)
  }

  const downloadCsv = () => {
    if (!results.length) return
    const cols: Array<[string, (r: ResultItem, i: number) => string | number]> = [
      ["ID", (_r, i) => i + 1],
      ["Компания", (r) => r.name],
      ["Ниша", (r) => r.niche],
      ["Город", (r) => r.city],
      ["Телефон", (r) => r.phone],
      ["Email", (r) => r.email],
      ["Telegram", (r) => r.telegram],
      ["VK", (r) => r.vk],
      ["Instagram", (r) => r.instagram],
      ["WhatsApp", (r) => r.whatsapp],
      ["Viber", (r) => r.viber],
      ["MAX", (r) => r.max],
      ["Сайт", (r) => r.website],
      ["Карты", (r) => [r.yandexUrl, r.gisUrl, r.googleUrl].filter(Boolean).join("; ")],
      ["Яндекс Карты", (r) => r.yandexUrl],
      ["2ГИС", (r) => r.gisUrl],
      ["Google Maps", (r) => r.googleUrl],
      ["Другие соцсети", (r) => r.other],
      ["Адрес", (r) => r.address],
      ["Рейтинг", (r) => r.rating],
      ["Отзывов", (r) => r.reviewCount],
      ["Источник рейтинга", (r) => SOURCES.find(({ id }) => id === r.ratingSource)?.label ?? ""],
      ["Часы работы", (r) => r.hours],
      ["Широта", (r) => r.latitude],
      ["Долгота", (r) => r.longitude],
      ["Источник контактов", (r) => r.contactSource],
      ["Категория", (r) => r.category],
      ["Название объявления", (r) => r.listingTitle],
      ["Описание объявления", (r) => r.description],
      ["Цена в объявлении", (r) => r.price],
      ["Источник", (r) => r.source],
      ["Ссылка", (r) => r.url],
    ]
    const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`
    const csv = "\ufeff" + cols.map((c) => c[0]).join(";") + "\n" + results.map((r, i) => cols.map((c) => q(c[1](r, i))).join(";")).join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = queue ? "companies_bulk.csv" : `companies_${results[0].niche}_${results[0].city}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const pageCount = queue ? Math.ceil(results.length / BULK_PAGE_SIZE) : 1
  const page = Math.max(0, Math.min(resultsPage, pageCount - 1))
  const visibleResults = queue ? results.slice(page * BULK_PAGE_SIZE, (page + 1) * BULK_PAGE_SIZE) : results
  const allSelected = results.length > 0 && results.every((r) => selected.has(r.key))
  const someSelected = results.some((r) => selected.has(r.key)) && !allSelected
  const selectedCount = results.filter((r) => selected.has(r.key)).length

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title="Поиск компаний"
        description="Поиск компаний на картах, во ВКонтакте и на Авито через локальный парсер"
      />

      <div className="space-y-5">
        <section className="vanto-card p-5">
          <Tabs className="gap-4" value={bulk ? "bulk" : "single"}
            onValueChange={(value) => setBulk(value === "bulk")}>
            <TabsList aria-label="Режим поиска" className="max-w-full">
              <TabsTrigger value="single" className="max-sm:text-xs" disabled={nicheControlsDisabled || adding}>Обычный поиск</TabsTrigger>
              <TabsTrigger value="bulk" className="max-sm:text-xs" disabled={nicheControlsDisabled || adding}>Массовый поиск</TabsTrigger>
            </TabsList>
            <TabsContent value="single">
              <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="niche">Ниша</Label>
                  <select
                    id="niche"
                    className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
                    value={selectedNiche?.id ?? ""}
                    onChange={(e) => setNicheId(Number(e.target.value))}
                    disabled={!selectedNiche || nicheControlsDisabled}
                  >
                    {!selectedNiche && (
                      <option value="">{nichesQuery.isPending ? "Загрузка…" : nichesQuery.isError ? "Ниши недоступны" : "Нет ниш"}</option>
                    )}
                    {niches.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => setNicheForm({ name: "" })} disabled={!nichesQuery.data || nicheControlsDisabled}>
                      <Plus /> Добавить нишу
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => selectedNiche && setNicheForm({ id: selectedNiche.id, name: selectedNiche.name })} disabled={!selectedNiche || nicheControlsDisabled}>
                      <Pencil /> Редактировать нишу
                    </Button>
                  </div>
                  {nichesQuery.isLoadingError && (
                    <div className="flex flex-wrap items-center gap-2">
                      <p role="alert" className="text-sm text-destructive">Не удалось загрузить ниши.</p>
                      <Button size="sm" variant="outline" onClick={() => void nichesQuery.refetch()} disabled={nichesQuery.isFetching}>
                        Повторить
                      </Button>
                    </div>
                  )}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="city">Город</Label>
                  <select
                    id="city"
                    className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
                    value={citySlug}
                    onChange={(e) => setCitySlug(e.target.value)}
                    disabled={running}
                  >
                    {CITIES.map(([name, slug, timeZone]) => (
                      <option key={slug} value={slug}>{name} ({timeZone})</option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="targetPerSource">Компаний на источник</Label>
                  <Input
                    id="targetPerSource"
                    type="number"
                    min={1}
                    max={200}
                    value={targetPerSource}
                    onChange={(e) => setTargetPerSource(e.target.value)}
                    disabled={running}
                  />
                </div>
              </div>

              <div className="mt-4 grid gap-1.5">
                <Label htmlFor="queries">Запросы ниши (по одному в строке)</Label>
                <Textarea
                  id="queries"
                  rows={5}
                  value={queriesText}
                  onChange={(e) => {
                    if (!selectedNiche) return
                    const text = e.target.value
                    setQueryDrafts((drafts) => ({ ...drafts, [selectedNiche.id]: text }))
                  }}
                  disabled={!selectedNiche || nicheControlsDisabled}
                />
                <Button
                  className="justify-self-start"
                  variant="outline"
                  onClick={saveNicheQueries}
                  disabled={!selectedNiche || nicheControlsDisabled || queriesText === savedQueriesText}
                >
                  {saveNiche.isPending && !nicheForm && <Loader2 className="animate-spin" />}
                  Сохранить запросы
                </Button>
              </div>
            </TabsContent>
            <TabsContent value="bulk">
              <BulkSearchFields cities={CITIES} niches={niches} selection={selection} onChange={setSelection}
                loading={nichesQuery.isPending} disabled={nicheControlsDisabled || adding} />
              {nichesQuery.isLoadingError && (
                <Button className="mt-2" size="sm" variant="outline" onClick={() => void nichesQuery.refetch()} disabled={nichesQuery.isFetching}>
                  Повторить загрузку ниш
                </Button>
              )}
            </TabsContent>
          </Tabs>

          <Tabs className="mt-5 gap-4" value={sourceGroup} onValueChange={(value) => {
            if (value === "maps" || value === "social") setSourceGroup(value)
          }}>
            <TabsList aria-label="Источники поиска">
              <TabsTrigger value="maps" disabled={running}>Карты</TabsTrigger>
              <TabsTrigger value="social" disabled={running}>Соцсети</TabsTrigger>
            </TabsList>
            <TabsContent value="maps" className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <label className="flex items-center gap-2">
                <Checkbox checked={useYandex} onCheckedChange={(v) => setUseYandex(v === true)} disabled={running} />
                Яндекс Карты
              </label>
              <label className="flex items-center gap-2">
                <Checkbox checked={use2gis} onCheckedChange={(v) => setUse2gis(v === true)} disabled={running} />
                2ГИС
              </label>
              <label className="flex items-center gap-2">
                <Checkbox checked={useGoogle} onCheckedChange={(v) => setUseGoogle(v === true)} disabled={running} />
                Google Maps
              </label>
            </TabsContent>
            <TabsContent value="social" className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <label className="flex items-center gap-2">
                <Checkbox checked={useVk} onCheckedChange={(v) => setUseVk(v === true)} disabled={running} />
                ВК
              </label>
              <label className="flex items-center gap-2">
                <Checkbox checked={useAvito} onCheckedChange={(v) => setUseAvito(v === true)} disabled={running} />
                Авито
              </label>
            </TabsContent>
          </Tabs>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border/60 pt-4">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={collectContacts || noWebsite || (sourceGroup === "maps" && scanWebsites)} onCheckedChange={(v) => setCollectContacts(v === true)} disabled={running || noWebsite || (sourceGroup === "maps" && scanWebsites)} />
              Собирать контакты из карточек
            </label>
            {sourceGroup === "maps" && (
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={scanWebsites} onCheckedChange={(v) => setScanWebsites(v === true)} disabled={running || noWebsite} />
                Искать контакты на сайтах
              </label>
            )}
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={noWebsite} onCheckedChange={(v) => {
                if (v === true) setScanWebsites(false)
                setNoWebsite(v === true)
              }} disabled={running || (sourceGroup === "maps" && scanWebsites)} />
              Только без сайта в карточке
            </label>
          </div>

          <div className="mt-4 grid max-w-3xl gap-4 sm:grid-cols-2">
            {!bulk && sourceGroup === "maps" && useYandex && (
              <div className="grid min-w-0 content-start gap-1.5">
                <Label htmlFor="search-districts">Районы для Яндекс Карт</Label>
                <Input
                  id="search-districts"
                  value={districtsText}
                  onChange={(e) => setDistrictsText(e.target.value)}
                  placeholder="Через запятую, необязательно"
                  disabled={running}
                />
              </div>
            )}
            <div className="grid min-w-0 content-start gap-1.5">
              <Label htmlFor="server">Адрес сервера парсера</Label>
              <Input
                id="server"
                value={server}
                onChange={(e) => setServer(e.target.value)}
                placeholder={DEFAULT_PARSER_ADDRESS}
                disabled={running}
              />
            </div>
          </div>

          {bulk && (
            <div className="mt-5 rounded-lg bg-accent/65 px-4 py-3 text-sm text-navy" aria-live="polite">
              {bulkError ? (
                <>
                  {bulkError}
                  {companiesQuery.isLoadingError && (
                    <Button className="ml-2" size="sm" variant="outline" disabled={companiesQuery.isFetching}
                      onClick={() => void companiesQuery.refetch()}>Повторить загрузку компаний</Button>
                  )}
                </>
              ) : (
                <>
                  <p className="font-medium tabular-nums">
                    Пар «ниша × город»: {plan.nicheCount * plan.cityCount} · Запросов: {plan.tasks.length * sources.length} · Максимум компаний: {plan.targetPerSource * sources.length}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Фраз: {plan.phraseCount} × городов: {plan.cityCount} × источников: {sources.length}. Поиск по всему городу, без районов. Во время поиска не закрывайте страницу.
                  </p>
                </>
              )}
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Button onClick={runSearch} disabled={(bulk ? Boolean(bulkError) : !selectedNiche) || nicheControlsDisabled || adding}>
              {running ? <Loader2 className="animate-spin" /> : <Search />}
              {bulk ? "Запустить массовый поиск" : "Найти компании"}
            </Button>
            <Button variant="outline" onClick={stop} disabled={!running}>
              <Square className="size-3.5 fill-current" /> Остановить
            </Button>
            <Button variant="outline" onClick={addSelectedToCrm} disabled={!selectedCount || running || adding}>
              {adding ? <Loader2 className="animate-spin" /> : <Plus />}
              Добавить в CRM{selectedCount ? ` (${selectedCount})` : ""}
            </Button>
            <Button variant="outline" onClick={downloadCsv} disabled={!results.length || running || adding}>
              <Download /> Скачать CSV
            </Button>
            {results.length > 0 && (
              <span className="text-sm text-muted-foreground">
                Найдено: {results.length}, с телефоном: {results.filter((r) => r.phone).length}, с email: {results.filter((r) => r.email).length}
              </span>
            )}
          </div>

          <Dialog open={nicheForm !== null} onOpenChange={(open) => !open && !saveNiche.isPending && setNicheForm(null)}>
            {nicheForm && (
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{nicheForm.id === undefined ? "Новая ниша" : "Редактирование ниши"}</DialogTitle>
                </DialogHeader>
                <form
                  className="grid gap-4"
                  onSubmit={(e) => {
                    e.preventDefault()
                    void saveNicheName()
                  }}
                >
                  <div className="grid gap-1.5">
                    <Label htmlFor="niche-name">Название ниши</Label>
                    <Input
                      id="niche-name"
                      value={nicheForm.name}
                      onChange={(e) => setNicheForm({ ...nicheForm, name: e.target.value })}
                      maxLength={300}
                      required
                      disabled={saveNiche.isPending}
                    />
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setNicheForm(null)} disabled={saveNiche.isPending}>
                      Отмена
                    </Button>
                    <Button type="submit" disabled={!nicheForm.name.trim() || saveNiche.isPending}>
                      {saveNiche.isPending && <Loader2 className="animate-spin" />}
                      Сохранить
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            )}
          </Dialog>

          <div className="mt-4">
            {queue && (
              <div role="status" className="mb-3 space-y-1.5 text-sm">
                <div className="flex flex-wrap justify-between gap-2 font-medium tabular-nums">
                  <span>Обработано запросов: {queue.finished} из {queue.total}</span>
                  <span className={cn("text-xs", queue.failed > 0 && "text-destructive")}>
                    Ошибок: {queue.failed} · Пропущено: {queue.skipped}
                  </span>
                </div>
                <div role="progressbar" aria-label="Очередь запросов" aria-valuenow={queue.finished}
                  aria-valuemin={0} aria-valuemax={queue.total} className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${queue.finished / queue.total * 100}%` }} />
                </div>
                <p className="wrap-anywhere text-muted-foreground">{queue.current}</p>
              </div>
            )}
            {progress.map(({ id, label, found, target }) => (
              <div key={id} className="mb-2 grid gap-1">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{label}</span>
                  <span>{found} / {target}</span>
                </div>
                <div
                  role="progressbar"
                  aria-label={label}
                  aria-valuenow={found}
                  aria-valuemin={0}
                  aria-valuemax={target}
                  className="h-1.5 overflow-hidden rounded-full bg-muted"
                >
                  <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${found / target * 100}%` }} />
                </div>
              </div>
            ))}
            <div ref={logPanel} className="mt-2 max-h-32 overflow-auto rounded-md border border-border/60 bg-muted/20 p-2 text-xs text-muted-foreground">
              {log.length ? (
                <pre className="whitespace-pre-wrap font-sans">
                  {log.map((l, i) => (
                    <div key={i} className={cn(l.err && "text-destructive")}>{l.text}</div>
                  ))}
                </pre>
              ) : (
                <span>Лог появится после запуска поиска.</span>
              )}
            </div>
          </div>
        </section>

        <section className="vanto-card overflow-hidden p-0">
          <div className="border-b border-border/60 px-5 py-4">
            <h2 className="font-semibold text-navy">Результаты</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Выберите новые компании, которые хотите добавить в CRM.
            </p>
            {pageCount > 1 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setResultsPage(page - 1)}>Назад</Button>
                <span>Страница {page + 1} из {pageCount}</span>
                <Button variant="outline" size="sm" disabled={page >= pageCount - 1} onClick={() => setResultsPage(page + 1)}>Далее</Button>
                <span className="text-xs text-muted-foreground">«Выбрать все» отмечает компании на всех страницах.</span>
              </div>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead className="bg-muted/30 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">
                    <Checkbox
                      checked={allSelected}
                      indeterminate={someSelected}
                      onCheckedChange={(v) => toggleSelectAll(v === true)}
                      disabled={!results.length || running || adding}
                      aria-label="Выбрать все"
                    />
                  </th>
                  <th className="px-4 py-3 font-medium">Компания</th>
                  <th className="px-4 py-3 font-medium">Ниша</th>
                  <th className="px-4 py-3 font-medium">Город</th>
                  <th className="px-4 py-3 font-medium">Контакты</th>
                  <th className="px-4 py-3 font-medium">Адрес</th>
                  <th className="px-4 py-3 font-medium">Рейтинг</th>
                  <th className="px-4 py-3 font-medium">Источник</th>
                </tr>
              </thead>
              <tbody>
                {results.length ? visibleResults.map((r) => {
                  const contactLines = [
                    ...splitv(r.phone).map((p) => ({ type: "text" as const, text: p })),
                    ...splitv(r.email).map((email) => ({ type: "text" as const, text: email })),
                    ...SOCIAL_LABELS.flatMap(([f, label]) => splitv(r[f]).map((u) => {
                      const href = f === "viber" ? companyContactHref("viber", u) : toHref(u)
                      return href ? { type: "link" as const, text: f === "other" && avitoListingId(href) ? "Авито" : label, href } : { type: "text" as const, text: u }
                    })),
                  ]
                  const mapLinks: Array<[string, string]> = []
                  if (r.yandexUrl) mapLinks.push(["Яндекс Карты", r.yandexUrl])
                  if (r.gisUrl) mapLinks.push(["2ГИС", r.gisUrl])
                  if (r.googleUrl) mapLinks.push(["Google Maps", r.googleUrl])
                  return (
                    <tr key={r.key} className="border-t border-border/50 align-top">
                      <td className="px-4 py-2.5">
                        <Checkbox
                          checked={selected.has(r.key)}
                          onCheckedChange={(v) => toggleSelect(r.key, v === true)}
                          disabled={running || adding}
                          aria-label={`Выбрать ${r.name}`}
                        />
                      </td>
                      <td className="px-4 py-2.5 font-medium text-navy">
                        {r.url ? (
                          <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                            {r.name}
                          </a>
                        ) : r.name}
                        {r.listingTitle && r.listingTitle !== r.name && (
                          <div className="text-xs font-normal text-muted-foreground">{r.listingTitle}</div>
                        )}
                      </td>
                      <td className="px-4 py-2.5">{r.niche || "—"}</td>
                      <td className="px-4 py-2.5">{r.city || "—"}</td>
                      <td className="px-4 py-2.5">
                        {contactLines.length ? (
                          <div className="space-y-0.5 whitespace-nowrap">
                            {contactLines.map((c, i) =>
                              c.type === "link" ? (
                                <div key={i}><a href={c.href} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{c.text}</a></div>
                              ) : (
                                <div key={i}>{c.text}</div>
                              )
                            )}
                            {mapLinks.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {mapLinks.map(([label, href]) => (
                                  <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="inline-flex rounded border border-border bg-muted/40 px-1.5 py-0.5 text-xs text-primary hover:bg-accent">
                                    {label} ↗
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : mapLinks.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {mapLinks.map(([label, href]) => (
                              <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="inline-flex rounded border border-border bg-muted/40 px-1.5 py-0.5 text-xs text-primary hover:bg-accent">
                                {label} ↗
                              </a>
                            ))}
                          </div>
                        ) : <span className="text-muted-foreground">нет данных</span>}
                      </td>
                      <td className="px-4 py-2.5">
                        {r.address || "—"}
                        {r.hours && <div className="text-xs text-muted-foreground">{r.hours}</div>}
                      </td>
                      <td className="px-4 py-2.5">
                        {r.rating || "—"}
                        {r.reviewCount && <div className="text-xs text-muted-foreground">Отзывов: {r.reviewCount}</div>}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {r.source.split(", ").map((s) => (
                            <span key={s} className="inline-flex rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-primary">{s}</span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )
                }) : (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm text-muted-foreground">
                      {running ? "Поиск компаний…" : bulk ? "Выберите ниши и города, затем запустите массовый поиск." : "Выберите нишу и город, затем нажмите «Найти компании»."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>


      </div>
    </div>
  )
}
