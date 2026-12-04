import { searchTerms } from '../../search_rows'

// Whether every word of the search appears somewhere in the value (in any
// order, with anything in between), ignoring case: the table's search rule
// (search_rows.ts) applied to one value. Non-string values (parsed references
// or sources) are stringified first, so a match anywhere in their structured
// data counts. Used to mark the parts of a message that hold a match, such as
// its Sources and References buttons.
export function matchesQuery (value: unknown, query: string): boolean {
  const terms = searchTerms(query).map(t => t.toLowerCase())
  if (terms.length === 0) return false
  const haystack = (typeof value === 'string' ? value : JSON.stringify(value ?? '')).toLowerCase()
  return terms.every(term => haystack.includes(term))
}
