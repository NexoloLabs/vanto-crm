"use client"

import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import {
  Building2,
  Columns3,
  ChevronDown,
  Download,
  Filter,
  KanbanSquare,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Search,
  Table2,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { parseCompanyNumbers } from "./company-id-filter"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { PageHeader } from "@/components/common/page-header"
import { EmptyState, ErrorState } from "@/components/common/empty-state"
import { SimpleSelect } from "@/components/common/simple-select"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { COMPANY_STATUSES, DEMO_STATUSES, PAID_STATUSES, STATUS_MAP, type CompanyStatus } from "@/lib/constants"
import { useChangeStatus, useCompanies, useDeleteCompanies } from "@/lib/data/companies"
import { COMPANY_FIELDS, displayValue } from "@/lib/company-fields"
import { companyMapLinks } from "@/lib/company-maps"
import { exportCSV, exportXLSX, stamp, type Row } from "@/lib/export"
import { BulkCompanyMapsDownload } from "./company-maps-download"
import { useLocalStorage } from "@/lib/use-local-storage"
import type { Company } from "@/lib/types"
import { cn } from "@/lib/utils"
import { COMPANY_COLUMNS, DEFAULT_PREFS, type TablePrefs } from "./columns"
import { CompaniesTable, sortCompanies } from "./companies-table"
import {
  EMPTY_FILTERS,
  PRESET_LABELS,
  activeFilterCount,
  applyFilters,
  filtersFromParams,
  uniqueValues,
  writeFilters,
  type CompanyFilters,
} from "./filters"
import { ImportWizard } from "./import-wizard"
import { KanbanBoard } from "./kanban-board"
import { useCompanyActions } from "./use-company-actions"
import { CompanyListQuery } from "./company-navigation"

const NO_COMPANIES: Company[] = []

const SCORE_OPTIONS = [
  { value: "very_high", label: "90–100 · очень высокий" },
  { value: "high", label: "70–89 · высокий" },
  { value: "medium", label: "40–69 · средний" },
  { value: "low", label: "0–39 · низкий" },
  { value: "none", label: "Без оценки" },
]

function toRows(list: Company[], kind: "csv" | "xlsx"): Row[] {
  return list.map((company) => {
    const row: Row = {}
    for (const field of COMPANY_FIELDS) {
      row[field.label] = displayValue(company, field)
      if (kind === "csv" && field.key === "website") {
        row["Карты"] = companyMapLinks(company).map(({ href }) => href).join("; ")
      }
    }
    return row
  })
}

function replaceListParams(params: URLSearchParams) {
  window.history.replaceState(null, "", params.size ? `/companies?${params}` : "/companies")
}

export function CompaniesView() {
  const sp = useSearchParams()
  const { data: companies = NO_COMPANIES, isLoading, error } = useCompanies()
  const spKey = sp.toString()
  const filters = useMemo(() => filtersFromParams(new URLSearchParams(spKey)), [spKey])
  const [prefs, setPrefs] = useLocalStorage<TablePrefs>("companies-table", DEFAULT_PREFS)
  const [preferredView, setPreferredView] = useLocalStorage<"table" | "kanban">("companies-view:/companies", "table")
  const viewParam = sp.get("view")
  const view = viewParam === "table" || viewParam === "kanban" ? viewParam : preferredView
  const pageParam = Number(sp.get("page"))
  const page = Number.isSafeInteger(pageParam) && pageParam > 1 ? pageParam - 1 : 0
  const [openFilterList, setOpenFilterList] = useState<"niches" | "cities" | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [idDraft, setIdDraft] = useState("")
  const [idInput, setIdInput] = useState("")
  const [importOpen, setImportOpen] = useState(false)
  const [bulkDelete, setBulkDelete] = useState(false)
  const { handlers, dialogs, openCreate } = useCompanyActions()
  const changeStatus = useChangeStatus()
  const remove = useDeleteCompanies()

  const createRequested = sp.get("new") === "1"
  useEffect(() => {
    if (!createRequested) return
    const params = new URLSearchParams(window.location.search)
    if (params.get("new") !== "1") return
    openCreate()
    params.delete("new")
    replaceListParams(params)
  }, [createRequested, openCreate])

  const returnParams = new URLSearchParams(spKey)
  returnParams.delete("new")
  returnParams.set("view", view)

  const companyNumbers = useMemo(() => parseCompanyNumbers(idInput), [idInput])
  const invalidDraft = useMemo(() => Boolean(idDraft.trim()) && parseCompanyNumbers(idDraft) === null, [idDraft])
  const invalidIds = Boolean(idInput) && companyNumbers === null
  const filtered = useMemo(
    () => {
      const matches = applyFilters(companies, filters)
      return idInput ? matches.filter((company) => companyNumbers?.has(company.number)) : matches
    },
    [companies, filters, idInput, companyNumbers],
  )
  const sorted = useMemo(() => sortCompanies(filtered, prefs.sort), [filtered, prefs.sort])
  const niches = useMemo(() => uniqueValues(companies, "niche"), [companies])
  const cities = useMemo(() => uniqueValues(companies, "city"), [companies])
  const filterCount = activeFilterCount(filters) + Number(Boolean(idInput))

  // Отсеиваем скрытые записи до пользовательских действий, а не после отрисовки.
  const [previousFiltered, setPreviousFiltered] = useState(filtered)
  if (previousFiltered !== filtered) {
    setPreviousFiltered(filtered)
    if (selected.size > 0) {
      const ids = new Set(filtered.map((company) => company.id))
      const next = new Set([...selected].filter((id) => ids.has(id)))
      if (next.size !== selected.size) setSelected(next)
    }
  }

  function update(patch: Partial<CompanyFilters> | ((current: CompanyFilters) => Partial<CompanyFilters>)) {
    const params = new URLSearchParams(window.location.search)
    const current = filtersFromParams(params)
    writeFilters(params, { ...current, ...(typeof patch === "function" ? patch(current) : patch) })
    params.delete("page")
    replaceListParams(params)
  }

  function applyIdFilter(input: string) {
    setIdInput(input.trim())
    setSelected(new Set())
    setBulkDelete(false)
    setPage(0)
  }

  function clearFilters() {
    if (idInput) applyIdFilter("")
    setIdDraft("")
    setOpenFilterList(null)
    update({ ...EMPTY_FILTERS, q: filters.q })
  }

  function setPage(page: number) {
    const params = new URLSearchParams(window.location.search)
    if (page > 0) params.set("page", String(page + 1))
    else params.delete("page")
    replaceListParams(params)
  }

  function setView(view: "table" | "kanban") {
    setPreferredView(view)
    const params = new URLSearchParams(window.location.search)
    params.set("view", view)
    replaceListParams(params)
  }

  async function bulkStatus(status: CompanyStatus) {
    const ids = [...selected]
    try {
      await changeStatus.change(ids, status)
      toast.success(`Статус «${STATUS_MAP[status].label}» установлен для ${ids.length} компаний`)
      setSelected(new Set())
    } catch {
      /* toast в мутации */
    }
  }

  async function doExport(kind: "csv" | "xlsx", onlySelected: boolean) {
    const list = onlySelected ? sorted.filter((c) => selected.has(c.id)) : sorted
    if (list.length === 0) return toast.error("Нет данных для экспорта")
    const name = `vanto-companies_${stamp()}`
    try {
      const rows = toRows(list, kind)
      if (kind === "csv") exportCSV(rows, name)
      else await exportXLSX([{ name: "Компании", rows }], name)
      toast.success(`Экспортировано компаний: ${list.length}`)
    } catch (e) {
      toast.error("Ошибка экспорта", { description: e instanceof Error ? e.message : undefined })
    }
  }

  const toggleVisible = (id: string) =>
    setPrefs((p) => ({
      ...p,
      visible: p.visible.includes(id) ? p.visible.filter((v) => v !== id) : COMPANY_COLUMNS.map((c) => c.id).filter((c) => c === id || p.visible.includes(c)),
    }))
  const togglePinned = (id: string) =>
    setPrefs((p) => ({ ...p, pinned: p.pinned.includes(id) ? p.pinned.filter((v) => v !== id) : [...p.pinned, id] }))

  const statusChips = (
    <div className="flex flex-wrap gap-1.5">
      {COMPANY_STATUSES.map((s) => {
        const active = filters.statuses.includes(s.value)
        const count = companies.filter((c) => c.status === s.value).length
        return (
          <button
            key={s.value}
            type="button"
            onClick={() =>
              update({ statuses: active ? filters.statuses.filter((x) => x !== s.value) : [...filters.statuses, s.value] })
            }
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
              active ? "border-primary bg-primary/10 text-primary" : "bg-card text-navy/80 hover:border-primary/40"
            )}
          >
            <span className="size-2 rounded-full" style={{ background: s.color }} />
            {s.label}
            <span className="text-muted-foreground">{count}</span>
          </button>
        )
      })}
    </div>
  )

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Все компании"
        description={
          isLoading
            ? "Загрузка…"
            : `${companies.length} компаний в базе${filtered.length !== companies.length ? `, показано ${filtered.length}` : ""}`
        }
        actions={
          <>
            <div className="flex rounded-lg border bg-card p-0.5">
              <Button
                size="sm"
                variant={view === "table" ? "secondary" : "ghost"}
                onClick={() => setView("table")}
                className={cn(view === "table" && "bg-accent text-primary")}
              >
                <Table2 /> Таблица
              </Button>
              <Button
                size="sm"
                variant={view === "kanban" ? "secondary" : "ghost"}
                onClick={() => setView("kanban")}
                className={cn(view === "kanban" && "bg-accent text-primary")}
              >
                <KanbanSquare /> Канбан
              </Button>
            </div>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload /> Импорт
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" />}>
                <Download /> Экспорт
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Текущий список ({sorted.length})</DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => doExport("xlsx", false)}>Excel (.xlsx)</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => doExport("csv", false)}>CSV (.csv)</DropdownMenuItem>
                </DropdownMenuGroup>
                {selected.size > 0 && (
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Выбранные ({selected.size})</DropdownMenuLabel>
                    <DropdownMenuItem onClick={() => doExport("xlsx", true)}>Excel (.xlsx)</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => doExport("csv", true)}>CSV (.csv)</DropdownMenuItem>
                  </DropdownMenuGroup>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button onClick={openCreate} className="vanto-gradient border-0 text-white">
              <Plus /> Компания
            </Button>
          </>
        }
      />

      {/* Панель инструментов */}
      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filters.q}
            onChange={(e) => update({ q: e.target.value })}
            placeholder="Поиск по названию, нише, городу, контактам, заметкам…"
            className="h-9 bg-card pl-9"
          />
          {filters.q && (
            <button
              type="button"
              onClick={() => update({ q: "" })}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-navy"
              aria-label="Очистить поиск"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Popover>
            <PopoverTrigger render={<Button variant="outline" className="bg-card" />}>
              <Filter /> Фильтры
              {filterCount > 0 && (
                <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] text-white">{filterCount}</span>
              )}
            </PopoverTrigger>
            <PopoverContent align="start" aria-label="Фильтры компаний" className="max-h-[min(var(--available-height,100dvh),calc(100dvh_-_1rem))] w-[380px] max-w-[calc(100dvw_-_1rem)] gap-1.5 p-2">
              <div className="shrink-0 px-1 text-sm font-semibold text-navy">Фильтры</div>
              <div className="min-h-0 min-w-0 space-y-2 overflow-x-hidden overflow-y-auto overscroll-contain px-1 py-0.5">
                <div className="min-w-0 space-y-0.5">
                  <label htmlFor="company-id-filter" className="text-xs font-medium text-muted-foreground">ID компаний</label>
                  <Textarea
                    id="company-id-filter"
                    value={idDraft}
                    onChange={(event) => setIdDraft(event.target.value)}
                    placeholder="Например: 647; 648; 650"
                    rows={1}
                    className="min-h-9 resize-none py-1.5"
                    aria-invalid={invalidDraft}
                    aria-describedby="company-id-filter-help"
                  />
                  <p id="company-id-filter-help" className="text-[11px] leading-tight text-muted-foreground">
                    Через «;», запятую, пробел или новую строку.
                  </p>
                  <Button size="sm" variant="outline" onClick={() => applyIdFilter(idDraft)}>Применить ID</Button>
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-medium text-muted-foreground">Срез</div>
                    <SimpleSelect
                      size="sm"
                      value={filters.preset}
                      allowEmpty
                      emptyLabel="Все"
                      options={Object.entries(PRESET_LABELS).map(([value, label]) => ({ value, label }))}
                      onChange={(v) => update({ preset: v as CompanyFilters["preset"] })}
                    />
                  </div>
                  <CompanyFilterChecklist label="Ниши" id="company-filter-niches" options={niches} values={filters.niches}
                    open={openFilterList === "niches"} onOpenChange={(open) => setOpenFilterList((current) => open ? "niches" : current === "niches" ? null : current)}
                    onChange={(change) => update((current) => ({ niches: change(current.niches) }))} />
                  <CompanyFilterChecklist label="Города" id="company-filter-cities" options={cities} values={filters.cities}
                    open={openFilterList === "cities"} onOpenChange={(open) => setOpenFilterList((current) => open ? "cities" : current === "cities" ? null : current)}
                    onChange={(change) => update((current) => ({ cities: change(current.cities) }))} />
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-medium text-muted-foreground">Демонстрация</div>
                    <SimpleSelect size="sm" value={filters.demo} allowEmpty emptyLabel="Все" options={DEMO_STATUSES} onChange={(v) => update({ demo: v })} />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-medium text-muted-foreground">Оплата</div>
                    <SimpleSelect size="sm" value={filters.paid} allowEmpty emptyLabel="Все" options={PAID_STATUSES} onChange={(v) => update({ paid: v })} />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-medium text-muted-foreground">AI-оценка лида</div>
                    <SimpleSelect size="sm" value={filters.score} allowEmpty emptyLabel="Любая" options={SCORE_OPTIONS} onChange={(v) => update({ score: v as CompanyFilters["score"] })} />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={filters.demoOnly} onCheckedChange={(v) => update({ demoOnly: Boolean(v) })} />
                  Только демо-записи
                </label>
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-muted-foreground">Статусы</div>
                  {statusChips}
                </div>
              </div>
              <Button variant="ghost" size="sm" className="w-full shrink-0" onClick={clearFilters} disabled={filterCount === 0}>
                <RotateCcw /> Сбросить фильтры
              </Button>
            </PopoverContent>
          </Popover>

          {view === "table" && (
            <Popover>
              <PopoverTrigger render={<Button variant="outline" className="bg-card" />}>
                <Columns3 /> Колонки
              </PopoverTrigger>
              <PopoverContent align="end" className="w-[300px] p-0">
                <div className="flex items-center justify-between border-b px-3 py-2.5">
                  <span className="text-sm font-semibold text-navy">Колонки таблицы</span>
                  <Button variant="ghost" size="xs" onClick={() => setPrefs(() => DEFAULT_PREFS)}>
                    <RotateCcw /> Сбросить
                  </Button>
                </div>
                <div className="max-h-[360px] overflow-y-auto p-1.5">
                  {COMPANY_COLUMNS.map((c) => {
                    const visible = prefs.visible.includes(c.id)
                    const pinned = prefs.pinned.includes(c.id)
                    return (
                      <div key={c.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted">
                        <Checkbox
                          checked={visible}
                          disabled={c.id === "name"}
                          onCheckedChange={() => toggleVisible(c.id)}
                          id={`col-${c.id}`}
                        />
                        <label htmlFor={`col-${c.id}`} className="flex-1 cursor-pointer truncate text-sm">
                          {c.label}
                        </label>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          disabled={!visible}
                          onClick={() => togglePinned(c.id)}
                          title={pinned ? "Открепить" : "Закрепить слева"}
                          className={pinned ? "text-primary" : "text-muted-foreground"}
                        >
                          {pinned ? <PinOff /> : <Pin />}
                        </Button>
                      </div>
                    )
                  })}
                </div>
                <div className="border-t px-3 py-2 text-xs text-muted-foreground">
                  Ширину меняйте, перетаскивая край заголовка. Настройки сохраняются в браузере.
                </div>
              </PopoverContent>
            </Popover>
          )}

          {filterCount > 0 && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X /> Сбросить ({filterCount})
            </Button>
          )}
        </div>
      </div>

      {/* Активные фильтры */}
      {filterCount > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5 text-xs">
          {idInput && <FilterChip label={invalidIds ? "ID: проверьте список" : `ID: ${companyNumbers?.size ?? 0}`} onRemove={() => { setIdDraft(""); applyIdFilter("") }} />}
          {filters.preset && <FilterChip label={PRESET_LABELS[filters.preset]} onRemove={() => update({ preset: "" })} />}
          {filters.statuses.map((s) => (
            <FilterChip key={s} label={STATUS_MAP[s]?.label ?? s} onRemove={() => update({ statuses: filters.statuses.filter((x) => x !== s) })} />
          ))}
          {filters.niches.length > 0 && <FilterChip label={filters.niches.length === 1 ? `Ниша: ${filters.niches[0]}` : `Ниши: ${filters.niches.length}`} onRemove={() => update({ niches: [] })} />}
          {filters.cities.length > 0 && <FilterChip label={filters.cities.length === 1 ? `Город: ${filters.cities[0]}` : `Города: ${filters.cities.length}`} onRemove={() => update({ cities: [] })} />}
          {filters.demo && <FilterChip label={`Демо: ${DEMO_STATUSES.find((d) => d.value === filters.demo)?.label}`} onRemove={() => update({ demo: "" })} />}
          {filters.paid && <FilterChip label={`Оплата: ${PAID_STATUSES.find((d) => d.value === filters.paid)?.label}`} onRemove={() => update({ paid: "" })} />}
          {filters.score && <FilterChip label={`AI: ${SCORE_OPTIONS.find((d) => d.value === filters.score)?.label}`} onRemove={() => update({ score: "" })} />}
          {filters.demoOnly && <FilterChip label="Демо-записи" onRemove={() => update({ demoOnly: false })} />}
        </div>
      )}

      {/* Массовые действия */}
      {invalidIds && (
        <p role="alert" className="mb-3 text-sm text-destructive">Некорректный список ID. Используйте только целые положительные ID, без диапазонов и текста.</p>
      )}

      {idInput && !invalidIds && view === "table" && selected.size === 0 && filtered.length > 0 && (
        <Button size="sm" variant="outline" className="mb-3 bg-card" onClick={() => setSelected(new Set(filtered.map((company) => company.id)))}>
          Выбрать все ({filtered.length})
        </Button>
      )}

      {selected.size > 0 && view === "table" && (
        <div className="sticky top-16 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-primary/20 bg-accent px-3 py-2 shadow-(--shadow-card)">
          <span className="text-sm font-medium text-primary">Выбрано: {selected.size}</span>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button size="sm" variant="outline" className="bg-card" />}>
              <Tag /> Изменить статус
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              {COMPANY_STATUSES.map((s) => (
                <DropdownMenuItem key={s.value} onClick={() => bulkStatus(s.value)}>
                  <span className="size-2 rounded-full" style={{ background: s.color }} />
                  {s.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button size="sm" variant="outline" className="bg-card" />}>
              <Download /> Экспорт
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => doExport("xlsx", true)}>Excel (.xlsx)</DropdownMenuItem>
              <DropdownMenuItem onClick={() => doExport("csv", true)}>CSV (.csv)</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <BulkCompanyMapsDownload companies={sorted.filter((company) => selected.has(company.id))} />
          {selected.size < filtered.length && (
            <Button size="sm" variant="outline" className="bg-card" onClick={() => setSelected(new Set(filtered.map((company) => company.id)))}>
              Выбрать все ({filtered.length})
            </Button>
          )}
          <Button size="sm" variant="outline" className="bg-card text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300" onClick={() => setBulkDelete(true)}>
            <Trash2 /> Удалить
          </Button>
          <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setSelected(new Set())}>
            Снять выделение
          </Button>
        </div>
      )}

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <div className="vanto-card space-y-2 p-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : companies.length === 0 ? (
        <div className="vanto-card">
          <EmptyState
            icon={Building2}
            title="Компаний пока нет"
            description="Добавьте первую компанию вручную или импортируйте свою таблицу из Excel / CSV."
            action={
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setImportOpen(true)}>
                  <Upload /> Импорт
                </Button>
                <Button onClick={openCreate}>
                  <Plus /> Добавить компанию
                </Button>
              </div>
            }
          />
        </div>
      ) : view === "kanban" ? (
        <CompanyListQuery value={returnParams.toString()}>
          <KanbanBoard
            companies={filtered}
            handlers={handlers}
            matchesFilters={(company) => (!idInput || companyNumbers?.has(company.number) === true) && applyFilters([company], filters).length > 0}
          />
        </CompanyListQuery>
      ) : filtered.length === 0 ? (
        <div className="vanto-card">
          <EmptyState
            icon={Search}
            title="Ничего не найдено"
            description="Попробуйте изменить запрос или сбросить фильтры."
            action={
              <Button variant="outline" onClick={() => update(EMPTY_FILTERS)}>
                <RotateCcw /> Сбросить всё
              </Button>
            }
          />
        </div>
      ) : (
        <CompanyListQuery value={returnParams.toString()}>
          <CompaniesTable
            rows={sorted}
            prefs={prefs}
            setPrefs={(fn) => setPrefs((p) => fn(p))}
            page={page}
            setPage={setPage}
            selected={selected}
            setSelected={setSelected}
            actions={handlers}
          />
        </CompanyListQuery>
      )}

      {dialogs}
      <ImportWizard open={importOpen} onOpenChange={setImportOpen} existing={companies} />
      <ConfirmDialog
        open={bulkDelete}
        onOpenChange={setBulkDelete}
        title={`Удалить ${selected.size} компаний?`}
        description="Компании будут удалены вместе с платежами и AI-анализами. Действие нельзя отменить."
        onConfirm={async () => {
          try {
            await remove.mutateAsync([...selected])
            toast.success(`Удалено компаний: ${selected.size}`)
            setSelected(new Set())
          } catch (e) {
            toast.error("Не удалось удалить", { description: e instanceof Error ? e.message : undefined })
          }
        }}
      />
    </div>
  )
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/5 py-0.5 pr-1 pl-2.5 font-medium text-primary">
      {label}
      <button type="button" onClick={onRemove} className="rounded-full p-0.5 hover:bg-primary/10" aria-label="Убрать фильтр">
        <X className="size-3" />
      </button>
    </span>
  )
}

function CompanyFilterChecklist({ label, id, options, values, open, onOpenChange, onChange }: {
  label: string
  id: string
  options: string[]
  values: string[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onChange: (change: (current: string[]) => string[]) => void
}) {
  const [query, setQuery] = useState("")
  const search = query.trim().toLocaleLowerCase("ru")
  const visible = [...new Set([...values, ...options])].filter((value) => value.toLocaleLowerCase("ru").includes(search))

  return (
    <div className="min-w-0 space-y-0.5">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <Popover open={open} onOpenChange={(next) => {
        if (next) setQuery("")
        onOpenChange(next)
      }}>
        <PopoverTrigger render={<Button type="button" size="sm" variant="outline" />}
          aria-label={`${label}: ${values.length ? `выбрано ${values.length}` : "все"}`}
          className="w-full justify-between px-2 font-normal">
          <span className="truncate">{values.length === 1 ? values[0] : values.length ? `Выбрано: ${values.length}` : "Все"}</span>
          <ChevronDown aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent id={id} align="start" aria-label={label}
          className="max-h-[min(var(--available-height,100dvh),14rem)] w-[max(var(--anchor-width,0px),10rem)] max-w-[calc(100dvw_-_1rem)] gap-1 p-1.5">
          <Input aria-label={`Поиск: ${label.toLocaleLowerCase("ru")}`} value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Найти…" className="h-7 shrink-0 px-1.5 text-xs" />
          <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain">
            {!visible.length && <p className="px-1 text-xs text-muted-foreground">Нет вариантов</p>}
            {visible.map((value) => (
              <label key={value} className="flex min-h-7 cursor-pointer items-start gap-1.5 px-0.5 py-1 text-xs">
                <Checkbox checked={values.includes(value)} onCheckedChange={(checked) => onChange((current) => checked ? [...new Set([...current, value])] : current.filter((item) => item !== value))} />
                <span className="min-w-0 break-words">{value}</span>
              </label>
            ))}
          </div>
          {values.length > 0 && <Button type="button" variant="ghost" size="sm" className="h-6 shrink-0 self-start px-1 text-xs"
            onClick={() => onChange(() => [])}>Очистить</Button>}
        </PopoverContent>
      </Popover>
    </div>
  )
}
