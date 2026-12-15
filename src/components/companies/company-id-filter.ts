/** Match the visible numeric CRM column, not the database UUID. */
export function parseCompanyNumbers(input: string): Set<number> | null {
  const tokens = input.trim().split(/[;,\s]+/u).filter(Boolean)
  const numbers = tokens.map((token) => Number(token.replace(/^#/, "")))
  if (!tokens.length || tokens.some((token, index) =>
    !/^#?\d+$/.test(token) || !Number.isSafeInteger(numbers[index]) ||
    numbers[index] < 1
  )) return null
  return new Set(numbers)
}
