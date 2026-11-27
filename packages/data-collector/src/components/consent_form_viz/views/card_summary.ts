/**
 * Which columns a folded card shows on a phone (table_cards.tsx): the title and, under it, a
 * second line. A table's own `summary_columns` decides; without it the rule is the first column
 * that is not a date as the title, and the first declared date column (ADR-0043) as the second
 * line, or else the next column. So watch history reads as title and date, search history as
 * query and date, with no configuration.
 */
export function summaryColumns (head: string[], configured?: string[], dateColumns?: Record<string, unknown>): number[] {
  if (configured != null && configured.length > 0) {
    const indices = configured.map((column) => head.indexOf(column)).filter((i) => i >= 0)
    if (indices.length > 0) return indices.slice(0, 2)
  }
  if (head.length === 0) return []
  const isDate = (i: number): boolean => dateColumns?.[head[i]] !== undefined
  const title = Math.max(0, head.findIndex((_, i) => !isDate(i)))
  const date = head.findIndex((_, i) => i !== title && isDate(i))
  const next = head.findIndex((_, i) => i !== title)
  const second = date >= 0 ? date : next
  return second >= 0 ? [title, second] : [title]
}
