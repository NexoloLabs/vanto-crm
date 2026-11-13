"use client"

import { useState } from "react"
import Link from "next/link"
import { Menu, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { UserAvatar } from "@/components/common/user-avatar"
import { useCurrentUser } from "@/components/providers/app-providers"
import { GlobalSearch } from "./global-search"
import { NotificationsBell } from "./notifications-bell"
import { SidebarContent } from "./sidebar"
import { ThemeToggle } from "./theme-toggle"

export function Header() {
  const [open, setOpen] = useState(false)
  const user = useCurrentUser()

  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur-md">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Button
          variant="outline"
          size="icon"
          className="size-10 rounded-xl bg-card lg:hidden"
          onClick={() => setOpen(true)}
          aria-label="Открыть меню"
        >
          <Menu className="size-5" />
        </Button>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="left" className="w-[280px] p-0" showCloseButton={false}>
            <SheetTitle className="sr-only">Меню</SheetTitle>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>

        <div className="min-w-0 flex-1">
          <GlobalSearch />
        </div>

        <Button
          className="hidden h-10 gap-1.5 rounded-xl px-4 shadow-(--shadow-card) sm:inline-flex"
          render={<Link href="/companies?new=1" />}
          nativeButton={false}
        >
          <Plus className="size-4" /> Компания
        </Button>
        <ThemeToggle />
        <NotificationsBell />
        <Link href="/settings" className="hidden rounded-full sm:block" aria-label="Профиль">
          <UserAvatar name={user.profile.full_name || user.email} src={user.profile.avatar_url} className="size-10" />
        </Link>
      </div>
    </header>
  )
}
