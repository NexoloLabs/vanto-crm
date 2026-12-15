import test from "node:test"
import assert from "node:assert/strict"
import {
  cityLimit, editCityLimit, initialBulkSelection, planBulkSearch, remainingResults, selectCities, setRecommendations, validSearchLimit,
} from "../.next/search-tests/company-search-plan.js"

import {
  CITIES, formatPopulation, recommendedLimit, sourceCitySlug,
} from "../.next/search-tests/company-search-cities.js"

import { savedCardKeys, searchCardKey } from "../.next/search-tests/company-search-cards.js"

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
  assert.deepEqual([phraseCount, cityCount, nicheCount, targetPerSource], [3, 2, 2, 16])
  assert.deepEqual(tasks, cities.flatMap(([cityName, citySlug]) =>
    [["Авто", "Детейлинг"], ["Авто", "Полировка"], ["Ветеринария", "Ветклиника"]]
      .map(([niche, query]) => ({ cityName, citySlug, niche, query, district: "", limit: 4 }))
  ))
})

test("Лимит города действует на каждую нишу, без галочки применяется общий", () => {
  const overrides = { ufa: "9" }
  const individual = plan({ individual: true, overrides })
  assert.equal(individual.targetPerSource, 26)
  assert.deepEqual(individual.tasks.map((task) => task.limit), [4, 4, 4, 9, 9, 9])
  assert.equal(plan({ individual: false, overrides }).targetPerSource, 16)
})

test("Новые и повторно отмеченные города наследуют общий лимит, вручную заданные значения не меняются", () => {
  const current = { ...selected, individual: true, overrides: { kazan: "8", ufa: "9" } }
  const reduced = selectCities(current, ["ufa"])
  const extended = selectCities({ ...reduced, limit: "3" }, ["ufa", "kazan"])
  assert.equal(cityLimit(extended, "ufa"), "9")
  assert.equal(cityLimit(extended, "kazan"), "3")
  assert.equal(plan(extended).targetPerSource, 24)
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

test("Фразы одной пары делят лимит, новая пара начинает заново", () => {
  assert.equal(remainingResults(true, 30, 7, 10, 0), 3)
  assert.equal(remainingResults(true, 30, 10, 10, 10), 10)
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

test("Пустое индивидуальное поле показывает подсказку и применяет её к каждой нише", () => {
  const values = { ...selected, individual: true, overrides: { kazan: "", ufa: "9" } }
  assert.equal(cityLimit(values, "kazan"), "")
  assert.deepEqual(plan(values).tasks.map((task) => task.limit), [25, 25, 25, 9, 9, 9])
  assert.equal(plan({ ...values, limit: "11" }).targetPerSource, 68)
  assert.equal(plan({ ...values, individual: false }).targetPerSource, 16)
  assert.equal(plan({ ...values, overrides: { kazan: "6" } }).targetPerSource, 20)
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

test("Карточка глобальна для городов, но одинаковые ID разных площадок независимы", () => {
  const cases = [
    ["https://yandex.ru/maps/org/club/1234567/?utm_source=a", "https://yandex.com/maps/org/1234567/reviews"],
    ["https://2gis.ru/moscow/firm/1234567", "https://2gis.ru/balashikha/firm/1234567/tab/reviews?m=1"],
    ["https://www.google.com/maps?cid=1234567", "https://maps.google.com/?cid=1234567&utm_campaign=test"],
    ["https://vk.com/club1234567", "https://m.vk.ru/public1234567/?from=search"],
    ["https://avito.ru/moskva/uslugi/a_1234567?context=1", "https://www.avito.ru/balashiha/uslugi/b_1234567"],
  ]
  const unique = new Set()
  for (const [a, b] of cases) {
    const key = searchCardKey(a)
    assert.ok(key)
    assert.equal(searchCardKey(b), key)
    assert.notEqual(searchCardKey(a.replace("1234567", "7654321")), key)
    unique.add(key)
  }
  assert.equal(unique.size, cases.length)
})

test("Учитываются ID из query, а не только общий путь карты", () => {
  assert.equal(searchCardKey("https://yandex.ru/maps/?oid=21&ll=1"), searchCardKey("https://yandex.ru/maps/org/21/"))
  assert.notEqual(searchCardKey("https://yandex.ru/maps/?oid=21"), searchCardKey("https://yandex.ru/maps/?oid=22"))
  assert.notEqual(searchCardKey("https://google.com/maps?query_place_id=ChIJ1"), searchCardKey("https://google.com/maps?query_place_id=ChIJ2"))
  assert.equal(searchCardKey("https://google.com/maps/place/X/data=!4m1!1sChIJtest!8d1"), "google:place:ChIJtest")
  assert.equal(searchCardKey("https://google.com/maps/place/X/data=!1s0xabc:0x7b!8m2"), searchCardKey("https://google.com/maps?cid=123"))
  assert.notEqual(searchCardKey("https://google.com/maps?cid=123"), searchCardKey("https://google.com/maps?cid=124"))
})

test("В CRM исключаются только ссылки на карточки, включая Google в заметках и объявления Авито", () => {
  const shared = { city: "Москва", name: "Одинаково", contact: "+7 800 555-20-20", website: "https://example.test", observations: "Адрес: Ленина, 1" }
  assert.equal(savedCardKeys([shared]).size, 0)
  const keys = savedCardKeys([{
    ...shared,
    yandex_url: "https://yandex.ru/maps/org/a/21",
    gis_url: "https://2gis.ru/moscow/firm/21",
    observations: shared.observations + "\nGoogle Maps: https://google.com/maps/?cid=21",
    vk: "vk.com/club21; https://vk.ru/other_group",
    other_socials: "https://example.test; https://avito.ru/moskva/uslugi/title_1000021",
  }])
  assert.deepEqual([...keys].sort(), ["2gis:21", "avito:1000021", "google:cid:21", "vk:club21", "vk:other_group", "yandex:21"])
  assert.ok(keys.has(searchCardKey("https://2gis.ru/balashikha/firm/21?from=search")))
  assert.ok(!keys.has(searchCardKey("https://2gis.ru/moscow/firm/22")))
})

test("Отсутствие ID, общий сайт или поиск на площадке не дают основания исключить строку", () => {
  for (const value of [
    null, "", "не ссылка", "https://example.test/firm/1234567", "https://vk.com/", "https://vk.ru/search?q=a",
    "https://vk.ru/away.php?to=other", "https://avito.ru/moskva/predlozheniya_uslug",
    "https://yandex.ru/maps/?text=shop", "https://google.com/maps/place/Shop", "https://2gis.ru/moscow/search/office",
  ]) assert.equal(searchCardKey(value), null, String(value))
})

test("Рекомендации применяются сразу и к новым городам, после отключения остаются в полях", () => {
  const initial = { ...selected, individual: true, overrides: { kazan: "8" } }
  const enabled = setRecommendations(initial, true)
  assert.deepEqual(enabled.overrides, { kazan: "25", ufa: "25" })
  const extended = selectCities(enabled, ["kazan", "ufa", "moscow", "novoshahtinsk"])
  assert.deepEqual(extended.overrides, { kazan: "25", ufa: "25", moscow: "50", novoshahtinsk: "5" })
  const trimmed = selectCities(extended, ["kazan", "ufa"])
  assert.deepEqual(trimmed.overrides, enabled.overrides)
  const off = setRecommendations(trimmed, false)
  assert.equal(off.recommended, false)
  assert.deepEqual(off.overrides, enabled.overrides)
  assert.equal(cityLimit(selectCities(off, [...off.citySlugs, "moscow"]), "moscow"), "4")
  assert.equal(plan(off).targetPerSource, 100)
  assert.equal(plan({ ...off, individual: false }).targetPerSource, 16)
})

test("Ручная правка снимает рекомендацию, не сбрасывая остальные города; очистка сохраняет подсказку", () => {
  const suggested = setRecommendations({ ...selected, individual: true }, true)
  const edited = editCityLimit(suggested, "ufa", "7")
  assert.equal(edited.recommended, false)
  assert.deepEqual(edited.overrides, { kazan: "25", ufa: "7" })
  const cleared = editCityLimit(edited, "kazan", "")
  assert.equal(cityLimit(cleared, "kazan"), "")
  assert.equal(plan(cleared).targetPerSource, 64)
  const restored = setRecommendations(cleared, true)
  assert.deepEqual(restored.overrides, suggested.overrides)
  const all = selectCities(setRecommendations({ ...initialBulkSelection, individual: true }, true), CITIES.map(([, slug]) => slug))
  for (const [, slug, , population] of CITIES) assert.equal(cityLimit(all, slug), String(recommendedLimit(population)))
  assert.deepEqual(selectCities(all, []).overrides, {})
})

test("Пять ниш × один город × 25 = 125 на источник, независимо от 58 фраз", () => {
  const five = Array.from({ length: 5 }, (_, i) => ({ id: i, name: String(i), queries: Array.from({ length: i < 3 ? 12 : 11 }, (_, j) => "запрос " + j) }))
  const result = planBulkSearch({ ...initialBulkSelection, citySlugs: ["kazan"], nicheIds: [0, 1, 2, 3, 4], limit: "25" }, five, cities)
  assert.equal(result.tasks.length, 58)
  assert.equal(result.targetPerSource, 125)
})
