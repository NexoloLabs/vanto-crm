"use client"

import Papa from "papaparse"

export type Row = Record<string, string | number | null>

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function stamp() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}`
}

export function exportCSV(rows: Row[], filename: string) {
  // BOM, чтобы Excel корректно открыл кириллицу; разделитель «;» для русской локали Excel
  const csv = Papa.unparse(rows, { delimiter: ";" })
  download(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }), filename.endsWith(".csv") ? filename : `${filename}.csv`)
}

export async function exportXLSX(sheets: { name: string; rows: Row[] }[], filename: string) {
  const XLSX = await import("xlsx")
  const wb = XLSX.utils.book_new()
  for (const s of sheets) {
    const ws = XLSX.utils.json_to_sheet(s.rows)
    const headers = Object.keys(s.rows[0] ?? {})
    ws["!cols"] = headers.map((h) => ({
      wch: Math.min(60, Math.max(h.length + 2, ...s.rows.slice(0, 200).map((r) => String(r[h] ?? "").length + 2))),
    }))
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31))
  }
  const data = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer
  download(
    new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`
  )
}

export function exportJSON(data: unknown, filename: string) {
  download(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), filename)
}

/** Чтение CSV/XLSX-файла в массив строк (первая строка — заголовки) */
export async function readSpreadsheet(file: File): Promise<{ headers: string[]; rows: unknown[][] }> {
  const name = file.name.toLowerCase()
  let matrix: unknown[][]
  if (name.endsWith(".csv") || name.endsWith(".txt") || file.type === "text/csv") {
    const text = await file.text()
    const parsed = Papa.parse<string[]>(text.replace(/^\ufeff/, ""), { skipEmptyLines: "greedy" })
    matrix = parsed.data
  } else {
    const XLSX = await import("xlsx")
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true })
    const ws = wb.Sheets[wb.SheetNames[0]!]
    if (!ws) throw new Error("В файле нет листов")
    matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, blankrows: false, defval: "", raw: true })
  }
  const nonEmpty = matrix.filter((r) => Array.isArray(r) && r.some((c) => String(c ?? "").trim() !== ""))
  if (nonEmpty.length === 0) throw new Error("Файл пустой")
  const headers = (nonEmpty[0] as unknown[]).map((h, i) => String(h ?? "").trim() || `Колонка ${i + 1}`)
  return { headers, rows: nonEmpty.slice(1) }
}
