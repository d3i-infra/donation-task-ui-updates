import { prepareCalendarData } from './prepareCalendarData'
import { selectionRows } from './selectionRows'
import { calendarKey, calendarLabel, calendarMs, calendarNames, calendarRange, daysInMonth, hourLabel } from './util'
import { CalendarVisualization, Table, zDateColumnSpec } from '../types'

const calendar: CalendarVisualization = { title: {}, type: 'calendar', dateColumn: 'When' }

function table (cells: string[]): Table {
  return {
    id: 't',
    head: { cells: ['When'] },
    body: { rows: cells.map((c, i) => ({ id: String(i), cells: [c] })) },
    dateColumns: { When: zDateColumnSpec.parse({ encoding: 'iso-8601' }) },
    displayTimezone: 'UTC'
  }
}

const rows = table([
  '2021-03-15T14:10:00Z',
  '2021-03-15T14:50:00Z',
  '2021-03-16T09:00:00Z',
  '2023-07-01T00:30:00Z',
  'not a date',
  ''
])

describe('calendar keys', () => {
  it('names a month, day and hour, and covers exactly that span', () => {
    const ms = calendarMs(2021, 2, 15, 14)
    expect(calendarKey(ms, 'month')).toBe('2021-03')
    expect(calendarKey(ms, 'day')).toBe('2021-03-15')
    expect(calendarKey(ms, 'hour')).toBe('2021-03-15T14')
    expect(calendarRange('2021-03')).toEqual({ unit: 'month', start: calendarMs(2021, 2), end: calendarMs(2021, 3) })
    expect(calendarRange('2021-12-31')).toEqual({ unit: 'day', start: calendarMs(2021, 11, 31), end: calendarMs(2022, 0, 1) })
    expect(calendarRange('2021-03-15T23')?.end).toBe(calendarMs(2021, 2, 16))
    expect(calendarKey(ms, 'year')).toBe('2021')
    expect(calendarRange('2021')).toEqual({ unit: 'year', start: calendarMs(2021, 0), end: calendarMs(2022, 0) })
    expect(calendarRange('March')).toBeUndefined()
  })
  it('reads as the participant would, in the UI locale', () => {
    expect(calendarLabel('2021-03', 'en')).toBe('March 2021')
    expect(calendarLabel('2021-03-15', 'nl')).toBe('15 maart 2021')
    expect(calendarLabel('2021', 'en')).toBe('2021')
    // An hour reads as its day and the clock times it covers.
    expect(calendarLabel('2021-03-15T14', 'en-GB')).toBe('15 March 2021, 14:00\u201315:00')
    expect(calendarLabel('2021-03-15T23', 'nl')).toBe('15 maart 2021, 23:00\u201324:00')
    expect(hourLabel(9, 'en')).toBe('09:00')
  })
  it('knows month lengths and names weekdays from Monday', () => {
    expect(daysInMonth(2024, 1)).toBe(29)
    expect(daysInMonth(2023, 1)).toBe(28)
    expect(calendarNames('en').weekdays[0]).toBe('Mon')
    expect(calendarNames('en').months[11]).toBe('Dec')
  })
})

describe('prepareCalendarData', () => {
  it('counts rows per hour and reports the dates it could not read', async () => {
    const data = await prepareCalendarData(rows, calendar)
    expect(Array.from(data.hours).map((h) => calendarKey(h, 'hour'))).toEqual(['2021-03-15T14', '2021-03-16T09', '2023-07-01T00'])
    expect(Array.from(data.counts)).toEqual([2, 1, 1])
    // "not a date" cannot be read; the empty cell is simply empty.
    expect(data.unplotted).toBe(1)
    expect(data.highlighted).toBeUndefined()
  })
  it('also counts the filtered rows per hour (display "highlight")', async () => {
    const data = await prepareCalendarData(rows, calendar, Uint8Array.from([0, 1, 0, 1, 0, 0]))
    expect(data.highlighted).toBe(true)
    expect(Array.from(data.selected ?? [])).toEqual([1, 0, 1])
  })
})

describe('selectionRows for a calendar', () => {
  it('finds the rows of a month, a day or an hour', () => {
    expect(Array.from(selectionRows(rows, calendar, { value: '2021-03' }))).toEqual([0, 1, 2])
    expect(Array.from(selectionRows(rows, calendar, { value: '2021-03-15' }))).toEqual([0, 1])
    expect(Array.from(selectionRows(rows, calendar, { value: '2021-03-16T09' }))).toEqual([2])
    expect(Array.from(selectionRows(rows, calendar, { value: '2022' }))).toEqual([])
    expect(Array.from(selectionRows(rows, calendar, { value: '2023' }))).toEqual([3])
  })
})
