import type { Metadata } from "next"
import { CompanyCard } from "@/components/companies/company-card"

export const metadata: Metadata = { title: "Карточка компании" }

export default async function CompanyPage(props: PageProps<"/companies/[id]">) {
  const { id } = await props.params
  return <CompanyCard id={id} />
}
