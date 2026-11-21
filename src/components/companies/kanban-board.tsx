"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core"
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { CalendarClock, GripVertical, MapPin, MoreHorizontal } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { ScoreBadge } from "@/components/common/badges"
import { COMPANY_STATUSES, STATUS_MAP, type CompanyStatus } from "@/lib/constants"
import { useChangeStatus } from "@/lib/data/companies"
import { formatDate, formatMoney, todayISO } from "@/lib/format"
import type { Company } from "@/lib/types"
import { cn } from "@/lib/utils"
import { CompanyRowActions, type RowActionHandlers } from "./row-actions"
import { useCompanyDetailsHref } from "./company-navigation"

type Columns = Record<CompanyStatus, string[]>

function group(companies: Company[]): Columns {
  const cols = Object.fromEntries(COMPANY_STATUSES.map((s) => [s.value, [] as Company[]])) as Record<CompanyStatus, Company[]>
  for (const c of companies) cols[c.status]?.push(c)
  const out = {} as Columns
  for (const s of COMPANY_STATUSES) {
    out[s.value] = cols[s.value]
      .sort((a, b) => a.position - b.position || b.created_at.localeCompare(a.created_at))
      .map((c) => c.id)
  }
  return out
}

function sameColumns(a: Columns, b: Columns) {
  return COMPANY_STATUSES.every((s) => a[s.value].join("|") === b[s.value].join("|"))
}

function CardBody({ c, handlers, dragging }: { c: Company; handlers?: RowActionHandlers; dragging?: boolean }) {
  const href = useCompanyDetailsHref()(c.id)
  const overdue = c.next_step_date && c.next_step_date < todayISO()
  return (
    <div
      className={cn(
        "group rounded-xl border bg-card p-3 shadow-(--shadow-card) transition-shadow",
        dragging ? "rotate-2 shadow-(--shadow-float) ring-2 ring-primary/30" : "hover:shadow-(--shadow-float)"
      )}
    >
      <div className="flex items-start gap-1.5">
        <GripVertical className="mt-0.5 size-4 shrink-0 cursor-grab text-muted-foreground/50 group-hover:text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <Link
            href={href}
            className="line-clamp-2 text-[13.5px] leading-snug font-semibold text-navy hover:text-primary"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {c.name}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            {c.niche && <span className="truncate">{c.niche}</span>}
            {c.city && (
              <span className="inline-flex items-center gap-0.5">
                <MapPin className="size-3" />
                {c.city}
              </span>
            )}
          </div>
        </div>
        {handlers && (
          <div onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
            <CompanyRowActions
              company={c}
              handlers={handlers}
              openHref={href}
              trigger={
                <Button variant="ghost" size="icon-xs" className="opacity-60 group-hover:opacity-100" aria-label="Действия">
                  <MoreHorizontal />
                </Button>
              }
            />
          </div>
        )}
      </div>
      {c.proposed_product && (
        <div className="mt-2 truncate rounded-md bg-muted/70 px-2 py-1 text-xs text-navy/80">{c.proposed_product}</div>
      )}
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-navy tabular-nums">
          {c.proposed_price != null ? formatMoney(c.proposed_price) : <span className="font-normal text-muted-foreground">Цена —</span>}
        </span>
        <ScoreBadge score={c.ai_score} />
      </div>
      {c.next_step && (
        <div className={cn("mt-2 flex items-start gap-1 border-t pt-2 text-xs", overdue ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground")}>
          <CalendarClock className="mt-px size-3.5 shrink-0" />
          <span className="line-clamp-2">
            {c.next_step_date && <b className="font-medium">{formatDate(c.next_step_date)} · </b>}
            {c.next_step}
          </span>
        </div>
      )}
    </div>
  )
}

function SortableCard({ c, handlers }: { c: Company; handlers: RowActionHandlers }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: c.id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("touch-manipulation", isDragging && "opacity-40")}
      {...attributes}
      {...listeners}
    >
      <CardBody c={c} handlers={handlers} />
    </div>
  )
}

function Column({
  status,
  ids,
  byId,
  handlers,
}: {
  status: (typeof COMPANY_STATUSES)[number]
  ids: string[]
  byId: Map<string, Company>
  handlers: RowActionHandlers
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status.value}` })
  const items = ids.map((id) => byId.get(id)).filter((c): c is Company => Boolean(c))
  const sum = items.reduce((s, c) => s + Number(c.proposed_price ?? 0), 0)
  return (
    <div className="flex w-[280px] shrink-0 flex-col rounded-2xl bg-muted/60">
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <span className="size-2.5 rounded-full" style={{ background: status.color }} />
        <span className="truncate text-[13px] font-semibold text-navy">{status.label}</span>
        <span className="rounded-full bg-card px-1.5 text-[11px] font-semibold text-muted-foreground">{items.length}</span>
        {sum > 0 && <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">{formatMoney(sum)}</span>}
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "flex min-h-[120px] flex-1 flex-col gap-2 rounded-xl p-2 transition-colors",
          isOver && "bg-primary/5 ring-2 ring-primary/20 ring-inset"
        )}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {items.map((c) => (
            <SortableCard key={c.id} c={c} handlers={handlers} />
          ))}
        </SortableContext>
        {items.length === 0 && (
          <div className="grid flex-1 place-items-center rounded-xl border-2 border-dashed border-border/80 py-6 text-xs text-muted-foreground">
            Перетащите сюда
          </div>
        )}
      </div>
    </div>
  )
}

export function KanbanBoard({ companies, handlers }: { companies: Company[]; handlers: RowActionHandlers }) {
  const byId = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies])
  const [columns, setColumns] = useState<Columns>(() => group(companies))
  const [activeId, setActiveId] = useState<string | null>(null)
  const change = useChangeStatus()

  // Синхронизация с данными сервера. Пока идёт перетаскивание или не завершилась
  // мутация смены статуса, локальный порядок колонок считается источником правды:
  // иначе сразу после drop колонки успевали откатиться к старым данным и карточка
  // «улетала» назад (анимация возвращения) до прихода ответа сервера.
  useEffect(() => {
    if (activeId || change.isPending) return
    const next = group(companies)
    setColumns((prev) => (sameColumns(prev, next) ? prev : next))
  }, [companies, activeId, change.isPending])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const findColumn = (id: string): CompanyStatus | null => {
    if (id.startsWith("col:")) return id.slice(4) as CompanyStatus
    for (const s of COMPANY_STATUSES) if (columns[s.value].includes(id)) return s.value
    return null
  }

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id))
  }

  function onDragOver(e: DragOverEvent) {
    const { active, over } = e
    if (!over) return
    const from = findColumn(String(active.id))
    const to = findColumn(String(over.id))
    if (!from || !to || from === to) return
    setColumns((cols) => {
      const fromItems = cols[from].filter((id) => id !== active.id)
      const toItems = [...cols[to]]
      const overIndex = toItems.indexOf(String(over.id))
      toItems.splice(overIndex >= 0 ? overIndex : toItems.length, 0, String(active.id))
      return { ...cols, [from]: fromItems, [to]: toItems }
    })
  }

  async function onDragEnd(e: DragEndEvent) {
    const id = String(e.active.id)
    const over = e.over ? String(e.over.id) : null
    const company = byId.get(id)
    setActiveId(null)
    if (!company || !over) {
      setColumns(group(companies))
      return
    }
    const to = findColumn(over)
    if (!to) return

    let list = [...columns[to]]
    const oldIndex = list.indexOf(id)
    const overIndex = over.startsWith("col:") ? list.length - 1 : list.indexOf(over)
    if (oldIndex !== -1 && overIndex !== -1 && oldIndex !== overIndex) {
      list.splice(oldIndex, 1)
      list.splice(overIndex, 0, id)
    }
    if (oldIndex === -1) list = [...list, id]
    setColumns((cols) => ({ ...cols, [to]: list }))

    // Позиция = середина между соседями (дробные позиции, без перенумерации)
    const idx = list.indexOf(id)
    const prev = idx > 0 ? byId.get(list[idx - 1]!)?.position : undefined
    const next = idx < list.length - 1 ? byId.get(list[idx + 1]!)?.position : undefined
    let position: number
    if (prev !== undefined && next !== undefined) position = (prev + next) / 2
    else if (prev !== undefined) position = prev + 1024
    else if (next !== undefined) position = next - 1024
    else position = 0

    const statusChanged = company.status !== to
    if (!statusChanged && company.position === position) return
    try {
      await change.change([id], to, position)
      if (statusChanged) {
        toast.success(`«${company.name}» → ${STATUS_MAP[to].label}`)
        if (to === "paid" && company.paid_status === "no") {
          toast.info("Зафиксируйте оплату, чтобы она попала в выручку", {
            action: { label: "Записать", onClick: () => handlers.onPayment({ ...company, status: to }) },
          })
        }
      }
    } catch {
      // Сервер отклонил изменение: кеш откатит onError мутации (с тостом),
      // а колонки вернутся к серверным данным через эффект синхронизации выше.
    }
  }

  const active = activeId ? byId.get(activeId) : null

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setActiveId(null)
        setColumns(group(companies))
      }}
      accessibility={{
        screenReaderInstructions: {
          draggable: "Нажмите пробел, чтобы взять карточку. Стрелками перемещайте, пробелом — отпустите, Escape — отмена.",
        },
      }}
    >
      <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex gap-3">
          {COMPANY_STATUSES.map((s) => (
            <Column key={s.value} status={s} ids={columns[s.value]} byId={byId} handlers={handlers} />
          ))}
        </div>
      </div>
      <DragOverlay dropAnimation={{ duration: 180 }}>{active ? <CardBody c={active} dragging /> : null}</DragOverlay>
    </DndContext>
  )
}
