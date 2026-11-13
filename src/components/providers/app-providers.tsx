"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query"
import { createClient } from "@/lib/supabase/client"
import type { Profile } from "@/lib/types"

export interface CurrentUser {
  id: string
  email: string
  role: "admin" | "member"
  profile: Profile
}

const UserContext = createContext<CurrentUser | null>(null)

export function useCurrentUser() {
  const user = useContext(UserContext)
  if (!user) throw new Error("useCurrentUser вне AppProviders")
  return user
}

const REALTIME_TABLES: { table: string; keys: string[][] }[] = [
  { table: "companies", keys: [["companies"], ["history"]] },
  { table: "tasks", keys: [["tasks"], ["history"]] },
  { table: "payments", keys: [["payments"], ["companies"]] },
  { table: "notifications", keys: [["notifications"]] },
]

/** Синхронизация между двумя пользователями в реальном времени */
function RealtimeSync() {
  const qc = useQueryClient()
  useEffect(() => {
    const sb = createClient()
    const timers = new Map<string, ReturnType<typeof setTimeout>>()
    const channel = sb.channel("vanto-crm-sync")
    for (const { table, keys } of REALTIME_TABLES) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
        clearTimeout(timers.get(table))
        timers.set(
          table,
          setTimeout(() => keys.forEach((queryKey) => qc.invalidateQueries({ queryKey })), 400)
        )
      })
    }
    channel.subscribe()

    // Напоминания о задачах на сегодня и просроченных
    sb.rpc("refresh_task_notifications").then(({ error }) => {
      if (!error) qc.invalidateQueries({ queryKey: ["notifications"] })
    })

    return () => {
      timers.forEach((t) => clearTimeout(t))
      sb.removeChannel(channel)
    }
  }, [qc])
  return null
}

export function AppProviders({ user, children }: { user: CurrentUser; children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, refetchOnWindowFocus: true, retry: 1 },
          mutations: { retry: 0 },
        },
      })
  )
  return (
    <QueryClientProvider client={client}>
      <UserContext.Provider value={user}>
        <RealtimeSync />
        {children}
      </UserContext.Provider>
    </QueryClientProvider>
  )
}
