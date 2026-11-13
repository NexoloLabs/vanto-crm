"use client"

import { Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTheme } from "@/components/providers/theme-provider"

/** Быстрое переключение светлая ↔ тёмная. Выбор «как в системе» — в настройках. */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const next = resolvedTheme === "dark" ? "light" : "dark"
  return (
    <Button
      variant="outline"
      size="icon"
      className="size-10 rounded-xl bg-card shadow-(--shadow-card)"
      onClick={() => setTheme(next)}
      aria-label={next === "dark" ? "Включить тёмную тему" : "Включить светлую тему"}
      title={next === "dark" ? "Включить тёмную тему" : "Включить светлую тему"}
    >
      {next === "dark" ? <Moon className="size-[18px]" /> : <Sun className="size-[18px]" />}
    </Button>
  )
}
