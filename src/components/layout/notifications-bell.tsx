"use client"

import Link from "next/link"
import { AlarmClock, Bell, CheckCheck, CircleAlert, Info, ListChecks } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { useMarkNotifications, useNotifications } from "@/lib/data/library"
import { formatRelative } from "@/lib/format"
import { cn } from "@/lib/utils"

const ICONS: Record<string, typeof Bell> = {
  overdue: CircleAlert,
  reminder: AlarmClock,
  task: ListChecks,
}

export function NotificationsBell() {
  const { data = [] } = useNotifications()
  const mark = useMarkNotifications()
  const unread = data.filter((n) => !n.is_read).length

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            className="relative size-10 rounded-xl bg-card shadow-(--shadow-card)"
            aria-label="Уведомления"
          />
        }
      >
        <Bell className="size-[18px]" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 grid min-w-[18px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] leading-[18px] font-bold text-white ring-2 ring-background">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[360px] gap-0 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="text-sm font-semibold text-navy">Уведомления</div>
          {unread > 0 && (
            <Button variant="ghost" size="xs" onClick={() => mark.mutate("all")}>
              <CheckCheck /> Прочитать все
            </Button>
          )}
        </div>
        <div className="max-h-[420px] overflow-y-auto">
          {data.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">Уведомлений пока нет</div>
          ) : (
            data.map((n) => {
              const Icon = ICONS[n.type] ?? Info
              const content = (
                <div
                  className={cn(
                    "flex gap-3 border-b px-4 py-3 transition-colors last:border-0 hover:bg-muted/60",
                    !n.is_read && "bg-accent/40"
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg",
                      n.type === "overdue" ? "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300" : "bg-accent text-primary"
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium text-navy">{n.title}</div>
                    {n.body && <div className="mt-0.5 truncate text-xs text-muted-foreground">{n.body}</div>}
                    <div className="mt-1 text-[11px] text-muted-foreground">{formatRelative(n.created_at)}</div>
                  </div>
                  {!n.is_read && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" />}
                </div>
              )
              return n.link ? (
                <Link key={n.id} href={n.link} onClick={() => !n.is_read && mark.mutate([n.id])} className="block">
                  {content}
                </Link>
              ) : (
                <button key={n.id} type="button" className="block w-full text-left" onClick={() => mark.mutate([n.id])}>
                  {content}
                </button>
              )
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
