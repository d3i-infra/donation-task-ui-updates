import { PropsUITableRow } from './types'
import { CellDisplay } from './cell_display'

/** The words of a search, each matched on its own (ADR-0048). */
export function searchTerms (search: string): string[] {
  return search.split(/\s+/).filter((term) => term !== '')
}

/**
 * One byte per row, 1 where every word of the search appears in some cell of the row, in its
 * raw value or in the text the participant sees for it; undefined for an empty search. The
 * words may sit in different cells and in any order.
 */
export function searchRows (rows: PropsUITableRow[], search: string, cellDisplay: CellDisplay = []): Uint8Array | undefined {
  const terms = searchTerms(search)
  if (terms.length === 0) return undefined

  // Compiled once, above the row loop (ADR-0035).
  const regexes = terms.map((term) => new RegExp(term.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&'), 'i'))

  const matches = new Uint8Array(rows.length)
  for (let i = 0; i < rows.length; i++) {
    const cells = rows[i].cells
    let all = true
    for (const regex of regexes) {
      let found = false
      for (let j = 0; j < cells.length; j++) {
        const cell = cells[j]
        if (regex.test(cell) || regex.test(cellDisplay[j]?.(cell) ?? '')) {
          found = true
          break
        }
      }
      if (!found) {
        all = false
        break
      }
    }
    if (all) matches[i] = 1
  }

  return matches
}
