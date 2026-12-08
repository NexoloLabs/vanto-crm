"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronsUpDown, LogOut, Settings, ShieldCheck, User } from "lucide-react"
import { VantoBrand } from "@/components/brand/panda-logo"
import { UserAvatar } from "@/components/common/user-avatar"
import { useCurrentUser } from "@/components/providers/app-providers"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useTasks } from "@/lib/data/tasks"
import { todayISO } from "@/lib/format"
import { cn } from "@/lib/utils"
import { NAV_SECTIONS, isActive } from "./nav"

function useTaskBadge() {
  const { data } = useTasks()
  if (!data) return 0
  const today = todayISO()
  return data.filter((t) => t.status !== "done" && t.due_date && t.due_date <= today).length
}

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const user = useCurrentUser()
  const taskBadge = useTaskBadge()
  const name = user.profile.full_name || user.email

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-5 pb-4">
        <Link href="/" onClick={onNavigate}>
          <VantoBrand />
        </Link>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title}>
            <div className="px-3 pb-1.5 text-[10.5px] font-semibold tracking-[0.08em] text-muted-foreground/80 uppercase">
              {section.title}
            </div>
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const active = isActive(pathname, item.href)
                const Icon = item.icon
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium transition-colors",
                        active
                          ? "overflow-hidden bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-sidebar-foreground hover:bg-muted hover:text-navy"
                      )}
                    >
                      {active && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-primary" />}
                      <Icon
                        className={cn(
                          "size-[18px] shrink-0",
                          active ? "text-primary" : "text-muted-foreground group-hover:text-navy"
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                      {item.href === "/tasks" && taskBadge > 0 && (
                        <span className="ml-auto rounded-full bg-rose-500 px-1.5 py-px text-[10.5px] font-semibold text-white">
                          {taskBadge}
                        </span>
                      )}
                      {item.href === "/ai-analysis" && (
                        <span className="ml-auto rounded-md bg-violet-100 px-1.5 py-px text-[10px] font-semibold text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
                          AI
                        </span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <DropdownMenu>
          <DropdownMenuTrigger className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
            <UserAvatar name={name} src={user.profile.avatar_url} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-navy">{name}</div>
              <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                {user.role === "admin" ? (
                  <>
                    <ShieldCheck className="size-3" /> Администратор
                  </>
                ) : (
                  <>
                    <User className="size-3" /> Пользователь
                  </>
                )}
              </div>
            </div>
            <ChevronsUpDown className="size-4 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-60">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="truncate">{user.email}</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/settings" onClick={onNavigate} />}>
              <Settings /> Настройки
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => {
                const form = document.createElement("form")
                form.method = "post"
                form.action = "/auth/signout"
                document.body.appendChild(form)
                form.submit()
              }}
            >
              <LogOut /> Выйти
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 border-r border-sidebar-border bg-sidebar lg:block">
      <SidebarContent />
    </aside>
  )
}
