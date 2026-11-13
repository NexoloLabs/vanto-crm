import { COMPLEXITY, STATUS_MAP, TASK_PRIORITIES, scoreCategory, type CompanyStatus } from "@/lib/constants"
import { cn } from "@/lib/utils"

const base = "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset"

export function Pill({ className, children }: { className?: string; children: React.ReactNode }) {
  return <span className={cn(base, className)}>{children}</span>
}

export function StatusBadge({ status, className }: { status: CompanyStatus; className?: string }) {
  const s = STATUS_MAP[status]
  if (!s) return null
  return (
    <span className={cn(base, s.badge, className)}>
      <span className="size-1.5 rounded-full" style={{ background: s.color }} />
      {s.label}
    </span>
  )
}

export function PriorityBadge({ priority }: { priority: string }) {
  const p = TASK_PRIORITIES.find((x) => x.value === priority)
  if (!p) return null
  return <span className={cn(base, p.className)}>{p.label}</span>
}

export function ComplexityBadge({ value }: { value: string }) {
  const c = COMPLEXITY.find((x) => x.value === value)
  if (!c) return null
  return <span className={cn(base, c.className)}>{c.label}</span>
}

export function ScoreBadge({ score, showLabel }: { score: number | null | undefined; showLabel?: boolean }) {
  const c = scoreCategory(score)
  if (!c || score == null) return <span className="text-xs text-muted-foreground">—</span>
  return (
    <span className={cn(base, c.className)} title={c.label}>
      <span className="font-semibold tabular-nums">{score}</span>
      {showLabel && <span>· {c.label}</span>}
    </span>
  )
}

export function PaidBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; className: string }> = {
    yes: { label: "Да", className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25" },
    partial: { label: "Частично", className: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25" },
    no: { label: "Нет", className: "bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-400/25" },
  }
  const v = map[status] ?? map.no!
  return <span className={cn(base, v.className)}>{v.label}</span>
}
