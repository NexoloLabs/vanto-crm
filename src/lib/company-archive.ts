import type { Company } from "./types"
import { exportGroups, type ExportLink } from "./company-export"

type Result = {
  link: ExportLink
  issue?: string
  saved?: { path: string; raw?: string; text: string; resolved: string }
}

export type Download = { filename: string; count: number; issues: string[]; blob?: Blob }

const html = (value: string) => value.replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)

function report(company: Company, results: Result[]) {
  const name = html(company.name)
  const sections = results.map(({ link, saved, issue }) => {
    const status = !saved ? "Ошибка" : issue ? "Частично" : "Получено"
    const destination = saved?.resolved && saved.resolved !== link.href ? " → " + saved.resolved : ""
    const snapshot = saved ? '<p><a href="' + saved.path + '">Снимок HTML</a>' +
      (saved.raw ? ' · <a href="' + saved.raw + '">Исходный HTML (текст)</a>' : "") + "</p>" : ""
    return '<section><h2>' + html(link.name) + '</h2><strong>' + status + "</strong><p>" +
      html(link.href + destination) + "</p>" + (issue ? '<p class="issue">' + html(issue) + "</p>" : "") +
      snapshot + (saved ? "<pre>" + html(saved.text) + "</pre>" : "") + "</section>"
  })
  return '<!doctype html><html lang="ru"><head><meta charset="utf-8">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>' + name + '</title><style>' +
    'body{font:16px/1.55 system-ui,sans-serif;max-width:860px;margin:auto;padding:20px;color:#19283b;background:#f3f6fa;overflow-wrap:anywhere}' +
    'section{padding:20px;background:white;border-radius:12px;margin:16px 0}h2{margin:0}pre{white-space:pre-wrap;font:inherit}' +
    'a{color:#1454a5}.issue{color:#904200}</style></head><body><main><h1>' + name + "</h1><p>CRM №" +
    html(String(company.number)) + " · " + html(company.niche?.trim() || "Без ниши") + " · " +
    html(company.city?.trim() || "Без города") + "</p><p>Выгрузка: " + new Date().toISOString() + " · Получено источников: " +
    results.filter(r => r.saved).length + " из " + results.length + "</p>" +
    (results.some(r => r.link.source === "website") ?
      "<p>Сайты: текст и метаданные исходной страницы без запуска JavaScript. Для карт и VK сохранены доступные разделы.</p>" : "") +
    (sections.join("") || '<p class="issue">В CRM нет ссылок на карты, VK или сайт.</p>') + "</main></body></html>"
}

const connection = "Нет связи с парсером. Проверьте запуск и разрешённый адрес CRM (configure.cmd)."

export async function fetchSource(endpoint: string, link: ExportLink) {
  const time = link.source === "vk" ? 315_000 : link.source === "website" ? 35_000 : 100_000
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source: link.source, url: link.href }),
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(time),
  })
  if (response.status === 404) throw new Error("Обновите локальный парсер и проверьте его адрес.")
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(typeof result?.error === "string" ? result.error : "Парсер ответил HTTP " + response.status)
  }
  return response
}

export function failure(error: unknown) {
  if (error instanceof DOMException && error.name === "TimeoutError") return "Истекло время ожидания источника."
  if (error instanceof TypeError) return connection
  return error instanceof Error ? error.message : "Не удалось получить данные."
}

// One browser tab per family (VK and maps have independent budgets), two static
// website requests. Only the URL and provider cross the local parser boundary.
async function collect(endpoint: string, links: ExportLink[], save: (path: string, data: Blob) => Promise<void>, advance: () => void) {
  const rows: Result[] = links.map(link => ({ link, issue: link.error }))
  const websites = rows.filter(r => r.link.source === "website")
  const maps = rows.filter(r => !["website", "vk"].includes(r.link.source))
  const vk = rows.filter(r => r.link.source === "vk")
  async function lane(queue: Result[]) {
    for (let row = queue.shift(); row; row = queue.shift()) {
      try {
        if (row.issue) continue
        const response = await fetchSource(endpoint, row.link)
        if (!response.headers.get("content-type")?.startsWith("multipart/form-data")) {
          throw new Error("Неизвестный формат ответа. Обновите локальный парсер.")
        }
        const form = await response.formData()
        const snapshot = form.get("snapshot"), original = form.get("original")
        if (!(snapshot instanceof Blob) || !snapshot.size) throw new Error("Парсер не вернул HTML.")
        const stem = String(rows.indexOf(row) + 1).padStart(2, "0") + "-" + row.link.source
        const path = stem + ".html"
        const raw = original instanceof Blob ? stem + ".raw.html.txt" : undefined
        await save(path, snapshot)
        row.saved = { path, text: String(form.get("text") || ""), resolved: String(form.get("resolved") || "") }
        row.issue = String(form.get("warning") || "") || undefined
        if (raw && original instanceof Blob) {
          await save(raw, original)
          row.saved.raw = raw
        } else if (row.link.source === "website") row.issue = "Не получен исходный HTML."
      } catch (error) {
        row.issue = failure(error)
      } finally {
        advance()
      }
    }
  }
  await Promise.all([lane(maps), lane(vk), lane(websites), lane(websites)])
  return rows
}

export async function downloadGroups(companies: Company[], endpoint: string, progress: (value: string) => void, receive: (result: Download) => void) {
  const zip = await import("@zip.js/zip.js")
  const groups = exportGroups(companies)
  for (const [i, { filename, entries }] of groups.entries()) {
    const issues: string[] = []
    const group = "ZIP " + (i + 1) + "/" + groups.length
    try {
      const writer = new zip.ZipWriter(new zip.BlobWriter("application/zip"), { level: 0, useWebWorkers: false })
      for (const [j, { folder, company, links }] of entries.entries()) {
        const label = group + " · компания " + (j + 1) + "/" + entries.length
        let finished = 0
        progress(label)
        const rows = await collect(endpoint, links, async (path, data) => {
          await writer.add(folder + "/" + path, new zip.BlobReader(data))
        }, () => progress(label + " · источники " + (++finished) + "/" + links.length))
        if (!rows.length) issues.push(folder + ": нет ссылок на карты, VK или сайт.")
        for (const { link, issue } of rows) if (issue) issues.push(folder + " · " + link.name + ": " + issue)
        await writer.add(folder + "/Отчёт.html", new zip.TextReader(report(company, rows)))
      }
      progress(group + " · упаковка")
      receive({ filename, count: entries.length, issues, blob: await writer.close() })
    } catch {
      receive({ filename, count: entries.length, issues: [...issues, "Не удалось собрать архив."] })
    }
  }
}
