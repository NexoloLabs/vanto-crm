"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Building2, ListChecks, Search } from "lucide-react"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { useCompanies } from "@/lib/data/companies"
import { useTasks } from "@/lib/data/tasks"
import { STATUS_MAP } from "@/lib/constants"
import { NAV_SECTIONS } from "./nav"

export function GlobalSearch() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const router = useRouter()
  const { data: companies } = useCompanies()
  const { data: tasks } = useTasks()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "л") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const q = query.trim().toLowerCase()
  const companyResults = useMemo(() => {
    if (!companies) return []
    if (!q) return companies.slice(0, 6)
    return companies
      .filter((c) =>
        [c.name, c.niche, c.city, c.contact, c.telegram, c.decision_maker, c.website, String(c.number)]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q))
      )
      .slice(0, 12)
  }, [companies, q])

  const taskResults = useMemo(() => {
    if (!tasks || !q) return []
    return tasks.filter((t) => t.title.toLowerCase().includes(q)).slice(0, 6)
  }, [tasks, q])

  const go = (href: string) => {
    setOpen(false)
    setQuery("")
    router.push(href)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-10 w-full max-w-md items-center gap-2.5 rounded-xl border border-border bg-white px-3.5 text-sm text-muted-foreground shadow-(--shadow-card) transition-colors hover:border-primary/30"
      >
        <Search className="size-4" />
        <span className="flex-1 truncate text-left">Поиск компаний, задач, контактов…</span>
        <kbd className="hidden rounded-md border bg-muted px-1.5 py-0.5 font-sans text-[10.5px] font-medium sm:inline">
          Ctrl K
        </kbd>
      </button>

      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Глобальный поиск"
        description="Поиск по CRM"
        className="sm:max-w-xl"
      >
        <Command shouldFilter={false}>
        <CommandInput placeholder="Название, ниша, город, контакт…" value={query} onValueChange={setQuery} />
        <CommandList>
          <CommandEmpty>Ничего не найдено</CommandEmpty>
          {companyResults.length > 0 && (
            <CommandGroup heading="Компании">
              {companyResults.map((c) => (
                <CommandItem key={c.id} value={`company-${c.id}`} onSelect={() => go(`/companies/${c.id}`)}>
                  <Building2 className="text-muted-foreground" />
                  <span className="truncate font-medium">{c.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {[c.niche, c.city].filter(Boolean).join(" · ")}
                  </span>
                  <span className="ml-auto text-xs text-muted-foreground">{STATUS_MAP[c.status]?.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {taskResults.length > 0 && (
            <CommandGroup heading="Задачи">
              {taskResults.map((t) => (
                <CommandItem key={t.id} value={`task-${t.id}`} onSelect={() => go(`/tasks?task=${t.id}`)}>
                  <ListChecks className="text-muted-foreground" />
                  <span className="truncate">{t.title}</span>
                  {t.company && <span className="ml-auto truncate text-xs text-muted-foreground">{t.company.name}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          <CommandGroup heading="Разделы">
            {NAV_SECTIONS.flatMap((s) => s.items)
              .filter((i) => !q || i.label.toLowerCase().includes(q))
              .map((item) => (
                <CommandItem key={item.href} value={`nav-${item.href}`} onSelect={() => go(item.href)}>
                  <item.icon className="text-muted-foreground" />
                  {item.label}
                </CommandItem>
              ))}
          </CommandGroup>
        </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}
