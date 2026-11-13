"use client"

import { Star } from "lucide-react"
import { cn } from "@/lib/utils"

export function CategoryFilter({
  categories,
  value,
  onChange,
  counts,
  favorites,
}: {
  categories: readonly { value: string; label: string }[]
  value: string
  onChange: (v: string) => void
  counts: Record<string, number>
  favorites: number
}) {
  const items = [
    { value: "", label: "Все", count: counts.__all ?? 0 },
    { value: "__fav", label: "Избранное", count: favorites },
    ...categories.map((c) => ({ ...c, count: counts[c.value] ?? 0 })),
  ]
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1">
      {items.map((c) => (
        <button
          key={c.value || "__all"}
          onClick={() => onChange(c.value)}
          className={cn(
            "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition",
            value === c.value
              ? "bg-primary text-primary-foreground ring-primary"
              : "bg-white text-muted-foreground ring-border hover:text-navy"
          )}
        >
          {c.value === "__fav" && <Star className="size-3.5" />}
          {c.label}
          <span className={cn("text-xs tabular-nums", value === c.value ? "opacity-80" : "opacity-60")}>{c.count}</span>
        </button>
      ))}
    </div>
  )
}

export function countByCategory<T extends { category: string }>(items: T[]) {
  const out: Record<string, number> = { __all: items.length }
  for (const i of items) out[i.category] = (out[i.category] ?? 0) + 1
  return out
}
