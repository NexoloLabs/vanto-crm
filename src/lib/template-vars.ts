import type { Company } from "./types"

export type TemplateVars = Record<string, string>

export function companyVars(company: Company | null | undefined, extra: Partial<TemplateVars> = {}): TemplateVars {
  const base: TemplateVars = {
    company_name: company?.name ?? "",
    niche: company?.niche ?? "",
    city: company?.city ?? "",
    website: company?.website ?? "",
    observations: company?.observations ?? "",
    contact_person: company?.decision_maker ?? "",
    proposed_product: company?.proposed_product ?? "",
    problem: company?.observations ?? "",
    price: company?.proposed_price != null ? new Intl.NumberFormat("ru-RU").format(company.proposed_price) : "",
    demo_link: company?.demo_link ?? "",
  }
  for (const [k, v] of Object.entries(extra)) if (v !== undefined) base[k] = v
  return base
}

const VAR_RE = /\{\{\s*([a-z_]+)\s*\}\}/gi

export function fillTemplate(text: string, vars: TemplateVars) {
  return text.replace(VAR_RE, (match, key: string) => {
    const v = vars[key.toLowerCase()]
    return v !== undefined && v !== "" ? v : match
  })
}

export function findVariables(text: string): string[] {
  return Array.from(new Set(Array.from(text.matchAll(VAR_RE), (m) => m[1]!.toLowerCase())))
}

export function missingVariables(text: string, vars: TemplateVars) {
  return findVariables(text).filter((k) => !vars[k])
}
