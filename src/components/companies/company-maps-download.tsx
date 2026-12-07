"use client"

import { useRef, useState } from "react"
import { Download, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { companyMapLinks } from "@/lib/company-maps"
import { DEFAULT_PARSER_ADDRESS, PARSER_ADDRESS_KEY, parserEndpoint, resolveParserEndpoint } from "@/lib/parser-endpoint"
import type { Company } from "@/lib/types"
import { useLocalStorage } from "@/lib/use-local-storage"

type MapLink = ReturnType<typeof companyMapLinks>[number]
const notice = { position: "top-left" } as const

function saveHtml(company: Company, link: MapLink, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  const name = company.name.replace(/[<>:"/\\|?*\p{Cc}]/gu, "_").trim().slice(0, 100)
  anchor.href = url
  anchor.download = `${name || "Компания"}-${company.number}-${link.source}.html`
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

function useMapsDownload() {
  const [address] = useLocalStorage(PARSER_ADDRESS_KEY, DEFAULT_PARSER_ADDRESS)
  const [progress, setProgress] = useState("")
  const running = useRef(false)

  async function download(entries: { company: Company; link?: MapLink }[]) {
    if (running.current || !entries.length) return
    const skipped = entries.filter(({ link }) => !link).map(({ company }) => company.name)
    const jobs = entries.flatMap(({ company, link }) => link ? [{ company, link }] : [])
    const skippedList = skipped.length > 0 && (
      <div className="mt-1 max-h-40 overflow-auto break-words">
        Пропущены, нет ссылок на карты ({skipped.length})
        <ul className="mt-1 list-disc pl-4">{skipped.map((name, i) => <li key={i}>{name}</li>)}</ul>
      </div>
    )
    if (skipped.length) {
      toast.info(entries.length === 1 ? "Добавьте ссылку на карты, чтобы скачать данные компании" : "У части компаний нет ссылок на карты", {
        ...notice,
        description: entries.length > 1 ? skippedList : undefined,
        duration: entries.length > 1 ? Infinity : 5000,
      })
    }
    if (!jobs.length) return
    const configuredEndpoint = parserEndpoint(address, "export-card")
    if (!configuredEndpoint) {
      toast.info("Проверьте адрес парсера в разделе «Поиск компаний»", notice)
      return
    }

    running.current = true
    let completed = 0
    let interrupted = ""
    const failed: string[] = []
    try {
      const endpoint = await resolveParserEndpoint(configuredEndpoint)
      for (const [index, { company, link }] of jobs.entries()) {
        setProgress(`${index + 1}/${jobs.length}`)
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ source: link.source, url: link.href }),
            signal: AbortSignal.timeout(100_000),
          })
          if (response.status === 404) {
            interrupted = "Запустите обновлённый парсер, чтобы скачать данные"
            break
          }
          if (response.ok && response.headers.get("content-type")?.startsWith("text/html")) {
            saveHtml(company, link, await response.blob())
            completed++
          } else {
            const result = await response.json().catch(() => null)
            failed.push(`${company.name} — ${result?.error ?? "парсер не вернул HTML"}`)
          }
        } catch (error) {
          if (error instanceof DOMException && error.name === "TimeoutError") {
            failed.push(`${company.name} — превышено время ожидания`)
            continue
          }
          interrupted = "Запустите локальный парсер и попробуйте снова"
          break
        }
      }
      if (interrupted) toast.info(interrupted, notice)
      if (completed) toast.success(`Файлов передано браузеру: ${completed}`, notice)
      if (failed.length) {
        toast.error(`Не удалось выгрузить: ${failed.length}`, {
          ...notice,
          description: <ul className="max-h-40 list-disc overflow-auto break-words pl-4">{failed.map((message, i) => <li key={i}>{message}</li>)}</ul>,
          duration: failed.length > 1 ? Infinity : 8000,
        })
      }
    } finally {
      running.current = false
      setProgress("")
    }
  }

  return { download, progress }
}

export function CompanyMapsDownload({ company }: { company: Company }) {
  const { download, progress } = useMapsDownload()
  const links = companyMapLinks(company)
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
      onClick={() => void download(companies.map((company) => ({ company, link: companyMapLinks(company)[0] })))}>
      {progress ? <Loader2 className="animate-spin" /> : <Download />}
      {progress ? `Скачивание ${progress}` : "Скачать данные с карт"}
    </Button>
  )
}
