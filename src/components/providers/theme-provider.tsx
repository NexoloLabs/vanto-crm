"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

export type Theme = "light" | "dark" | "system"
export type ResolvedTheme = "light" | "dark"

const STORAGE_KEY = "vanto-theme"

interface ThemeContextValue {
  /** Выбор пользователя: светлая / тёмная / как в системе */
  theme: Theme
  /** Фактически применённая тема */
  resolvedTheme: ResolvedTheme
  setTheme: (theme: Theme) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function systemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light"
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function applyTheme(theme: Theme): ResolvedTheme {
  const resolved = theme === "system" ? systemTheme() : theme
  const root = document.documentElement
  root.classList.toggle("dark", resolved === "dark")
  root.style.colorScheme = resolved
  return resolved
}

function storedTheme(): Theme {
  if (typeof window === "undefined") return "system"
  const value = window.localStorage.getItem(STORAGE_KEY)
  return value === "light" || value === "dark" || value === "system" ? value : "system"
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("system")
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light")

  useEffect(() => {
    const stored = storedTheme()
    // Тема из localStorage читается только после гидратации: на сервере её нет,
    // а inline-скрипт (themeScript) уже применил класс .dark до первой отрисовки.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setThemeState(stored)
    setResolvedTheme(applyTheme(stored))
  }, [])

  useEffect(() => {
    if (theme !== "system") return
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const onChange = () => setResolvedTheme(applyTheme("system"))
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [theme])

  const setTheme = useCallback((next: Theme) => {
    window.localStorage.setItem(STORAGE_KEY, next)
    setThemeState(next)
    setResolvedTheme(applyTheme(next))
  }, [])

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error("useTheme вне ThemeProvider")
  return ctx
}

/**
 * Скрипт для <body>: применяет сохранённую тему до первой отрисовки,
 * чтобы не было вспышки светлой темы при загрузке.
 */
export const themeScript = `
(function(){try{
  var stored=localStorage.getItem("${STORAGE_KEY}");
  var theme=stored==="light"||stored==="dark"?stored:"system";
  var dark=theme==="dark"||(theme==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);
  var root=document.documentElement;
  if(dark){root.classList.add("dark")}
  root.style.colorScheme=dark?"dark":"light";
}catch(e){}})()
`.trim()
