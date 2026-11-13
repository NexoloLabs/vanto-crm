"use client"

import { Toaster } from "sonner"
import { useTheme } from "./theme-provider"

export function AppToaster() {
  const { resolvedTheme } = useTheme()
  return <Toaster position="top-right" richColors closeButton theme={resolvedTheme} />
}
