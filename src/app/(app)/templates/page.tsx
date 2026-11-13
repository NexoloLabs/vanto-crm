import { Suspense } from "react"
import type { Metadata } from "next"
import { TemplatesView } from "@/components/library/templates-view"

export const metadata: Metadata = { title: "Шаблоны сообщений" }

export default function TemplatesPage() {
  return (
    <Suspense>
      <TemplatesView />
    </Suspense>
  )
}
