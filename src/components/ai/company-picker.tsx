"use client"

import { useMemo } from "react"
import { SimpleSelect } from "@/components/common/simple-select"
import { useCompanies } from "@/lib/data/companies"

export function CompanyPicker({
  value,
  onChange,
  allowEmpty,
  emptyLabel = "Без компании",
  className,
}: {
  value: string
  onChange: (id: string) => void
  allowEmpty?: boolean
  emptyLabel?: string
  className?: string
}) {
  const { data: companies = [] } = useCompanies()
  const options = useMemo(
    () =>
      [...companies]
        .sort((a, b) => a.name.localeCompare(b.name, "ru"))
        .map((c) => ({ value: c.id, label: [c.name, c.city].filter(Boolean).join(" · ") })),
    [companies]
  )
  return (
    <SimpleSelect
      className={className}
      value={value}
      onChange={onChange}
      options={options}
      allowEmpty={allowEmpty}
      emptyLabel={emptyLabel}
      placeholder={companies.length ? "Выберите компанию" : "Компаний пока нет"}
    />
  )
}
