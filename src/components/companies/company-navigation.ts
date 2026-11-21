"use client"

import { createContext, useContext } from "react"

export const CompanyListQuery = createContext("")

export function useCompanyDetailsHref() {
  const listQuery = useContext(CompanyListQuery)
  const query = listQuery ? `?${new URLSearchParams({ from: listQuery })}` : ""
  return (id: string) => `/companies/${id}${query}`
}
