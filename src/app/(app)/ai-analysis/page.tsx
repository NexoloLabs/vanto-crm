import { Suspense } from "react"
import type { Metadata } from "next"
import { AIAnalysisView } from "@/components/ai/ai-analysis-view"

export const metadata: Metadata = { title: "AI-анализ бизнеса" }

export default function AIAnalysisPage() {
  return (
    <Suspense>
      <AIAnalysisView />
    </Suspense>
  )
}
