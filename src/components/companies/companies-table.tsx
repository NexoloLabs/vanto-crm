"use client"

import { useMemo, useRef, type CSSProperties } from "react"
import { useRouter } from "next/navigation"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Pin } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { SimpleSelect } from "@/components/common/simple-select"
import type { Company } from "@/lib/types"
import { cn } from "@/lib/utils"
import { COLUMN_MAP, type CompanyColumn, type TablePrefs } from "./columns"
import { CompanyRowActions, type RowActionHandlers } from "./row-actions"
import { useCompanyDetailsHref } from "./company-navigation"

const SELECT_W = 44
const ACTIONS_W = 52
const PAGE_SIZES = [10, 25, 50, 100, 200].map((n) => ({ value: String(n), label: `${n} на странице` }))

function compare(a: string | number | null, b: string | number | null) {
  if (a === b) return 0
  if (a === null || a === "") return 1
  if (b === null || b === "") return -1
  if (typeof a === "number" && typeof b === "number") return a - b
  return String(a).localeCompare(String(b), "ru", { numeric: true })
}

export function sortCompanies(list: Company[], sort: TablePrefs["sort"]) {
  if (!sort) return list
  const col = COLUMN_MAP[sort.id]
  if (!col?.sort) return list
  const get = col.sort
  return [...list].sort((x, y) => {
    const a = get(x)
    const b = get(y)
    // пустые значения всегда в конце
    if ((a === null || a === "") !== (b === null || b === "")) return a === null || a === "" ? 1 : -1
    const r = compare(a, b)
    return sort.desc ? -r : r
  })
}

export function CompaniesTable({
  rows,
  prefs,
  setPrefs,
  page,
  setPage,
  selected,
  setSelected,
  actions,
}: {
  rows: Company[]
  prefs: TablePrefs
  setPrefs: (fn: (p: TablePrefs) => TablePrefs) => void
  page: number
  setPage: (p: number) => void
  selected: Set<string>
  setSelected: (s: Set<string>) => void
  actions: RowActionHandlers
}) {
  const router = useRouter()
  const companyDetailsHref = useCompanyDetailsHref()
  const columns = useMemo(() => {
    const visible = prefs.visible.map((id) => COLUMN_MAP[id]).filter((c): c is CompanyColumn => Boolean(c))
    const pinned = visible.filter((c) => prefs.pinned.includes(c.id))
    const rest = visible.filter((c) => !prefs.pinned.includes(c.id))
    return { pinned, rest, all: [...pinned, ...rest] }
  }, [prefs.visible, prefs.pinned])

  const widthOf = (c: CompanyColumn) => prefs.widths[c.id] ?? c.width
  const leftOffsets = useMemo(() => {
    const map: Record<string, number> = {}
    let left = SELECT_W
    for (const c of columns.pinned) {
      map[c.id] = left
      left += prefs.widths[c.id] ?? c.width
    }
    return map
  }, [columns.pinned, prefs.widths])
  const lastPinned = columns.pinned.at(-1)?.id

  const pageCount = Math.max(1, Math.ceil(rows.length / prefs.pageSize))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = rows.slice(safePage * prefs.pageSize, (safePage + 1) * prefs.pageSize)
  const totalWidth = SELECT_W + ACTIONS_W + columns.all.reduce((s, c) => s + widthOf(c), 0)

  const allOnPage = pageRows.length > 0 && pageRows.every((r) => selected.has(r.id))
  const someOnPage = pageRows.some((r) => selected.has(r.id))

  function toggleAll() {
    const next = new Set(selected)
    if (allOnPage) pageRows.forEach((r) => next.delete(r.id))
    else pageRows.forEach((r) => next.add(r.id))
    setSelected(next)
  }

  function toggleSort(id: string) {
    setPrefs((p) => {
      if (p.sort?.id !== id) return { ...p, sort: { id, desc: false } }
      if (!p.sort.desc) return { ...p, sort: { id, desc: true } }
      return { ...p, sort: null }
    })
  }

  // --- изменение ширины колонок перетаскиванием
  const resizing = useRef<{ id: string; startX: number; startW: number; min: number } | null>(null)
  function startResize(e: React.PointerEvent, c: CompanyColumn) {
    e.preventDefault()
    e.stopPropagation()
    resizing.current = { id: c.id, startX: e.clientX, startW: widthOf(c), min: c.minWidth ?? 70 }
    const onMove = (ev: PointerEvent) => {
      const r = resizing.current
      if (!r) return
      const w = Math.max(r.min, Math.min(600, r.startW + ev.clientX - r.startX))
      setPrefs((p) => ({ ...p, widths: { ...p.widths, [r.id]: Math.round(w) } }))
    }
    const onUp = () => {
      resizing.current = null
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      document.body.style.cursor = ""
    }
    document.body.style.cursor = "col-resize"
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
  }

  function cellStyle(c: CompanyColumn): CSSProperties {
    const w = widthOf(c)
    const style: CSSProperties = { width: w, minWidth: w, maxWidth: w }
    if (c.id in leftOffsets) {
      style.position = "sticky"
      style.left = leftOffsets[c.id]
      style.zIndex = 2
    }
    return style
  }

  const stickyBg = "bg-card group-hover/row:bg-muted/60 group-data-[selected=true]/row:bg-accent"

  return (
    <div className="vanto-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-0 text-[13px]" style={{ width: totalWidth, minWidth: "100%" }}>
          <thead>
            <tr className="text-left text-[11.5px] font-semibold tracking-wide text-muted-foreground uppercase">
              <th className="sticky left-0 z-3 border-b bg-muted/50 px-3 py-3" style={{ width: SELECT_W, minWidth: SELECT_W }}>
                <Checkbox
                  checked={allOnPage}
                  indeterminate={!allOnPage && someOnPage}
                  onCheckedChange={toggleAll}
                  aria-label="Выбрать все на странице"
                />
              </th>
              {columns.all.map((c) => {
                const sorted = prefs.sort?.id === c.id ? prefs.sort : null
                return (
                  <th
                    key={c.id}
                    style={{ ...cellStyle(c), zIndex: c.id in leftOffsets ? 3 : 1 }}
                    className={cn(
                      "group/th relative border-b bg-muted/50 px-3 py-3 whitespace-nowrap select-none",
                      c.id === lastPinned && "shadow-[inset_-1px_0_0_var(--border)]"
                    )}
                  >
                    <button
                      type="button"
                      className="flex max-w-full items-center gap-1 uppercase hover:text-navy"
                      onClick={() => c.sort && toggleSort(c.id)}
                    >
                      {prefs.pinned.includes(c.id) && <Pin className="size-3 shrink-0 text-primary" />}
                      <span className="truncate">{c.label}</span>
                      {c.sort &&
                        (sorted ? (
                          sorted.desc ? (
                            <ArrowDown className="size-3.5 shrink-0 text-primary" />
                          ) : (
                            <ArrowUp className="size-3.5 shrink-0 text-primary" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3 shrink-0 opacity-0 group-hover/th:opacity-60" />
                        ))}
                    </button>
                    <span
                      onPointerDown={(e) => startResize(e, c)}
                      onDoubleClick={() =>
                        setPrefs((p) => {
                          const widths = { ...p.widths }
                          delete widths[c.id]
                          return { ...p, widths }
                        })
                      }
                      className="absolute top-2 right-0 bottom-2 w-1.5 cursor-col-resize rounded-full hover:bg-primary/40"
                      title="Потяните, чтобы изменить ширину (двойной клик — сброс)"
                    />
                  </th>
                )
              })}
              <th className="sticky right-0 z-3 border-b bg-muted/50" style={{ width: ACTIONS_W, minWidth: ACTIONS_W }} />
            </tr>
          </thead>
          <tbody>
            {pageRows.map((r) => {
              const isSel = selected.has(r.id)
              const href = companyDetailsHref(r.id)
              return (
                <tr
                  key={r.id}
                  data-selected={isSel}
                  className="group/row cursor-pointer"
                  onClick={(e) => {
                    const target = e.target
                    // Меню находится в портале, но React передаёт его клики строке.
                    if (!(target instanceof Element) || !e.currentTarget.contains(target)) return
                    if (target.closest("a,button,[role=checkbox],[data-no-row]")) return
                    router.push(href)
                  }}
                >
                  <td className={cn("sticky left-0 z-2 border-b px-3 py-2.5", stickyBg)} data-no-row>
                    <Checkbox
                      checked={isSel}
                      onCheckedChange={() => {
                        const next = new Set(selected)
                        if (isSel) next.delete(r.id)
                        else next.add(r.id)
                        setSelected(next)
                      }}
                      aria-label={`Выбрать ${r.name}`}
                    />
                  </td>
                  {columns.all.map((c) => (
                    <td
                      key={c.id}
                      style={cellStyle(c)}
                      className={cn(
                        "overflow-hidden border-b px-3 py-2.5 text-navy/90",
                        c.id in leftOffsets ? stickyBg : "group-hover/row:bg-muted/60 group-data-[selected=true]/row:bg-accent",
                        c.id === lastPinned && "shadow-[inset_-1px_0_0_var(--border)]"
                      )}
                    >
                      <div className="flex min-w-0 items-center">{c.render(r, href)}</div>
                    </td>
                  ))}
                  <td className={cn("sticky right-0 z-2 border-b px-2 py-1.5", stickyBg)} data-no-row>
                    <CompanyRowActions company={r} handlers={actions} openHref={href} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-3 border-t px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="text-muted-foreground">
          {rows.length === 0
            ? "Нет записей"
            : `${safePage * prefs.pageSize + 1}–${Math.min(rows.length, (safePage + 1) * prefs.pageSize)} из ${rows.length}`}
          {selected.size > 0 && <span className="ml-2 font-medium text-primary">· выбрано {selected.size}</span>}
        </div>
        <div className="flex items-center gap-2">
          <SimpleSelect
            size="sm"
            className="w-[150px]"
            value={String(prefs.pageSize)}
            options={PAGE_SIZES}
            onChange={(v) => {
              setPrefs((p) => ({ ...p, pageSize: Number(v) }))
              setPage(0)
            }}
          />
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon-sm" disabled={safePage === 0} onClick={() => setPage(0)} aria-label="Первая страница">
              <ChevronsLeft />
            </Button>
            <Button variant="outline" size="icon-sm" disabled={safePage === 0} onClick={() => setPage(safePage - 1)} aria-label="Назад">
              <ChevronLeft />
            </Button>
            <span className="px-2 text-muted-foreground tabular-nums">
              {safePage + 1} / {pageCount}
            </span>
            <Button variant="outline" size="icon-sm" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)} aria-label="Вперёд">
              <ChevronRight />
            </Button>
            <Button variant="outline" size="icon-sm" disabled={safePage >= pageCount - 1} onClick={() => setPage(pageCount - 1)} aria-label="Последняя страница">
              <ChevronsRight />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
