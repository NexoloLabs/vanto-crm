import { Suspense } from "react"
import type { Metadata } from "next"
import { CompaniesView } from "@/components/companies/companies-view"

export const metadata: Metadata = { title: "Воронка продаж" }

export default function PipelinePage() {
  return (
    <Suspense>
      <CompaniesView initialView="kanban" />
    </Suspense>
  )
}
