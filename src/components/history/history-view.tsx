"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { History, Loader2, NotebookPen, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { PageHeader } from "@/components/common/page-header"
import { EmptyState, ErrorState } from "@/components/common/empty-state"
import { SimpleSelect } from "@/components/common/simple-select"
import { UserAvatar } from "@/components/common/user-avatar"
import { HISTORY_TYPES, labelOf } from "@/lib/constants"
import { useAddNote, useHistory, useProfiles } from "@/lib/data/library"
import { formatDateTime, formatLongDate } from "@/lib/format"
import type { HistoryEvent } from "@/lib/types"

const EMPTY = { userId: "", type: "", from: "", to: "" }

export function HistoryView() {
  const [filters, setFilters] = useState(EMPTY)
  const { data: profiles = [] } = useProfiles()
  const { data = [], isLoading, error } = useHistory({
    userId: filters.userId || undefined,
    type: filters.type || undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
    limit: 1000,
  })
  const add = useAddNote()
  const [note, setNote] = useState("")

  const avatars = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])
  const userOptions = profiles.map((p) => ({ value: p.id, label: p.full_name || p.email }))
  const types = HISTORY_TYPES

  const groups = useMemo(() => {
    const out = new Map<string, HistoryEvent[]>()
    for (const h of data) {
      const day = h.created_at.slice(0, 10)
      out.set(day, [...(out.get(day) ?? []), h])
    }
    return [...out.entries()]
  }, [data])

  const set = (k: keyof typeof EMPTY) => (v: string) => setFilters((f) => ({ ...f, [k]: v }))
  const filtered = Object.values(filters).some(Boolean)

  const submit = async () => {
    const text = note.trim()
    if (!text) return
    try {
      await add.mutateAsync({ companyId: null, note: text })
      setNote("")
      toast.success("Заметка добавлена")
    } catch (e) {
      toast.error("Не удалось добавить заметку", { description: (e as Error).message })
    }
  }

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader title="История действий" description="Все изменения в CRM записываются автоматически" />

      <section className="vanto-card mb-5 p-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-medium text-navy">
          <NotebookPen className="size-4 text-primary" /> Заметка в историю
        </div>
        <Textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Например: созвонились с партнёром, договорились сфокусироваться на стоматологиях"
          onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === "Enter" && submit()}
        />
        <div className="mt-2 flex justify-end">
          <Button size="sm" onClick={submit} disabled={!note.trim() || add.isPending}>
            {add.isPending && <Loader2 className="animate-spin" />} Добавить
          </Button>
        </div>
      </section>

      <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-center">
        <SimpleSelect className="h-10 md:w-52" value={filters.userId} onChange={set("userId")} options={userOptions} allowEmpty emptyLabel="Все пользователи" />
        <SimpleSelect className="h-10 md:w-60" value={filters.type} onChange={set("type")} options={types} allowEmpty emptyLabel="Все типы событий" />
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Input type="date" aria-label="С даты" className="h-10 w-40 bg-white" value={filters.from} onChange={(e) => set("from")(e.target.value)} />
          —
          <Input type="date" aria-label="По дату" className="h-10 w-40 bg-white" value={filters.to} onChange={(e) => set("to")(e.target.value)} />
        </div>
        {filtered && (
          <Button variant="ghost" onClick={() => setFilters(EMPTY)}>
            <RotateCcw /> Сбросить
          </Button>
        )}
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : data.length === 0 ? (
        <div className="vanto-card">
          <EmptyState
            icon={History}
            title={filtered ? "Ничего не найдено" : "История пуста"}
            description={filtered ? "Измените фильтры" : "Действия появятся здесь, как только вы начнёте работать с компаниями"}
          />
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map(([day, events]) => (
            <section key={day} className="vanto-card p-4">
              <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {formatLongDate(new Date(`${day}T12:00:00`))}
              </h2>
              <ul className="divide-y">
                {events.map((h) => {
                  const p = h.user_id ? avatars.get(h.user_id) : undefined
                  return (
                    <li key={h.id} className="flex gap-3 py-3">
                      <UserAvatar name={h.user_name ?? p?.full_name ?? p?.email} src={p?.avatar_url} className="size-8" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm whitespace-pre-wrap text-foreground/90">{h.description}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {h.user_name ?? p?.full_name ?? "Система"} · {labelOf(types, h.action_type)} ·{" "}
                          {formatDateTime(h.created_at)}
                          {h.company_id && h.company_name && (
                            <>
                              {" · "}
                              <Link href={`/companies/${h.company_id}`} className="font-medium text-primary hover:underline">
                                {h.company_name}
                              </Link>
                            </>
                          )}
                          {!h.company_id && h.company_name && ` · ${h.company_name}`}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
          {data.length >= 1000 && (
            <p className="text-center text-xs text-muted-foreground">Показаны последние 1000 событий — уточните фильтры.</p>
          )}
        </div>
      )}
    </div>
  )
}
