"use client"

import { useCallback, useMemo, useSyncExternalStore } from "react"

const listeners = new Set<() => void>()

function subscribe(cb: () => void) {
  listeners.add(cb)
  const onStorage = (e: StorageEvent) => e.key?.startsWith("vanto:") && cb()
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener("storage", onStorage)
  }
}

/** Настройки интерфейса в localStorage (на сервере всегда значение по умолчанию) */
export function useLocalStorage<T>(key: string, fallback: T) {
  const storageKey = `vanto:${key}`
  const raw = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(storageKey),
    () => null
  )
  const value = useMemo<T>(() => {
    if (raw == null) return fallback
    try {
      const parsed = JSON.parse(raw) as T
      return fallback && typeof fallback === "object" && !Array.isArray(fallback)
        ? ({ ...fallback, ...parsed } as T)
        : parsed
    } catch {
      return fallback
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw])

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      let prev: T = fallback
      try {
        const cur = window.localStorage.getItem(storageKey)
        if (cur != null) {
          const parsed = JSON.parse(cur) as T
          prev =
            fallback && typeof fallback === "object" && !Array.isArray(fallback)
              ? ({ ...fallback, ...parsed } as T)
              : parsed
        }
      } catch {}
      const v = typeof next === "function" ? (next as (p: T) => T)(prev) : next
      if (v === undefined || v === null) window.localStorage.removeItem(storageKey)
      else window.localStorage.setItem(storageKey, JSON.stringify(v))
      listeners.forEach((l) => l())
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [storageKey]
  )

  const reset = useCallback(() => {
    window.localStorage.removeItem(storageKey)
    listeners.forEach((l) => l())
  }, [storageKey])

  return [value, set, reset] as const
}
