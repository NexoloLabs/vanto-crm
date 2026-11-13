"use client"

import { useMemo, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Loader2, Upload } from "lucide-react"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { SimpleSelect } from "@/components/common/simple-select"
import { COMPANY_FIELDS, FIELD_MAP, guessField, parseFieldValue } from "@/lib/company-fields"
import { readSpreadsheet } from "@/lib/export"
import { createClient } from "@/lib/supabase/client"
import { companyKeys } from "@/lib/data/companies"
import type { Company } from "@/lib/types"
import { cn } from "@/lib/utils"

const STEPS = ["Файл", "Сопоставление", "Проверка", "Импорт"] as const

const FIELD_OPTIONS = COMPANY_FIELDS.filter((f) => f.importable).map((f) => ({ value: f.key as string, label: f.label }))

interface ParsedRow {
  index: number
  values: Record<string, unknown>
  errors: string[]
  warnings: string[]
  duplicateOf: string | null
  include: boolean
}

const normKey = (s: unknown) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, "")
    .replace(/[\s\-()+/]+/g, "")
    .replace(/\/$/, "")

export function ImportWizard({
  open,
  onOpenChange,
  existing,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  existing: Company[]
}) {
  const qc = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState(0)
  const [file, setFile] = useState<File | null>(null)
  const [headers, setHeaders] = useState<string[]>([])
  const [rows, setRows] = useState<unknown[][]>([])
  const [mapping, setMapping] = useState<string[]>([])
  const [parsed, setParsed] = useState<ParsedRow[]>([])
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<{ ok: number; failed: number; errors: string[] } | null>(null)
  const [dragOver, setDragOver] = useState(false)

  function resetAll() {
    setStep(0)
    setFile(null)
    setHeaders([])
    setRows([])
    setMapping([])
    setParsed([])
    setProgress(0)
    setResult(null)
  }

  async function onFile(f: File) {
    setLoading(true)
    try {
      const data = await readSpreadsheet(f)
      if (data.rows.length === 0) throw new Error("В файле есть только заголовки, строк с данными нет")
      setFile(f)
      setHeaders(data.headers)
      setRows(data.rows)
      const used = new Set<string>()
      setMapping(
        data.headers.map((h) => {
          const g = guessField(h)
          if (!g || used.has(g)) return ""
          used.add(g)
          return g
        })
      )
      setStep(1)
    } catch (e) {
      toast.error("Не удалось прочитать файл", { description: e instanceof Error ? e.message : undefined })
    } finally {
      setLoading(false)
    }
  }

  function validate() {
    if (!mapping.includes("name")) {
      toast.error("Сопоставьте колонку с полем «Компания» — оно обязательно")
      return
    }
    const byName = new Map<string, string>()
    const bySite = new Map<string, string>()
    const byContact = new Map<string, string>()
    for (const c of existing) {
      byName.set(normKey(c.name), c.name)
      if (c.website) bySite.set(normKey(c.website), c.name)
      if (c.contact) byContact.set(normKey(c.contact), c.name)
      if (c.telegram) byContact.set(normKey(c.telegram), c.name)
    }
    const seenInFile = new Map<string, number>()
    const out: ParsedRow[] = rows.map((r, i) => {
      const values: Record<string, unknown> = {}
      const errors: string[] = []
      const warnings: string[] = []
      mapping.forEach((key, col) => {
        if (!key) return
        const field = FIELD_MAP[key]
        if (!field) return
        const { value, error } = parseFieldValue(field, r[col])
        if (value !== undefined && value !== null) values[key] = value
        if (error) (field.type === "status" || field.type === "demo" ? warnings : errors).push(error)
      })
      if (!values.name) errors.push("Пустое название компании")
      let duplicateOf: string | null = null
      if (values.name) {
        duplicateOf =
          byName.get(normKey(values.name)) ??
          (values.website ? bySite.get(normKey(values.website)) : undefined) ??
          (values.contact ? byContact.get(normKey(values.contact)) : undefined) ??
          (values.telegram ? byContact.get(normKey(values.telegram)) : undefined) ??
          null
        const k = normKey(values.name)
        if (!duplicateOf && seenInFile.has(k)) duplicateOf = `строка ${seenInFile.get(k)! + 2} этого файла`
        seenInFile.set(k, i)
      }
      return { index: i, values, errors, warnings, duplicateOf, include: errors.length === 0 && !duplicateOf }
    })
    setParsed(out)
    setStep(2)
  }

  async function runImport() {
    const toInsert = parsed.filter((p) => p.include && p.errors.length === 0)
    if (toInsert.length === 0) {
      toast.error("Нет строк для импорта")
      return
    }
    setStep(3)
    setLoading(true)
    const sb = createClient()
    let ok = 0
    let failed = 0
    const errors: string[] = []
    const BATCH = 200
    for (let i = 0; i < toInsert.length; i += BATCH) {
      const chunk = toInsert.slice(i, i + BATCH).map((p) => p.values)
      const { error } = await sb.from("companies").insert(chunk)
      if (error) {
        failed += chunk.length
        errors.push(error.message)
      } else ok += chunk.length
      setProgress(Math.round(((i + chunk.length) / toInsert.length) * 100))
    }
    setLoading(false)
    setResult({ ok, failed, errors })
    qc.invalidateQueries({ queryKey: companyKeys.all })
    qc.invalidateQueries({ queryKey: ["history"] })
    if (ok) toast.success(`Импортировано компаний: ${ok}`)
    if (failed) toast.error(`Не удалось импортировать: ${failed}`)
  }

  const stats = useMemo(() => {
    const errors = parsed.filter((p) => p.errors.length).length
    const dups = parsed.filter((p) => p.duplicateOf).length
    const selected = parsed.filter((p) => p.include && !p.errors.length).length
    return { errors, dups, selected }
  }, [parsed])

  const mappedCols = mapping.map((k, i) => ({ k, i })).filter((m) => m.k)

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (loading) return
        onOpenChange(o)
        if (!o) setTimeout(resetAll, 200)
      }}
    >
      <DialogContent className="flex max-h-[92vh] flex-col sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-navy">Импорт компаний из CSV / XLSX</DialogTitle>
          <DialogDescription>
            Первая строка файла должна содержать заголовки. Перед импортом можно проверить данные и дубликаты.
          </DialogDescription>
        </DialogHeader>

        <ol className="flex items-center gap-2 text-xs font-medium">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <span
                className={cn(
                  "grid size-6 place-items-center rounded-full border text-[11px]",
                  i < step && "border-primary bg-primary text-white",
                  i === step && "border-primary text-primary",
                  i > step && "text-muted-foreground"
                )}
              >
                {i + 1}
              </span>
              <span className={i === step ? "text-navy" : "text-muted-foreground"}>{s}</span>
              {i < STEPS.length - 1 && <span className="h-px w-6 bg-border sm:w-10" />}
            </li>
          ))}
        </ol>

        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          {step === 0 && (
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragOver(false)
                const f = e.dataTransfer.files[0]
                if (f) onFile(f)
              }}
              className={cn(
                "flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-colors",
                dragOver ? "border-primary bg-primary/5" : "border-border"
              )}
            >
              <div className="grid size-12 place-items-center rounded-2xl bg-accent text-primary">
                {loading ? <Loader2 className="size-6 animate-spin" /> : <Upload className="size-6" />}
              </div>
              <div className="mt-4 font-semibold text-navy">Перетащите файл сюда</div>
              <div className="mt-1 text-sm text-muted-foreground">Поддерживаются .xlsx, .xls и .csv (разделитель «,» или «;»)</div>
              <Button className="mt-5" onClick={() => inputRef.current?.click()} disabled={loading}>
                <FileSpreadsheet /> Выбрать файл
              </Button>
              <input
                ref={inputRef}
                type="file"
                accept=".csv,.xlsx,.xls,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) onFile(f)
                  e.target.value = ""
                }}
              />
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div className="text-sm text-muted-foreground">
                Файл <b className="text-navy">{file?.name}</b>: {headers.length} колонок, {rows.length} строк. Укажите, в какое
                поле CRM попадает каждая колонка. Колонки с «Не импортировать» будут пропущены.
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {headers.map((h, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-xl border bg-card p-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-navy" title={h}>
                        {h}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {rows
                          .slice(0, 3)
                          .map((r) => String(r[i] ?? ""))
                          .filter(Boolean)
                          .join(" · ") || "пусто"}
                      </div>
                    </div>
                    <SimpleSelect
                      size="sm"
                      className="w-[200px]"
                      value={mapping[i]}
                      options={FIELD_OPTIONS}
                      allowEmpty
                      emptyLabel="Не импортировать"
                      onChange={(v) =>
                        setMapping((m) => m.map((x, j) => (j === i ? v : v && x === v ? "" : x)))
                      }
                    />
                  </div>
                ))}
              </div>
              <div>
                <div className="mb-2 text-sm font-semibold text-navy">Предпросмотр (первые 5 строк)</div>
                <div className="overflow-x-auto rounded-xl border">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/60">
                      <tr>
                        {mappedCols.map(({ k, i }) => (
                          <th key={i} className="px-2 py-2 text-left font-semibold whitespace-nowrap">
                            {FIELD_MAP[k]?.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(0, 5).map((r, ri) => (
                        <tr key={ri} className="border-t">
                          {mappedCols.map(({ i }) => (
                            <td key={i} className="max-w-[200px] truncate px-2 py-1.5">
                              {r[i] instanceof Date ? (r[i] as Date).toLocaleDateString("ru-RU") : String(r[i] ?? "")}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {mappedCols.length === 0 && <div className="p-4 text-center text-sm text-muted-foreground">Ни одна колонка не сопоставлена</div>}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border bg-emerald-50 p-3 dark:bg-emerald-500/10">
                  <div className="text-xs text-emerald-700 dark:text-emerald-300">Будет импортировано</div>
                  <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">{stats.selected}</div>
                </div>
                <div className="rounded-xl border bg-amber-50 p-3 dark:bg-amber-500/10">
                  <div className="text-xs text-amber-700 dark:text-amber-300">Возможные дубликаты</div>
                  <div className="text-2xl font-bold text-amber-700 dark:text-amber-300">{stats.dups}</div>
                </div>
                <div className="rounded-xl border bg-rose-50 p-3 dark:bg-rose-500/10">
                  <div className="text-xs text-rose-700 dark:text-rose-300">Строки с ошибками</div>
                  <div className="text-2xl font-bold text-rose-700 dark:text-rose-300">{stats.errors}</div>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Дубликаты (совпадение по названию, сайту или контакту) по умолчанию не импортируются — отметьте их вручную,
                если это разные компании. Строки с ошибками нужно исправить в файле.
              </p>
              <div className="overflow-hidden rounded-xl border">
                <div className="max-h-[45vh] overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-muted">
                      <tr>
                        <th className="w-10 px-2 py-2" />
                        <th className="w-12 px-2 py-2 text-left">Стр.</th>
                        <th className="px-2 py-2 text-left">Компания</th>
                        <th className="px-2 py-2 text-left">Ниша / город</th>
                        <th className="px-2 py-2 text-left">Проверка</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsed.map((p) => (
                        <tr key={p.index} className={cn("border-t", p.errors.length ? "bg-rose-50/60 dark:bg-rose-500/10" : p.duplicateOf && "bg-amber-50/60 dark:bg-amber-500/10")}>
                          <td className="px-2 py-1.5">
                            <Checkbox
                              checked={p.include && !p.errors.length}
                              disabled={p.errors.length > 0}
                              onCheckedChange={(v) =>
                                setParsed((list) => list.map((x) => (x.index === p.index ? { ...x, include: Boolean(v) } : x)))
                              }
                            />
                          </td>
                          <td className="px-2 py-1.5 text-muted-foreground">{p.index + 2}</td>
                          <td className="px-2 py-1.5 font-medium text-navy">{String(p.values.name ?? "—")}</td>
                          <td className="px-2 py-1.5 text-muted-foreground">
                            {[p.values.niche, p.values.city].filter(Boolean).map(String).join(" · ") || "—"}
                          </td>
                          <td className="px-2 py-1.5">
                            {p.errors.map((e) => (
                              <div key={e} className="text-rose-600 dark:text-rose-400">
                                {e}
                              </div>
                            ))}
                            {p.duplicateOf && <div className="text-amber-700 dark:text-amber-300">Похоже на «{p.duplicateOf}»</div>}
                            {p.warnings.map((w) => (
                              <div key={w} className="text-amber-600 dark:text-amber-400">
                                {w}
                              </div>
                            ))}
                            {!p.errors.length && !p.duplicateOf && !p.warnings.length && (
                              <span className="text-emerald-600 dark:text-emerald-400">OK</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col items-center py-10 text-center">
              {loading ? (
                <>
                  <Loader2 className="size-10 animate-spin text-primary" />
                  <div className="mt-4 font-semibold text-navy">Импорт… {progress}%</div>
                  <div className="mt-3 h-2 w-64 overflow-hidden rounded-full bg-muted">
                    <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
                  </div>
                </>
              ) : result ? (
                <>
                  {result.failed === 0 ? (
                    <CheckCircle2 className="size-12 text-emerald-500" />
                  ) : (
                    <AlertTriangle className="size-12 text-amber-500" />
                  )}
                  <div className="mt-4 text-lg font-semibold text-navy">Импортировано: {result.ok}</div>
                  {result.failed > 0 && <div className="text-sm text-rose-600 dark:text-rose-400">Ошибок: {result.failed}</div>}
                  {result.errors.map((e) => (
                    <div key={e} className="mt-1 max-w-lg text-xs text-muted-foreground">
                      {e}
                    </div>
                  ))}
                </>
              ) : null}
            </div>
          )}
        </div>

        <DialogFooter>
          {step === 1 && (
            <>
              <Button variant="outline" onClick={resetAll}>
                Другой файл
              </Button>
              <Button onClick={validate}>Проверить данные</Button>
            </>
          )}
          {step === 2 && (
            <>
              <Button variant="outline" onClick={() => setStep(1)}>
                Назад к сопоставлению
              </Button>
              <Button onClick={runImport} disabled={stats.selected === 0}>
                Импортировать {stats.selected}
              </Button>
            </>
          )}
          {step === 3 && !loading && (
            <Button
              onClick={() => {
                onOpenChange(false)
                setTimeout(resetAll, 200)
              }}
            >
              Готово
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
