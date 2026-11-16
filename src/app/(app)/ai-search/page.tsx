import { Suspense } from "react"
import type { Metadata } from "next"
import { AISearchView } from "@/components/ai/ai-search-view"

export const metadata: Metadata = { title: "Поиск компаний" }

export default function AISearchPage() {
  return (
    <Suspense>
      <AISearchView />
    </Suspense>
  )
}
