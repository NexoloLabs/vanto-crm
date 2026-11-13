"use client"

/**
 * ВРЕМЕННАЯ страница для воспроизведения бага drag&drop в канбане.
 * Удалить после диагностики.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core"
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"

const STATUSES = [
  { value: "a", label: "Колонка A" },
  { value: "b", label: "Колонка B" },
  { value: "c", label: "Колонка C" },
] as const

type Status = (typeof STATUSES)[number]["value"]
type Columns = Record<Status, string[]>
type Item = { id: string; status: Status; position: number; title: string }

const SEED: Item[] = [
  { id: "1", status: "a", position: 1024, title: "Карточка 1" },
  { id: "2", status: "a", position: 2048, title: "Карточка 2" },
  { id: "3", status: "b", position: 1024, title: "Карточка 3" },
  { id: "4", status: "c", position: 1024, title: "Карточка 4" },
]

function group(items: Item[]): Columns {
  const out = { a: [], b: [], c: [] } as Columns
  for (const s of STATUSES) {
    out[s.value] = items
      .filter((i) => i.status === s.value)
      .sort((x, y) => x.position - y.position)
      .map((i) => i.id)
  }
  return out
}

function same(a: Columns, b: Columns) {
  return STATUSES.every((s) => a[s.value].join(",") === b[s.value].join(","))
}

function Card({ title, dragging }: { title: string; dragging?: boolean }) {
  return (
    <div
      className={"group rounded-xl border bg-white p-3 shadow-sm " + (dragging ? "rotate-2 ring-2 ring-blue-400" : "")}
      data-overlay-card={dragging ? "" : undefined}
    >
      <div className="text-sm font-semibold">{title}</div>
      <div className="mt-1 text-xs text-gray-500">Описание карточки</div>
    </div>
  )
}

function SortableCard({ id, title }: { id: string; title: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "opacity-40" : ""}
      data-card-id={id}
      {...attributes}
      {...listeners}
    >
      <Card title={title} />
    </div>
  )
}

function Column({ status, ids, titles }: { status: (typeof STATUSES)[number]; ids: string[]; titles: Record<string, string> }) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status.value}` })
  return (
    <div className="flex w-[240px] shrink-0 flex-col rounded-2xl bg-gray-100">
      <div className="px-3 py-2 text-sm font-semibold">{status.label}</div>
      <div ref={setNodeRef} className={"flex min-h-[120px] flex-1 flex-col gap-2 rounded-xl p-2 " + (isOver ? "bg-blue-50" : "")}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {ids.map((id) => (
            <SortableCard key={id} id={id} title={titles[id] ?? id} />
          ))}
        </SortableContext>
      </div>
    </div>
  )
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export default function Page() {
  const titles = useMemo(() => Object.fromEntries(SEED.map((s) => [s.id, s.title])), [])
  // "server" = данные из кеша react-query, "columns" = локальное состояние канбана
  const [server, setServer] = useState<Item[]>(SEED)
  const [columns, setColumns] = useState<Columns>(() => group(SEED))
  const [activeId, setActiveId] = useState<string | null>(null)
  const [mode, setMode] = useState<"old" | "new">("new")
  const serverRef = useRef<Columns>(() => group(SEED))

  // Проверяемая логика синхронизации
  useEffect(() => {
    const w = window as unknown as { __calls?: unknown[] }
    w.__calls = w.__calls ?? []
    w.__calls.push(["effect", activeId, mode])
    const next = group(server)
    if (mode === "old") {
      if (!activeId) setColumns(next)
      return
    }
    if (activeId || same(serverRef.current, next)) return
    serverRef.current = next
    setColumns(next)
  }, [server, activeId, mode])

  // Логируем каждый коммит: где реально лежит карточка после рендера
  useLayoutEffect(() => {
    const w = window as unknown as { __commitLog?: unknown[] }
    w.__commitLog = w.__commitLog ?? []
    w.__commitLog.push({
      t: Math.round(performance.now()),
      mode,
      columns: JSON.stringify(columns),
      cards: Array.from(document.querySelectorAll("[data-card-id]")).map((el) => ({
        id: (el as HTMLElement).dataset.cardId,
        x: Math.round(el.getBoundingClientRect().left),
        y: Math.round(el.getBoundingClientRect().top),
      })),
    })
  })

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const findColumn = (id: string): Status | null => {
    if (id.startsWith("col:")) return id.slice(4) as Status
    for (const s of STATUSES) if (columns[s.value].includes(id)) return s.value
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
    setActiveId(null)
    if (!over) {
      setColumns(group(server))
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

    const idx = list.indexOf(id)
    const prev = server.find((i) => i.id === list[idx - 1] && i.status === to)?.position
    const next = server.find((i) => i.id === list[idx + 1] && i.status === to)?.position
    let position: number
    if (prev !== undefined && next !== undefined) position = (prev + next) / 2
    else if (prev !== undefined) position = prev + 1024
    else if (next !== undefined) position = next - 1024
    else position = 0

    const current = server.find((i) => i.id === id)
    if (current && current.status === to && current.position === position) return

    startSampling(id)
    await sleep(600) // имитация запроса к серверу + setQueryData
    setServer((items) => items.map((i) => (i.id === id ? { ...i, status: to, position } : i)))
  }

  const active = activeId ? { id: activeId, title: titles[activeId] ?? activeId } : null

  return (
    <main className="min-h-screen p-8">
      <h1 className="mb-2 text-lg font-bold">Тест канбана (dnd-kit)</h1>
      <div className="mb-4 flex items-center gap-2 text-sm">
        <span>Режим:</span>
        {(["old", "new"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={"rounded-md border px-2 py-1 " + (mode === m ? "bg-blue-600 text-white" : "bg-white")}
          >
            {m === "old" ? "старый эффект" : "новый эффект"}
          </button>
        ))}
        <span className="text-gray-500">{mode === "old" ? "безусловная синхронизация" : "синхронизация по изменению данных"}</span>
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setActiveId(null)
          setColumns(group(server))
        }}
      >
        <div className="flex gap-3">
          {STATUSES.map((s) => (
            <Column key={s.value} status={s} ids={columns[s.value]} titles={titles} />
          ))}
        </div>
        <DragOverlay dropAnimation={{ duration: 180 }}>{active ? <Card title={active.title} dragging /> : null}</DragOverlay>
      </DndContext>
    </main>
  )
}

function startSampling(id: string) {
  const w = window as unknown as { __overlayLog?: unknown[] }
  w.__overlayLog = []
  const cardEl = () => document.querySelector(`[data-card-id="${id}"]`)
  const t0 = performance.now()
  function tick() {
    const el = document.querySelector("[data-overlay-card]")
    const r = el?.getBoundingClientRect()
    const card = cardEl()?.getBoundingClientRect()
    w.__overlayLog!.push({
      t: Math.round(performance.now() - t0),
      ox: r ? Math.round(r.left) : null,
      oy: r ? Math.round(r.top) : null,
      cx: card ? Math.round(card.left) : null,
      cy: card ? Math.round(card.top) : null,
    })
    if (performance.now() - t0 < 500) requestAnimationFrame(tick)
  }
  tick()
}
