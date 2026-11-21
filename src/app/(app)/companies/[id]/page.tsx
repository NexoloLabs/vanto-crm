import type { Metadata } from "next"
import { CompanyCard } from "@/components/companies/company-card"

export const metadata: Metadata = { title: "Карточка компании" }

export default async function CompanyPage(props: PageProps<"/companies/[id]">) {
  const [{ id }, { from }] = await Promise.all([props.params, props.searchParams])
  const listParams = new URLSearchParams(typeof from === "string" ? from : "")
  listParams.delete("new")
  const listHref = listParams.size ? `/companies?${listParams}` : "/companies"
  return <CompanyCard id={id} listHref={listHref} />
}
