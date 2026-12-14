import test from "node:test"
import assert from "node:assert/strict"
import { ZipReader, BlobReader, TextWriter } from "@zip.js/zip.js"
import { exportGroups, companyExportLinks } from "../.next/export-tests/company-export.js"
import { downloadGroups } from "../.next/export-tests/company-archive.js"

function company(number, overrides = {}) {
  return { id: "org-" + number, number, name: "Мастерская", niche: "Детейлинг", city: "Казань", ...overrides }
}

test("Ниша × город: 10 + 10, затем тот же профиль в другом городе, пропуски и повторы", () => {
  const businesses = Array.from({ length: 20 }, (_, i) => company(i, i < 10 ? {} : { niche: "Ветеринария" }))
  const groups = exportGroups(businesses)
  assert.equal(groups.length, 2)
  assert.deepEqual(groups.map(g => g.entries.length), [10, 10])
  const mixed = exportGroups([...businesses, businesses[0],
    company(21, { city: "  казань ", niche: " ДЕТЕЙЛИНГ  " }),
    company(22, { city: "Нижний   Новгород", niche: "Ветеринария" }),
    company(23, { city: null, niche: "" })])
  assert.equal(mixed.length, 4)
  assert.equal(mixed.find(g => g.filename === "Детейлинг — Казань.zip").entries.length, 11)
  assert.ok(mixed.some(g => g.filename === "Ветеринария — Нижний Новгород.zip"))
  assert.ok(mixed.some(g => g.filename === "Без ниши — Без города.zip"))
})

test("Независимые безопасные имена даже при одинаковых названиях, символах Windows и обрезке", () => {
  const groups = exportGroups(["A/B", "A:B", "CON", "я".repeat(90) + "х", "я".repeat(90) + "ы", null, "Без ниши"]
    .map((niche, i) => company(i, { niche, name: "../a\\" })))
  assert.equal(new Set(groups.map(g => g.filename)).size, 7)
  for (const { filename, entries } of groups) {
    assert.ok(Buffer.byteLength(filename) < 255)
    assert.doesNotMatch(filename + entries[0].folder, /[\\/:<>?"*|]/)
    assert.doesNotMatch(filename, /^CON/i)
  }
  const [g] = exportGroups([company(1), company(1, { id: "different" })])
  assert.notEqual(g.entries[0].folder, g.entries[1].folder)
})

test("Карты всех платформ, VK вместе с картами, сайты через ;, старые импорты и IDN", () => {
  const links = companyExportLinks(company(1, {
    yandex_url: "yandex.ru/maps/org/10/",
    gis_url: "https://2gis.ru/kazan/firm/42",
    observations: "Доп. информация\nGoogle Maps: https://maps.app.goo.gl/example\n",
    website: " studio.example ; ; https://STUDIO.example/#home ; https://studio.example/catalog ;" +
      " пример.рф ; 2gis.ru/kazan/firm/42/ ; yandex.ru/maps/org/org/10/ ; vk.com/CLUBTEST ",
    vk: "https://vk.ru/clubtest/; m.vk.com/clubtest?utm_source=x; https://vk.ru/example2",
  }))
  assert.deepEqual(links.map(l => l.source), ["yandex", "2gis", "google", "vk", "vk", "website", "website", "website"])
  assert.equal(links.at(-1).href, "https://xn--e1afmkfd.xn--p1ai/")
  assert.equal(companyExportLinks(company(2, { vk: "vk.com/test" }))[0].source, "vk")
  assert.equal(companyExportLinks(company(3, { website: "https://bad:pw@test.invalid/" }))[0].href, "")
})

test("Архивы читаются, источники не исключают друг друга, сбой или отсутствие ссылок не теряет компанию", async t => {
  const calls = []
  t.mock.method(globalThis, "fetch", async (_endpoint, options) => {
    const { source, url } = JSON.parse(options.body)
    calls.push(url)
    if (url.includes("bad.example")) return Response.json({ error: "Нет доступа <script>" }, { status: 403 })
    if (url.includes("timeout.example")) throw new DOMException("timeout", "TimeoutError")
    const form = new FormData()
    form.set("snapshot", new Blob(["<h1>Снимок</h1>"]), "snapshot.html")
    if (source === "website") form.set("original", new Blob(["исходник"]), "original.html.txt")
    form.set("text", source + " " + url + "<script>alert(1)</script>")
    form.set("resolved", url)
    form.set("warning", "")
    return new Response(form)
  })
  const results = []
  await downloadGroups([
    company(1, { name: "../Фирма<script>", vk: "vk.com/clubtest", yandex_url: "https://yandex.ru/maps/org/10/",
      website: "alpha.example;bad.example;beta.example;ALPHA.example#top;timeout.example;file:///tmp/x" }),
    company(2), company(3, { niche: "Сервис", website: "example.com" }),
  ], "https://local.invalid", () => {}, result => results.push(result))
  assert.equal(results.length, 2)
  assert.equal(calls.length, 7)
  const detail = results.find(item => item.filename.startsWith("Детейлинг"))
  assert.equal(detail.issues.length, 4)
  const reader = new ZipReader(new BlobReader(detail.blob))
  const files = await reader.getEntries()
  assert.equal(files.filter(e => e.filename.endsWith("/Отчёт.html")).length, 2)
  assert.equal(files.filter(e => e.filename.endsWith(".raw.html.txt")).length, 2)
  assert.ok(files.every(e => e.filename.split("/").length === 2))
  const text = await files.find(e => e.filename.startsWith("1 ") && e.filename.endsWith("Отчёт.html")).getData(new TextWriter())
  for (const label of ["alpha.example", "beta.example", "Яндекс Карты", "ВКонтакте", "Нет доступа", "время ожидания", "4 из 7"]) {
    assert.ok(text.includes(label), label)
  }
  assert.doesNotMatch(text, /<script>/)
  assert.doesNotMatch(text, /file:\/\//)
  await reader.close()
})
