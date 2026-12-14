import { cn } from "@/lib/utils"
import { CRM_NAME } from "@/lib/brand"

/** Логотип CRM — чёрно-белая панда */
export function PandaLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-9", className)} role="img" aria-label={CRM_NAME}>
      <circle cx="14" cy="15" r="9" fill="#111322" />
      <circle cx="50" cy="15" r="9" fill="#111322" />
      <circle cx="14" cy="15" r="4" fill="#3a3f57" />
      <circle cx="50" cy="15" r="4" fill="#3a3f57" />
      <ellipse cx="32" cy="35" rx="24" ry="22" fill="#ffffff" stroke="#111322" strokeWidth="2.5" />
      <ellipse cx="22.5" cy="33" rx="6.5" ry="8.5" transform="rotate(-28 22.5 33)" fill="#111322" />
      <ellipse cx="41.5" cy="33" rx="6.5" ry="8.5" transform="rotate(28 41.5 33)" fill="#111322" />
      <circle cx="23.5" cy="32" r="2.6" fill="#ffffff" />
      <circle cx="40.5" cy="32" r="2.6" fill="#ffffff" />
      <circle cx="24.2" cy="31.4" r="1" fill="#111322" />
      <circle cx="41.2" cy="31.4" r="1" fill="#111322" />
      <ellipse cx="32" cy="42" rx="3.6" ry="2.6" fill="#111322" />
      <path d="M28.5 46.5c1.2 1.6 5.8 1.6 7 0" fill="none" stroke="#111322" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export function VantoBrand({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="grid size-10 place-items-center rounded-xl bg-card ring-1 ring-border shadow-(--shadow-card)">
        <PandaLogo className="size-8" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-[15px] font-bold tracking-tight text-navy">{CRM_NAME}</div>
          <div className="text-[11px] text-muted-foreground">Продажи цифровых решений</div>
        </div>
      )}
    </div>
  )
}
