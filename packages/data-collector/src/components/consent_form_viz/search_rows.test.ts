import { searchRows, searchTerms } from './search_rows'
import { buildCellDisplay } from './cell_display'
import { zDateColumnSpec } from './visualization_plugin/types'

const table = {
  head: { cells: ['Title', 'Date'] },
  dateColumns: { Date: zDateColumnSpec.parse({ encoding: 'epoch-seconds' }) }
}
const rows = [
  { id: '0', cells: ['first', '1781548241'] },
  { id: '1', cells: ['second', ''] },
  { id: '2', cells: ['third', 'not a date'] },
  { id: '3', cells: ['red (bike) ride', 'blue'] },
  { id: '4', cells: ['ain&#39;t &amp; more', ''] }
]
const display = buildCellDisplay(table, 'UTC', 'en-US')

/** The ids of the rows a search keeps. */
function matched (search: string): string[] | undefined {
  const mask = searchRows(rows, search, display)
  return mask === undefined ? undefined : rows.filter((_, i) => mask[i] === 1).map((row) => row.id)
}

describe('searchRows', () => {
  it('matches the date the participant sees', () => {
    expect(matched('2026')).toEqual(['0'])
    expect(matched('jun 15')).toEqual(['0'])
  })
  it('still matches the raw value', () => {
    expect(matched('1781548241')).toEqual(['0'])
    expect(matched('not a date')).toEqual(['2'])
  })
  it('matches columns that have no date declaration', () => {
    expect(matched('second')).toEqual(['1'])
  })
  it('matches each word on its own, in any order and in different cells', () => {
    expect(matched('ride red')).toEqual(['3'])
    expect(matched('red blue')).toEqual(['3'])
    expect(matched('red green')).toEqual([])
  })
  it('treats every special character literally', () => {
    expect(matched('(bike)')).toEqual(['3'])
    expect(matched('.*')).toEqual([])
  })
  it('matches the text with its HTML entities decoded, as the table shows it', () => {
    expect(matched("ain't")).toEqual(['4'])
    expect(matched('& more')).toEqual(['4'])
    // The raw text still matches too.
    expect(matched('&#39;')).toEqual(['4'])
  })
  it('an empty search filters nothing', () => {
    expect(matched('  ')).toBeUndefined()
  })
})

describe('searchTerms', () => {
  it('splits on any whitespace and drops empty words', () => {
    expect(searchTerms('  red\tbike  ride ')).toEqual(['red', 'bike', 'ride'])
    expect(searchTerms('')).toEqual([])
  })
})

describe('buildCellDisplay', () => {
  it('decodes HTML entities in a column without a date, and leaves plain text as it is', () => {
    const show = (cell: string): string | null | undefined => display[0]?.(cell)
    expect(show('ain&#39;t')).toBe("ain't")
    expect(show('https://www.youtube.com/watch?v=abc&amp;t=10')).toBe('https://www.youtube.com/watch?v=abc&t=10')
    expect(show('fish & chips')).toBeNull()
    expect(show('plain')).toBeNull()
  })
})
