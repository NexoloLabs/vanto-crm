import test from "node:test"
import assert from "node:assert/strict"
import {
  cityLimit, initialBulkSelection, planBulkSearch, remainingResults, selectCities, validSearchLimit,
} from "../.next/search-tests/company-search-plan.js"

import {
  CITIES, formatPopulation, recommendedLimit, sourceCitySlug,
} from "../.next/search-tests/company-search-cities.js"

const cities = CITIES.filter(([, slug]) => ["kazan", "ufa"].includes(slug))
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
    { individual: true, overrides: { ufa: "0" } }, { individual: true, overrides: { kazan: "201" } },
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

test("Росстат: все самостоятельные города от 100 тыс. по убыванию, без дубликатов", () => {
  assert.equal(CITIES.length, 170)
  assert.equal(new Set(CITIES.map(([name]) => name)).size, 170)
  assert.equal(new Set(CITIES.map(([, slug]) => slug)).size, 170)
  assert.deepEqual(CITIES[0], ["Москва", "moscow", "МСК", 13_274_285])
  assert.deepEqual(CITIES.at(-1).slice(0, 4), ["Новошахтинск", "novoshahtinsk", "МСК", 100_738])
  for (const [i, [, slug, zone, population]] of CITIES.entries()) {
    assert.match(slug, /^[a-z0-9_-]+$/)
    assert.match(zone, /^МСК(?:−1|\+[1-9])?$/)
    assert.ok(Number.isInteger(population) && population >= 100_000)
    if (i) assert.ok(CITIES[i - 1][3] >= population)
  }
  assert.equal(CITIES.find(([name]) => name === "Севастополь")[3], 516_792)
  assert.equal(formatPopulation(1_329_825), "1,33 млн")
  assert.equal(formatPopulation(445_149), "445 тыс.")
})

test("Границы подсказок считаются по точной численности, а не по показанному округлению", () => {
  for (const [minimum, limit] of [[100_000, 5], [250_000, 10], [500_000, 15], [1_000_000, 25], [1_500_000, 35], [5_000_000, 50]]) {
    assert.equal(recommendedLimit(minimum), limit)
    if (minimum > 100_000) assert.ok(recommendedLimit(minimum - 1) < limit)
  }
  assert.equal(recommendedLimit(1_329_825), 25)
})

test("Пустое индивидуальное поле показывает подсказку и применяет её к каждой фразе", () => {
  const values = { ...selected, individual: true, overrides: { kazan: "", ufa: "9" } }
  assert.equal(cityLimit(values, "kazan"), "")
  assert.deepEqual(plan(values).tasks.map((task) => task.limit), [25, 25, 25, 9, 9, 9])
  assert.equal(plan({ ...values, limit: "11" }).targetPerSource, 102)
  assert.equal(plan({ ...values, individual: false }).targetPerSource, 24)
  assert.equal(plan({ ...values, overrides: { kazan: "6" } }).targetPerSource, 30)
  assert.ok(plan({ ...values, limit: "" }).error)
})

test("Все города проходят через очередь в порядке каталога, с исходными и раздельными маршрутами", () => {
  const slugs = CITIES.map(([, slug]) => slug)
  const { tasks, error } = planBulkSearch({
    ...selected, individual: true, citySlugs: [...slugs].reverse(), overrides: Object.fromEntries(slugs.map((s) => [s, ""])),
  }, niches, CITIES)
  assert.equal(error, "")
  assert.equal(tasks.length, 3 * CITIES.length)
  for (const [i, [name, slug, , population]] of CITIES.entries()) {
    const group = tasks.slice(i * 3, i * 3 + 3)
    assert.ok(group.every((t) => t.citySlug === slug && t.cityName === name && t.limit === recommendedLimit(population)))
    for (const source of ["google", "yandex", "vk", "avito"]) assert.equal(sourceCitySlug(source, slug), slug)
    const gis = sourceCitySlug("2gis", slug)
    if (gis !== null) assert.match(gis, /^[a-z0-9_-]+$/)
  }
  for (const slug of [
    "moscow", "spb", "novosibirsk", "ekaterinburg", "kazan", "krasnoyarsk", "n_novgorod", "chelyabinsk",
    "ufa", "krasnodar", "samara", "rostov", "omsk", "voronezh", "perm", "volgograd", "saratov", "tyumen",
    "tolyatti", "barnaul", "izhevsk", "habarovsk", "irkutsk", "vladivostok", "kaliningrad", "sochi",
  ]) {
    assert.ok(slugs.includes(slug))
    assert.equal(sourceCitySlug("2gis", slug), slug)
  }
  assert.equal(sourceCitySlug("2gis", "naberezhnye_chelny"), "nabchelny")
  assert.equal(sourceCitySlug("2gis", "balashiha"), "balashikha")
  assert.equal(sourceCitySlug("2gis", "novoshahtinsk"), null)
})
