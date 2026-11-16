import {
  BarChart3,
  BookOpenText,
  Boxes,
  Building2,
  History,
  LayoutDashboard,
  ListChecks,
  MessageSquareText,
  Search,
  Settings,
  Sparkles,
  KanbanSquare,
  type LucideIcon,
} from "lucide-react"

export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
}

export const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: "Рабочее пространство",
    items: [
      { href: "/", label: "Главная", icon: LayoutDashboard },
      { href: "/companies", label: "Все компании", icon: Building2 },
      { href: "/pipeline", label: "Воронка продаж", icon: KanbanSquare },
      { href: "/tasks", label: "Задачи и напоминания", icon: ListChecks },
    ],
  },
  {
    title: "AI-инструменты",
    items: [
      { href: "/ai-analysis", label: "AI-анализ бизнеса", icon: Sparkles },
      { href: "/ai-search", label: "Поиск компаний", icon: Search },
      { href: "/prompts", label: "Библиотека промптов", icon: BookOpenText },
      { href: "/templates", label: "Шаблоны сообщений", icon: MessageSquareText },
    ],
  },
  {
    title: "Управление",
    items: [
      { href: "/products", label: "Каталог продуктов", icon: Boxes },
      { href: "/analytics", label: "Аналитика", icon: BarChart3 },
      { href: "/history", label: "История действий", icon: History },
      { href: "/settings", label: "Настройки", icon: Settings },
    ],
  },
]

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/")
}
