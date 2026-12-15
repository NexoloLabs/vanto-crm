import { test } from "node:test"
import assert from "node:assert/strict"
import { createRequire } from "node:module"

const { parseCompanyNumbers } = createRequire(import.meta.url)("../.next/id-filter-tests/company-id-filter.js")

test("accepts copied display IDs, common separators and duplicates", () => {
  assert.deepEqual([...parseCompanyNumbers("#647; 648, 0650\n647\t651")], [647, 648, 650, 651])
})

test("rejects the entire list if any token is invalid", () => {
  for (const input of ["123-125", "remove 647", "647; nope", "-1", "0", "1.5", "1e2", "9007199254740993", ";,"]) {
    assert.equal(parseCompanyNumbers(input), null, input)
  }
})

test("matches IDs exactly rather than matching substrings", () => {
  const ids = parseCompanyNumbers("647")
  assert.equal(ids.has(647), true)
  assert.equal(ids.has(1647), false)
})

test("accepts lists larger than typical URL limits", () => {
  const input = Array.from({ length: 4000 }, (_, i) => String(i + 1000)).join(";")
  assert.equal(parseCompanyNumbers(input).size, 4000)
})
