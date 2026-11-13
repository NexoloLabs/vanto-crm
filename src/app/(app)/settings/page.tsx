import type { Metadata } from "next"
import { requireUser } from "@/lib/auth"
import { SettingsView } from "@/components/settings/settings-view"

export const metadata: Metadata = { title: "Настройки" }

export default async function SettingsPage() {
  await requireUser()
  return <SettingsView />
}
