import { PropsUITableRow } from '../types'
import { zDateColumnSpec } from '../visualizations/types'
import { buildTimeline, dayKeyOf, inPlace, monthKey, rowMoments, settle, step, timelineDateColumn } from './timeline_index'

const table = {
  head: { cells: ['Title', 'Date'] },
  dateColumns: { Date: zDateColumnSpec.parse({ encoding: 'iso-8601' }) },
  displayTimezone: 'UTC'
}
const row = (id: string, date: string): PropsUITableRow => ({ id, cells: [id, date] } as unknown as PropsUITableRow)
const rows = [
  row('a', '2024-03-12T14:05:00Z'),
  row('b', '2024-03-12T09:00:00Z'),
  row('c', '2024-03-02T10:00:00Z'),
  row('d', '2024-01-20T10:00:00Z'),
  row('e', '2022-07-01T10:00:00Z'),
  row('f', ''),
  row('g', 'not a date')
]
const moments = rowMoments(table, rows, 1)
const index = buildTimeline(rows, moments)
const day = (iso: string): number => dayKeyOf(Date.parse(iso))

describe('timelineDateColumn', () => {
  it('goes by the first declared date column', () => {
    expect(timelineDateColumn(['Title', 'Date', 'Edited'], { Edited: {}, Date: {} })).toBe(1)
    expect(timelineDateColumn(['Title'], undefined)).toBe(-1)
  })
})

describe('buildTimeline', () => {
  it('counts rows per year, month and day, and the rows without a readable date', () => {
    expect([...index.years]).toEqual(expect.arrayContaining([[2024, 4], [2022, 1]]))
    expect(index.months.get(monthKey(2024, 2))).toBe(3)
    expect(index.days.get(day('2024-03-12'))).toBe(2)
    expect(index.undated).toBe(2)
    expect(index.monthKeys).toEqual([monthKey(2022, 6), monthKey(2024, 0), monthKey(2024, 2)])
  })
})

describe('settle', () => {
  it('opens on the newest day', () => {
    expect(settle({}, index)).toEqual({ undated: false, year: 2024, month: monthKey(2024, 2), day: day('2024-03-12') })
  })
  it('opens a picked year on its newest month and day', () => {
    expect(settle({ year: 2022 }, index)).toEqual({ undated: false, year: 2022, month: monthKey(2022, 6), day: day('2022-07-01') })
  })
  it('keeps the whole month when asked', () => {
    expect(settle({ year: 2024, month: monthKey(2024, 0), day: null }, index)).toEqual({ undated: false, year: 2024, month: monthKey(2024, 0), day: null })
  })
  it('moves to the newest day with rows when the wished one has none', () => {
    const narrowed = buildTimeline(rows.filter((r) => r.id === 'c' || r.id === 'e'), moments)
    expect(settle({ year: 2024, month: monthKey(2024, 2), day: day('2024-03-12') }, narrowed))
      .toEqual({ undated: false, year: 2024, month: monthKey(2024, 2), day: day('2024-03-02') })
    // A month of another year is not kept.
    expect(settle({ year: 2022, month: monthKey(2024, 2) }, narrowed)).toMatchObject({ year: 2022, month: monthKey(2022, 6) })
  })
  it('shows the rows without a date when asked, or when no row has one', () => {
    expect(settle({ undated: true }, index)).toEqual({ undated: true })
    expect(settle({}, buildTimeline(rows.slice(5), moments))).toEqual({ undated: true })
    expect(settle({}, buildTimeline([], moments))).toBeUndefined()
  })
})

describe('step and inPlace', () => {
  it('steps to the day with rows before or after', () => {
    expect(step(index.dayKeys, day('2024-03-12'), -1)).toBe(day('2024-03-02'))
    expect(step(index.dayKeys, day('2024-03-12'), 1)).toBeUndefined()
  })
  it('keeps the rows of a day, a month, or those without a date', () => {
    const ids = (place: Parameters<typeof inPlace>[0]): string[] => {
      const keep = inPlace(place)
      return rows.filter((r) => keep(moments.get(r))).map((r) => r.id)
    }
    expect(ids({ undated: false, year: 2024, month: monthKey(2024, 2), day: day('2024-03-12') })).toEqual(['a', 'b'])
    expect(ids({ undated: false, year: 2024, month: monthKey(2024, 2), day: null })).toEqual(['a', 'b', 'c'])
    expect(ids({ undated: true })).toEqual(['f', 'g'])
  })
})
