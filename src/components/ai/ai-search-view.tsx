"use client"

import { useMemo, useRef, useState } from "react"
import { Download, Loader2, Plus, Search, Square } from "lucide-react"
import { toast } from "sonner"
import { PageHeader } from "@/components/common/page-header"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useCompanies, useSaveCompany } from "@/lib/data/companies"
import { cn } from "@/lib/utils"

const NICHES: Record<string, string[]> = {
  "Клининг": ["клининг", "уборка квартир", "уборка офисов", "генеральная уборка", "уборка после ремонта", "чистка", "мытьё полов", "мытьё окон", "химчистка мебели", "клининговая компания"],
  "Детейлинг": ["детейлинг", "детейлинг центр", "полировка кузова", "керамика на авто", "химчистка салона авто", "оклейка плёнкой", "антигравийная плёнка", "предпродажная подготовка авто", "нанокерамика", "мойка премиум"],
  "Автосервис": ["автосервис", "ремонт автомобилей", "диагностика авто", "замена масла", "шиномонтаж", "кузовной ремонт", "покраска авто", "ремонт подвески", "развал-схождение", "СТО"],
  "Стоматология": ["стоматология", "стоматологическая клиника", "имплантация зубов", "лечение зубов", "отбеливание зубов", "брекеты", "детская стоматология", "протезирование зубов"],
  "Салоны красоты": ["салон красоты", "парикмахерская", "маникюр", "наращивание ресниц", "косметология", "барбершоп", "бровист", "эпиляция"],
  "Ремонт квартир": ["ремонт квартир", "отделка квартир", "ремонт под ключ", "дизайн интерьера", "натяжные потолки", "электромонтаж", "укладка плитки", "установка окон"],
  "Фитнес": ["фитнес клуб", "тренажёрный зал", "йога студия", "бассейн", "персональный тренер", "кроссфит", "танцевальная студия"],
  "Юридические услуги": ["юридические услуги", "адвокат", "юрист", "банкротство физических лиц", "регистрация ООО", "арбитражные споры"],
}

const CITIES: [string, string][] = [
  ["Москва", "moscow"], ["Санкт-Петербург", "spb"], ["Новосибирск", "novosibirsk"], ["Екатеринбург", "ekaterinburg"],
  ["Казань", "kazan"], ["Нижний Новгород", "n_novgorod"], ["Челябинск", "chelyabinsk"], ["Самара", "samara"],
  ["Омск", "omsk"], ["Ростов-на-Дону", "rostov"], ["Уфа", "ufa"], ["Красноярск", "krasnoyarsk"],
  ["Воронеж", "voronezh"], ["Пермь", "perm"], ["Волгоград", "volgograd"], ["Краснодар", "krasnodar"],
  ["Саратов", "saratov"], ["Тюмень", "tyumen"], ["Тольятти", "tolyatti"], ["Ижевск", "izhevsk"],
  ["Барнаул", "barnaul"], ["Иркутск", "irkutsk"], ["Хабаровск", "habarovsk"], ["Владивосток", "vladivostok"],
  ["Сочи", "sochi"], ["Калининград", "kaliningrad"],
]

const CONTACT_FIELDS = ["phone", "telegram", "vk", "instagram", "whatsapp", "website", "other"] as const
type ContactField = (typeof CONTACT_FIELDS)[number]

type ResultItem = {
  key: string
  name: string
  niche: string
  city: string
  address: string
  rating: string
  category: string
  url: string
  source: string
  phone: string
  telegram: string
  vk: string
  instagram: string
  whatsapp: string
  website: string
  other: string
}

type LogEntry = { text: string; err?: boolean }

function normalizeKey(name?: string, address?: string) {
  return `${name || ""}|${address || ""}`.toLowerCase().replace(/\s+/g, " ").trim()
}

function normalizeName(name?: string) {
  return (name || "").toLowerCase().replace(/\s+/g, " ").trim()
}

function normalizePhone(p?: string) {
  return String(p || "").replace(/\D/g, "")
}

const splitv = (s?: string) => String(s || "").split(/;\s*/).map((x) => x.trim()).filter(Boolean)
const union = (a?: string, b?: string) => [...new Set([...splitv(a), ...splitv(b)])].join("; ")

const SOCIAL_LABELS: Array<[ContactField, string]> = [
  ["telegram", "Telegram"],
  ["vk", "VK"],
  ["instagram", "Instagram"],
  ["whatsapp", "WhatsApp"],
  ["website", "Сайт"],
  ["other", "Соцсеть"],
]

export function AISearchView() {
  const nicheNames = useMemo(() => Object.keys(NICHES), [])
  const { data: crmCompanies = [] } = useCompanies()
  const saveCompany = useSaveCompany()
  const [niche, setNiche] = useState(nicheNames[0] || "")
  const [citySlug, setCitySlug] = useState(CITIES[0]?.[1] || "moscow")
  const [queriesText, setQueriesText] = useState((NICHES[nicheNames[0]] || []).join("\n"))
  const [targetPerSource, setTargetPerSource] = useState(5)
  const [collectContacts, setCollectContacts] = useState(true)
  const [useYandex, setUseYandex] = useState(true)
  const [use2gis, setUse2gis] = useState(true)
  const [server, setServer] = useState("http://localhost:3000/search")
  const [running, setRunning] = useState(false)
  const [adding, setAdding] = useState(false)
  const [progress, setProgress] = useState(0)
  const [log, setLog] = useState<LogEntry[]>([])
  const [results, setResults] = useState<ResultItem[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const stoppedRef = useRef(false)

  const crmKeys = useMemo(() => {
    const keys = new Set<string>()
    const names = new Set<string>()
    const phones = new Set<string>()
    for (const c of crmCompanies) {
      const k = normalizeKey(c.name, c.city || undefined)
      const n = normalizeName(c.name)
      if (k) keys.add(k)
      if (n) names.add(n)
      const p = normalizePhone(c.contact || undefined)
      if (p) phones.add(p)
    }
    return { keys, names, phones }
  }, [crmCompanies])

  const cityName = CITIES.find(([, s]) => s === citySlug)?.[0] || citySlug

  const onNicheChange = (value: string) => {
    setNiche(value)
    const qs = NICHES[value] || []
    setQueriesText(qs.join("\n"))
  }

  const appendLog = (text: string, err?: boolean) => {
    setLog((prev) => [...prev, { text, err }])
  }

  const runSearch = async () => {
    const sources: Array<"yandex" | "2gis"> = []
    if (useYandex) sources.push("yandex")
    if (use2gis) sources.push("2gis")
    if (!sources.length) {
      appendLog("Выберите хотя бы один источник.", true)
      toast.error("Выберите хотя бы один источник")
      return
    }
    const queries = queriesText.split("\n").map((s) => s.trim()).filter(Boolean)
    if (!queries.length) {
      appendLog("Добавьте хотя бы один запрос.", true)
      toast.error("Добавьте хотя бы один запрос")
      return
    }
    const srv = server.trim().replace(/\/$/, "")
    if (!srv) {
      appendLog("Укажите адрес сервера парсера.", true)
      toast.error("Укажите адрес сервера парсера")
      return
    }
    const endpoint = srv.endsWith("/search") || srv.endsWith("/api/ai/search") ? srv : `${srv}/search`
    const target = Math.max(1, Number(targetPerSource) || 1)

    stoppedRef.current = false
    setResults([])
    setSelected(new Set())
    setLog([])
    setProgress(0)
    setRunning(true)

    const index = new Map<string, ResultItem>()
    const list: ResultItem[] = []
    let sourcesDone = 0

    const isInCrm = (item: { name?: string; address?: string; phone?: string }) => {
      const k = normalizeKey(item.name, item.address)
      const n = normalizeName(item.name)
      if (k && crmKeys.keys.has(k)) return true
      if (n && crmKeys.names.has(n)) return true
      for (const p of splitv(item.phone)) {
        const np = normalizePhone(p)
        if (np && crmKeys.phones.has(np)) return true
      }
      return false
    }

    const mergeItems = (items: Array<Partial<ResultItem>>, sourceLabel: string, limitRemaining: number): number => {
      let addedForSource = 0
      for (const it of items) {
        const name = String(it.name || "").trim()
        if (!name) continue
        const address = String(it.address || "")
        const phone = String(it.phone || "")
        const keys = [normalizeKey(name, address)]
        splitv(phone).forEach((p) => {
          const np = normalizePhone(p)
          if (np) keys.push("p" + np)
        })
        const existing = keys.map((k) => index.get(k)).find(Boolean)
        if (existing) {
          for (const f of CONTACT_FIELDS) existing[f] = union(existing[f], it[f])
          for (const f of ["address", "rating", "category", "url"] as const) {
            if (!existing[f] && it[f]) existing[f] = String(it[f])
          }
          if (!existing.source.includes(sourceLabel)) existing.source += ", " + sourceLabel
          keys.forEach((k) => index.set(k, existing))
          continue
        }
        if (isInCrm({ name, address, phone })) continue
        if (addedForSource >= limitRemaining) continue
        const row: ResultItem = {
          key: keys[0] || `${normalizeName(name)}:${Date.now()}:${Math.random()}`,
          name,
          niche,
          city: cityName,
          address,
          rating: String(it.rating || ""),
          category: String(it.category || ""),
          url: String(it.url || ""),
          source: sourceLabel,
          phone,
          telegram: String(it.telegram || ""),
          vk: String(it.vk || ""),
          instagram: String(it.instagram || ""),
          whatsapp: String(it.whatsapp || ""),
          website: String(it.website || ""),
          other: String(it.other || ""),
        }
        list.push(row)
        keys.forEach((k) => index.set(k, row))
        addedForSource += 1
      }
      setResults([...list])
      return addedForSource
    }

    for (const src of sources) {
      const srcLabel = src === "yandex" ? "Яндекс" : "2ГИС"
      let collectedForSource = 0
      let qi = 0
      while (!stoppedRef.current && collectedForSource < target && qi < queries.length) {
        const q = queries[qi++]
        appendLog(`[${srcLabel}] «${q}», ${cityName}…${collectContacts ? " (собираю контакты, это займёт время)" : ""}`)
        try {
          const need = Math.max(target - collectedForSource, 1)
          const reqLimit = Math.min(200, Math.max(30, need + 20))
          const r = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ source: src, query: q, city: cityName, slug: citySlug, limit: reqLimit, contacts: collectContacts }),
          })
          const data = await r.json().catch(() => ({}))
          if (!r.ok || data?.error) throw new Error(data?.error || `HTTP ${r.status}`)
          const items = Array.isArray(data?.items) ? (data.items as Array<Partial<ResultItem>>) : []
          const remaining = target - collectedForSource
          const added = mergeItems(items, srcLabel, remaining)
          collectedForSource += added
          appendLog(`  получено ${items.length}, новых для ${srcLabel}: ${added} (итого ${collectedForSource}/${target})`)
        } catch (e) {
          const msg = e instanceof Error ? e.message : "Неизвестная ошибка"
          const friendly = /failed to fetch|networkerror|load failed/i.test(msg)
            ? `не удалось подключиться к ${endpoint} (проверьте, что сервер запущен и доступен)`
            : msg
          appendLog(`  ошибка: ${friendly}`, true)
        }
      }
      // для внешнего parser-server: закрываем окно платформы после её запросов
      const closeEndpoint = endpoint.endsWith("/search") ? endpoint.replace(/\/search$/, "/close") : null
      if (closeEndpoint) fetch(closeEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ source: src }) }).catch(() => {})
      sourcesDone += 1
      setProgress(Math.round((sourcesDone / sources.length) * 100))
      appendLog(`[${srcLabel}] собрано: ${collectedForSource}/${target}${collectedForSource < target && !stoppedRef.current ? " (запросы ниши закончились)" : ""}`)
      if (stoppedRef.current) break
    }

    appendLog(stoppedRef.current ? "Остановлено." : "Готово.")
    setRunning(false)
  }

  const stop = () => {
    stoppedRef.current = true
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
        const socials = [
          r.vk ? `VK: ${r.vk}` : "",
          r.instagram ? `Instagram: ${r.instagram}` : "",
          r.whatsapp ? `WhatsApp: ${r.whatsapp}` : "",
          r.other ? `Другое: ${r.other}` : "",
        ].filter(Boolean).join("\n")
        await saveCompany.mutateAsync({
          values: {
            name: r.name,
            niche: r.niche || niche,
            city: r.city || cityName,
            website: r.website || r.url || null,
            contact: r.phone || null,
            telegram: r.telegram || null,
            description: r.category || null,
            observations: [
              r.address ? `Адрес: ${r.address}` : "",
              r.rating ? `Рейтинг: ${r.rating}` : "",
              socials,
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
      ["Telegram", (r) => r.telegram],
      ["VK", (r) => r.vk],
      ["Instagram", (r) => r.instagram],
      ["WhatsApp", (r) => r.whatsapp],
      ["Сайт", (r) => r.website],
      ["Другие соцсети", (r) => r.other],
      ["Адрес", (r) => r.address],
      ["Рейтинг", (r) => r.rating],
      ["Категория", (r) => r.category],
      ["Источник", (r) => r.source],
      ["Ссылка", (r) => r.url],
    ]
    const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`
    const csv = "\ufeff" + cols.map((c) => c[0]).join(";") + "\n" + results.map((r, i) => cols.map((c) => q(c[1](r, i))).join(";")).join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `companies_${niche}_${cityName}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const allSelected = results.length > 0 && results.every((r) => selected.has(r.key))
  const someSelected = results.some((r) => selected.has(r.key)) && !allSelected
  const selectedCount = results.filter((r) => selected.has(r.key)).length

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title="Поиск компаний"
        description="Поиск компаний в Яндекс Картах и 2ГИС через внешний сервер парсера (parser-server.js)"
      />

      <div className="space-y-5">
        <section className="vanto-card p-5">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="niche">Ниша</Label>
              <select
                id="niche"
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
                value={niche}
                onChange={(e) => onNicheChange(e.target.value)}
                disabled={running}
              >
                {nicheNames.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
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
                {CITIES.map(([name, slug]) => (
                  <option key={slug} value={slug}>{name}</option>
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
                onChange={(e) => setTargetPerSource(Number(e.target.value))}
                disabled={running}
              />
            </div>
          </div>

          <div className="mt-4 grid gap-1.5">
            <Label htmlFor="queries">Запросы ниши (можно править, по одному в строке)</Label>
            <Textarea
              id="queries"
              rows={5}
              value={queriesText}
              onChange={(e) => setQueriesText(e.target.value)}
              disabled={running}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-4">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={useYandex} onCheckedChange={(v) => setUseYandex(v === true)} disabled={running} />
              Яндекс Карты
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={use2gis} onCheckedChange={(v) => setUse2gis(v === true)} disabled={running} />
              2ГИС
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={collectContacts} onCheckedChange={(v) => setCollectContacts(v === true)} disabled={running} />
              Собирать контакты (телефон, соцсети; медленнее)
            </label>
            <div className="ml-auto w-full max-w-xs grid gap-1.5">
              <Label htmlFor="server">Адрес сервера парсера</Label>
              <Input
                id="server"
                value={server}
                onChange={(e) => setServer(e.target.value)}
                placeholder="http://localhost:3000/search"
                disabled={running}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button onClick={runSearch} disabled={running || adding}>
              {running ? <Loader2 className="animate-spin" /> : <Search />}
              Найти компании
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
                Найдено: {results.length}, с телефоном: {results.filter((r) => r.phone).length}
              </span>
            )}
          </div>

          <div className="mt-4">
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-[width] duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-2 max-h-32 overflow-auto rounded-md border border-border/60 bg-muted/20 p-2 text-xs text-muted-foreground">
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
              Данные извлекаются как в leadfinder (включая контакты с карточек). Компании, которые уже есть в CRM, не показываются — выберите нужные и добавьте в базу.
            </p>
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
                {results.length ? results.map((r) => {
                  const contactLines = [
                    ...splitv(r.phone).map((p) => ({ type: "text" as const, text: p })),
                    ...SOCIAL_LABELS.flatMap(([f, label]) =>
                      splitv(r[f]).map((u) => ({ type: /^https?:/.test(u) ? ("link" as const) : ("text" as const), text: label, href: u }))
                    ),
                  ]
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
                          </div>
                        ) : <span className="text-muted-foreground">нет данных</span>}
                      </td>
                      <td className="px-4 py-2.5">{r.address || "—"}</td>
                      <td className="px-4 py-2.5">{r.rating || "—"}</td>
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
                      {running ? "Поиск компаний…" : "Выберите нишу и город, затем нажмите «Найти компании»."}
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
