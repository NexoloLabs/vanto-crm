"use client"

import { useMemo, useState, type ComponentProps } from "react"
import Link from "next/link"
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useDndContext,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type CollisionDetection,
  type DragStartEvent,
} from "@dnd-kit/core"
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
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

const detectDrop: CollisionDetection = (args) => {
  if (!args.pointerCoordinates) {
    const targets = args.droppableContainers.filter(({ id }) => id !== args.active.id)
    return closestCorners({ ...args, droppableContainers: targets })
  }

  const hits = pointerWithin(args)
  const column = hits.find(({ id }) => String(id).startsWith("col:"))
  if (!column) return []
  const status = String(column.id).slice(4)
  const card = hits.find(({ id, data }) =>
    !String(id).startsWith("col:") && data?.droppableContainer.data.current?.status === status
  )
  return [card ?? column]
}

function CardBody({ c, handlers, dragging, handle }: {
  c: Company
  handlers?: RowActionHandlers
  dragging?: boolean
  handle?: ComponentProps<"button">
}) {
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
        {handle ? (
          <button
            type="button"
            {...handle}
            aria-label={`Переместить ${c.name}`}
            className="mt-0.5 shrink-0 touch-none cursor-grab rounded text-muted-foreground/60 hover:text-foreground focus-visible:outline-2 disabled:cursor-wait"
          >
            <GripVertical className="size-4" />
          </button>
        ) : <GripVertical className="mt-0.5 size-4 shrink-0 text-muted-foreground/50" />}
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

function SortableCard({ c, handlers, saving }: { c: Company; handlers: RowActionHandlers; saving: boolean }) {
  const { attributes, listeners, setActivatorNodeRef, setNodeRef, transform, transition, isDragging } = useSortable({
    id: c.id,
    data: { status: c.status },
    disabled: { draggable: saving, droppable: false },
  })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(isDragging && "opacity-40")}
    >
      <CardBody c={c} handlers={handlers} handle={{ ...attributes, ...listeners, ref: setActivatorNodeRef, disabled: saving }} />
    </div>
  )
}

function Column({
  status,
  ids,
  byId,
  handlers,
  saving,
}: {
  status: (typeof COMPANY_STATUSES)[number]
  ids: string[]
  byId: Map<string, Company>
  handlers: RowActionHandlers
  saving: boolean
}) {
  const { setNodeRef } = useDroppable({ id: `col:${status.value}`, data: { status: status.value } })
  const { over } = useDndContext()
  const isOver = over?.data.current?.status === status.value
  const items = ids.map((id) => byId.get(id)).filter((c): c is Company => Boolean(c))
  const sum = items.reduce((s, c) => s + Number(c.proposed_price ?? 0), 0)
  return (
    <div ref={setNodeRef} className={cn("flex w-[280px] shrink-0 flex-col rounded-2xl bg-muted/60", isOver && "bg-primary/5 ring-2 ring-primary/20 ring-inset")}>
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <span className="size-2.5 rounded-full" style={{ background: status.color }} />
        <span className="truncate text-[13px] font-semibold text-navy">{status.label}</span>
        <span className="rounded-full bg-card px-1.5 text-[11px] font-semibold text-muted-foreground">{items.length}</span>
        {sum > 0 && <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">{formatMoney(sum)}</span>}
      </div>
      <div className="flex min-h-[120px] flex-1 flex-col gap-2 rounded-xl p-2">
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {items.map((c) => (
            <SortableCard key={c.id} c={c} handlers={handlers} saving={saving} />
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

export function KanbanBoard({ companies, handlers, matchesFilters }: {
  companies: Company[]
  handlers: RowActionHandlers
  matchesFilters: (company: Company) => boolean
}) {
  const byId = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies])
  const columns = useMemo(() => group(companies), [companies])
  const [activeId, setActiveId] = useState<string | null>(null)
  const change = useChangeStatus()

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id))
  }

  async function onDragEnd(e: DragEndEvent) {
    const id = String(e.active.id)
    const company = byId.get(id)
    const to = e.over?.data.current?.status as CompanyStatus | undefined
    setActiveId(null)
    if (!company || !to || !e.over || change.isPending) return

    // До отпускания карточка остаётся в исходной колонке: её узел нужен dnd-kit.
    const statusChanged = company.status !== to
    let list = columns[to]
    const overIndex = list.indexOf(String(e.over.id))
    if (statusChanged) {
      const index = overIndex < 0 ? list.length : overIndex
      list = [...list.slice(0, index), id, ...list.slice(index)]
    } else {
      const oldIndex = list.indexOf(id)
      const nextIndex = overIndex < 0 ? list.length - 1 : overIndex
      if (oldIndex < 0 || oldIndex === nextIndex) return
      list = arrayMove(list, oldIndex, nextIndex)
    }

    // Позиция = середина между соседями (дробные позиции, без перенумерации)
    const idx = list.indexOf(id)
    const prev = idx > 0 ? byId.get(list[idx - 1]!)?.position : undefined
    const next = idx < list.length - 1 ? byId.get(list[idx + 1]!)?.position : undefined
    let position: number
    if (prev !== undefined && next !== undefined) position = (prev + next) / 2
    else if (prev !== undefined) position = prev + 1024
    else if (next !== undefined) position = next - 1024
    else position = 0

    if (!statusChanged && company.position === position) return
    try {
      await change.change([id], to, position)
      if (statusChanged) {
        toast.success(`«${company.name}» → ${STATUS_MAP[to].label}`, {
          description: matchesFilters({ ...company, status: to }) ? undefined : "Карточка скрыта текущими фильтрами.",
        })
        if (to === "paid" && company.paid_status === "no") {
          toast.info("Зафиксируйте оплату, чтобы она попала в выручку", {
            action: { label: "Записать", onClick: () => handlers.onPayment({ ...company, status: to }) },
          })
        }
      }
    } catch {
      // Мутация восстановит кеш и покажет ошибку сохранения.
    }
  }

  const active = activeId ? byId.get(activeId) : null

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={detectDrop}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
      accessibility={{
        screenReaderInstructions: {
          draggable: "Нажмите пробел, чтобы взять карточку. Стрелками перемещайте, пробелом — отпустите, Escape — отмена.",
        },
      }}
    >
      <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex gap-3">
          {COMPANY_STATUSES.map((s) => (
            <Column key={s.value} status={s} ids={columns[s.value]} byId={byId} handlers={handlers} saving={change.isPending} />
          ))}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>{active ? <CardBody c={active} dragging /> : null}</DragOverlay>
    </DndContext>
  )
}
