import { CITIES, recommendedLimit, type SearchCity } from "./company-search-cities"

export type { SearchCity }
export type SearchNiche = { id: number; name: string; queries: string[] }

export type BulkSelection = {
  nicheIds: number[]
  citySlugs: string[]
  limit: string
  individual: boolean
  recommended: boolean
  overrides: Record<string, string>
}

export const initialBulkSelection: BulkSelection = {
  nicheIds: [], citySlugs: [], limit: "5", individual: false, recommended: false, overrides: {},
}

export function validSearchLimit(value: string) {
  const num = Number(value)
  return Number.isInteger(num) && num >= 1 && num <= 200
}

export function cityLimit(selection: BulkSelection, slug: string) {
  return selection.individual ? selection.overrides[slug] ?? selection.limit : selection.limit
}

// No override inherits the common value; deliberately clearing a city means "use the hint".
export function effectiveCityLimit(selection: BulkSelection, [, slug, , population]: SearchCity) {
  return selection.individual && selection.overrides[slug] === ""
    ? String(recommendedLimit(population))
    : cityLimit(selection, slug)
}

export function selectCities(selection: BulkSelection, citySlugs: string[]): BulkSelection {
  const selected = new Set(citySlugs)
  const overrides = Object.fromEntries(Object.entries(selection.overrides).filter(([slug]) => selected.has(slug)))
  if (selection.recommended) {
    // Materialize the recommendations so turning the checkbox off keeps the numbers.
    for (const [, slug, , population] of CITIES) {
      if (selected.has(slug)) overrides[slug] = String(recommendedLimit(population))
    }
  }
  return { ...selection, citySlugs, overrides }
}

export function setRecommendations(selection: BulkSelection, recommended: boolean) {
  return selectCities({ ...selection, recommended }, selection.citySlugs)
}

export function editCityLimit(selection: BulkSelection, slug: string, value: string): BulkSelection {
  return { ...selection, recommended: false, overrides: { ...selection.overrides, [slug]: value } }
}

export function savedPhrases(queries: string[]) {
  return [...new Set(queries.map((query) => query.trim()).filter(Boolean))]
}

export type SearchTask = {
  niche: string
  cityName: string
  citySlug: string
  query: string
  district: string
  limit: number
}

// Each source gets this same snapshot. Pagination is internal to a task,
// never another user-visible query or another allowance of results.
export function planBulkSearch(selection: BulkSelection, niches: SearchNiche[], cities: SearchCity[]) {
  const chosenNiches = niches.filter(({ id }) => selection.nicheIds.includes(id))
    .map(({ name, queries }) => ({ name, phrases: savedPhrases(queries) }))
  const chosenCities = cities.filter(([, slug]) => selection.citySlugs.includes(slug))
  const invalidCity = chosenCities.find((city) => !validSearchLimit(effectiveCityLimit(selection, city)))
  const error = !chosenNiches.length || !chosenCities.length ? "Выберите хотя бы одну нишу и один город."
    : chosenNiches.length !== selection.nicheIds.length || chosenCities.length !== selection.citySlugs.length
    ? "Список изменился. Проверьте выбор ниш и городов."
    : chosenNiches.some(({ phrases }) => !phrases.length) ? "У одной из выбранных ниш нет сохранённых запросов."
    : !validSearchLimit(selection.limit) ? "Укажите общее количество от 1 до 200."
    : invalidCity ? invalidCity[0] + ": укажите целое число от 1 до 200."
    : ""

  const tasks: SearchTask[] = []
  if (!error) {
    for (const city of chosenCities) {
      const [cityName, citySlug] = city
      const limit = Number(effectiveCityLimit(selection, city))
      for (const { name: niche, phrases } of chosenNiches) {
        for (const query of phrases) tasks.push({ niche, cityName, citySlug, query, district: "", limit })
      }
    }
  }
  return {
    tasks, error,
    phraseCount: chosenNiches.reduce((sum, item) => sum + item.phrases.length, 0),
    cityCount: chosenCities.length,
    nicheCount: chosenNiches.length,
    targetPerSource: error ? 0 : chosenCities.reduce((sum, city) => sum + Number(effectiveCityLimit(selection, city)) * chosenNiches.length, 0),
  }
}

// Single search shares one allowance across phrases. In bulk mode
// each city–niche pair shares one allowance across all its phrases.
export function remainingResults(bulk: boolean, sourceTarget: number, found: number, taskLimit: number, groupStart: number) {
  return bulk ? taskLimit - (found - groupStart) : sourceTarget - found
}
