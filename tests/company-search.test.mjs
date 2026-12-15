import test from "node:test"
import assert from "node:assert/strict"
import {
  cityLimit, initialBulkSelection, planBulkSearch, remainingResults, selectCities, validSearchLimit,
} from "../.next/search-tests/company-search-plan.js"

const cities = [["Казань", "kazan", "МСК"], ["Уфа", "ufa", "МСК+2"]]
const niches = [
  { id: 2, name: "Авто", queries: [" Детейлинг ", "Полировка", " ", "Детейлинг"] },
  { id: 5, name: "Ветеринария", queries: ["Ветклиника"] },
  { id: 7, name: "Без запросов", queries: [""] },
]
const selected = { ...initialBulkSelection, citySlugs: ["kazan", "ufa"], nicheIds: [2, 5], limit: "4" }
const plan = (patch) => planBulkSearch({ ...selected, ...patch }, niches, cities)

test("Каждый источник получает все сочетания городов и сохранённых фраз без пустых строк и повторов", () => {
  const { tasks, error, phraseCount, cityCount, nicheCount, targetPerSource } = plan()
  assert.equal(error, "")
  assert.deepEqual([phraseCount, cityCount, nicheCount, targetPerSource], [3, 2, 2, 24])
  assert.deepEqual(tasks, cities.flatMap(([cityName, citySlug]) =>
    [["Авто", "Детейлинг"], ["Авто", "Полировка"], ["Ветеринария", "Ветклиника"]]
      .map(([niche, query]) => ({ cityName, citySlug, niche, query, district: "", limit: 4 }))
  ))
})

test("Лимит города действует на каждую фразу, без галочки применяется общий", () => {
  const overrides = { ufa: "9" }
  const individual = plan({ individual: true, overrides })
  assert.equal(individual.targetPerSource, 39)
  assert.deepEqual(individual.tasks.map((task) => task.limit), [4, 4, 4, 9, 9, 9])
  assert.equal(plan({ individual: false, overrides }).targetPerSource, 24)
})

test("Новые и повторно отмеченные города наследуют общий лимит, вручную заданные значения не меняются", () => {
  const current = { ...selected, individual: true, overrides: { kazan: "8", ufa: "9" } }
  const reduced = selectCities(current, ["ufa"])
  const extended = selectCities({ ...reduced, limit: "3" }, ["ufa", "kazan"])
  assert.equal(cityLimit(extended, "ufa"), "9")
  assert.equal(cityLimit(extended, "kazan"), "3")
  assert.equal(plan(extended).targetPerSource, 36)
})

test("Без выбранных городов, доступных ниш, фраз и корректных лимитов очередь не запускается", () => {
  assert.ok(validSearchLimit("1") && validSearchLimit("200"))
  for (const patch of [
    { nicheIds: [] }, { citySlugs: [] }, { citySlugs: ["ifa", "kazan"] }, { nicheIds: [2, 7] }, { nicheIds: [2, 8] },
    { individual: true, overrides: { ufa: "" } }, { individual: true, overrides: { kazan: "201" } },
    ...["", "0", "-1", "3.5", "201", "abc"].map((limit) => ({ limit })),
  ]) {
    assert.ok(plan(patch).error)
    assert.deepEqual(plan(patch).tasks, [])
  }
})

test("Постраничный поиск: новая фраза получает полный лимит только в массовом режиме", () => {
  assert.equal(remainingResults(true, 30, 7, 10, 0), 3)
  assert.equal(remainingResults(true, 30, 7, 10, 7), 10)
  assert.equal(remainingResults(true, 30, 12, 10, 7), 5)
  assert.equal(remainingResults(true, 30, 17, 10, 7), 0)
  assert.equal(remainingResults(false, 10, 7, 10, 7), 3)
  assert.equal(remainingResults(false, 10, 10, 10, 7), 0)
})
