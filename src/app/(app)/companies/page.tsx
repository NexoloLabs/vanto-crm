import { Suspense } from "react"
import type { Metadata } from "next"
import { CompaniesView } from "@/components/companies/companies-view"

export const metadata: Metadata = { title: "Все компании" }

export default function CompaniesPage() {
  return (
    <Suspense>
      <CompaniesView initialView="table" />
    </Suspense>
  )
}
