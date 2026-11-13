import { Suspense } from "react"
import type { Metadata } from "next"
import { PromptsView } from "@/components/library/prompts-view"

export const metadata: Metadata = { title: "Библиотека промптов" }

export default function PromptsPage() {
  return (
    <Suspense>
      <PromptsView />
    </Suspense>
  )
}
