"use client"

import { useRef, useState } from "react"
import { Download, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { splitContacts } from "@/lib/company-contacts"
import { companyMapLinks } from "@/lib/company-maps"
import { toHref } from "@/lib/format"
import { DEFAULT_PARSER_ADDRESS, PARSER_ADDRESS_KEY, parserEndpoint } from "@/lib/parser-endpoint"
import type { Company } from "@/lib/types"
import { useLocalStorage } from "@/lib/use-local-storage"

type ExportLink = { source: string; name: string; href: string }
const notice = { position: "top-left" } as const

function companyExportLinks(company: Company): ExportLink[] {
  const maps = companyMapLinks(company)
  if (maps.length) return maps
  for (const contact of splitContacts(company.vk)) {
    const href = toHref(contact)
    if (!href) continue
    try {
      const url = new URL(href)
      if (!/^(?:(?:www|m)\.)?vk\.(?:ru|com)$/i.test(url.hostname) || url.username || url.password || url.port ||
          !/^\/[\w.]{1,100}\/?$/.test(url.pathname)) continue
      return [{ source: "vk", name: "ВКонтакте", href: `https://vk.ru${url.pathname.replace(/\/$/, "")}` }]
    } catch {}
  }
  return []
}

function htmlFilename(company: Company, link: ExportLink) {
  const name = company.name.replace(/[<>:"/\\|?*\p{Cc}]/gu, "_").trim().slice(0, 100)
  return `${name || "Компания"}-${company.number}-${link.source}.html`
}

function saveDownload(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

function useMapsDownload() {
  const [address] = useLocalStorage(PARSER_ADDRESS_KEY, DEFAULT_PARSER_ADDRESS)
  const [progress, setProgress] = useState("")
  const running = useRef(false)

  async function download(entries: { company: Company; link?: ExportLink }[]) {
    if (running.current || !entries.length) return
    const skipped = entries.filter(({ link }) => !link).map(({ company }) => company.name)
    const jobs = entries.flatMap(({ company, link }) => link ? [{ company, link }] : [])
    const skippedList = skipped.length > 0 && (
      <div className="mt-1 max-h-40 overflow-auto break-words">
        Пропущены: нет ссылки на карты или ВКонтакте ({skipped.length})
        <ul className="mt-1 list-disc pl-4">{skipped.map((name, i) => <li key={i}>{name}</li>)}</ul>
      </div>
    )
    if (skipped.length) {
      toast.info(entries.length === 1 ? "Добавьте ссылку на карты или ВКонтакте, чтобы скачать данные" : "У части компаний нет источника для выгрузки", {
        ...notice,
        description: entries.length > 1 ? skippedList : undefined,
        duration: entries.length > 1 ? Infinity : 5000,
      })
    }
    if (!jobs.length) return
    const endpoint = parserEndpoint(address, "export-card")
    if (!endpoint) {
      toast.info("Проверьте адрес парсера в разделе «Поиск компаний»", notice)
      return
    }

    running.current = true
    setProgress(`0/${jobs.length}`)
    let completed = 0
    const failed: string[] = []
    try {
      const zip = entries.length > 1 ? await import("@zip.js/zip.js") : null
      const archive = zip && new zip.ZipWriter(new zip.BlobWriter("application/zip"), { level: 0, useWebWorkers: false })
      for (const [index, { company, link }] of jobs.entries()) {
        setProgress(`${index + 1}/${jobs.length}`)
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ source: link.source, url: link.href }),
            signal: AbortSignal.timeout(link.source === "vk" ? 315_000 : 100_000),
          })
          if (response.status === 404) {
            failed.push(`${company.name} — выгрузка недоступна на сервере парсера (HTTP 404)`)
            continue
          }
          if (response.ok && response.headers.get("content-type")?.startsWith("text/html")) {
            const blob = await response.blob()
            const filename = htmlFilename(company, link)
            if (archive && zip) await archive.add(filename, new zip.BlobReader(blob))
            else saveDownload(filename, blob)
            completed++
          } else {
            const result = await response.json().catch(() => null)
            failed.push(`${company.name} — ${result?.error ?? "парсер не вернул HTML"}`)
          }
        } catch (error) {
          if (error instanceof DOMException && error.name === "TimeoutError") {
            failed.push(`${company.name} — превышено время ожидания`)
          } else {
            failed.push(`${company.name} — ${error instanceof TypeError ? "нет связи с локальным парсером" : "не удалось сохранить HTML"}`)
          }
        }
      }
      if (archive) {
        setProgress("ZIP")
        const blob = await archive.close()
        if (completed) saveDownload("Данные компаний.zip", blob)
      }
      if (completed) toast.success(archive ? `HTML в архиве: ${completed} из ${entries.length}` : "HTML передан браузеру", notice)
      if (failed.length) {
        toast.error(`Не удалось выгрузить: ${failed.length}`, {
          ...notice,
          description: <ul className="max-h-40 list-disc overflow-auto break-words pl-4">{failed.map((message, i) => <li key={i}>{message}</li>)}</ul>,
          duration: entries.length > 1 ? Infinity : 8000,
        })
      }
    } catch {
      toast.error("Не удалось подготовить ZIP с данными компаний", notice)
    } finally {
      running.current = false
      setProgress("")
    }
  }

  return { download, progress }
}

export function CompanyMapsDownload({ company }: { company: Company }) {
  const { download, progress } = useMapsDownload()
  const links = companyExportLinks(company)
  if (links.length < 2) {
    return (
      <Button variant="outline" className="bg-card" disabled={Boolean(progress)} onClick={() => void download([{ company, link: links[0] }])}>
        {progress ? <Loader2 className="animate-spin" /> : <Download />} Скачать данные
      </Button>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" className="bg-card" disabled={Boolean(progress)} />}>
        {progress ? <Loader2 className="animate-spin" /> : <Download />} Скачать данные
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-44">
        {links.map((link) => (
          <DropdownMenuItem key={link.source} onClick={() => void download([{ company, link }])}>{link.name}</DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function BulkCompanyMapsDownload({ companies }: { companies: Company[] }) {
  const { download, progress } = useMapsDownload()
  return (
    <Button size="sm" variant="outline" className="bg-card" disabled={Boolean(progress)}
      onClick={() => void download(companies.map((company) => ({ company, link: companyExportLinks(company)[0] })))}>
      {progress ? <Loader2 className="animate-spin" /> : <Download />}
      {progress ? `Скачивание ${progress}` : "Скачать данные"}
    </Button>
  )
}
