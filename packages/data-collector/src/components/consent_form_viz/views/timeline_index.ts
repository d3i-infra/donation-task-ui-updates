import { PropsUITableRow, TableWithContext } from '../types'
import { wallClockColumn } from '../visualizations/visualizationDataFunctions/wallClockColumn'
import { calendarParts } from '../visualizations/visualizationDataFunctions/util'

// The timeline view (timeline.tsx) navigates a table's rows by the date in one column: a year,
// then a month, then a day of that month. This file holds its reading of the dates and its
// navigation rules, apart from the component so they can be tested.
//
// Dates are wall-clock milliseconds in the display zone, read as UTC (ADR-0043), like the
// calendar figure. A month is keyed `year * 12 + month` (month 0-11), a day by its number of
// days since 1970-01-01.

export const DAY_MS = 24 * 60 * 60 * 1000

export const monthKey = (year: number, month: number): number => year * 12 + month
export const monthOfKey = (key: number): { year: number, month: number } => ({ year: Math.floor(key / 12), month: key % 12 })
export const dayKeyOf = (ms: number): number => Math.floor(ms / DAY_MS)

/** The column the timeline goes by: the first column with a date declaration, or -1. */
export function timelineDateColumn (head: string[], dateColumns?: Record<string, unknown>): number {
  return head.findIndex((column) => dateColumns?.[column] !== undefined)
}

/**
 * Each row's moment in the date column, read once for the whole table (ADR-0035): rows are
 * looked up by reference, so the rows a filter leaves find their date without reading it again.
 * A row whose date is empty or unreadable has none.
 */
export function rowMoments (
  table: Pick<TableWithContext, 'head' | 'dateColumns' | 'displayTimezone' | 'dateLocale'>,
  rows: readonly PropsUITableRow[],
  column: number
): Map<PropsUITableRow, number> {
  const raw = rows.map((row) => row.cells[column] ?? '')
  const { wall } = wallClockColumn(table, raw, table.head.cells[column])
  const moments = new Map<PropsUITableRow, number>()
  for (let i = 0; i < rows.length; i++) {
    const ms = wall[i]
    if (ms !== null) moments.set(rows[i], ms)
  }
  return moments
}

/** How many rows fall in each year, month and day, and how many have no date. */
export interface TimelineIndex {
  years: Map<number, number>
  months: Map<number, number>
  days: Map<number, number>
  /** Ascending, for stepping from one to the next. */
  monthKeys: number[]
  dayKeys: number[]
  undated: number
}

export function buildTimeline (rows: readonly PropsUITableRow[], moments: Map<PropsUITableRow, number>): TimelineIndex {
  const years = new Map<number, number>()
  const months = new Map<number, number>()
  const days = new Map<number, number>()
  let undated = 0
  for (const row of rows) {
    const ms = moments.get(row)
    if (ms === undefined) { undated++; continue }
    const day = dayKeyOf(ms)
    if (days.has(day)) { days.set(day, (days.get(day) ?? 0) + 1) } else days.set(day, 1)
  }
  // Years and months are sums of days: one date reading per day, not per row.
  for (const [day, n] of days) {
    const { year, month } = calendarParts(day * DAY_MS)
    const key = monthKey(year, month)
    months.set(key, (months.get(key) ?? 0) + n)
    years.set(year, (years.get(year) ?? 0) + n)
  }
  const ascending = (a: number, b: number): number => a - b
  return { years, months, days, monthKeys: [...months.keys()].sort(ascending), dayKeys: [...days.keys()].sort(ascending), undated }
}

/**
 * Where the participant is in the timeline. `day` null shows the whole month; undefined means
 * "the newest day", which is what a new year or month opens on.
 */
export interface TimelineWish {
  undated?: boolean
  year?: number
  month?: number
  day?: number | null
}

export type TimelinePlace =
  | { undated: true }
  | { undated: false, year: number, month: number, day: number | null }

/**
 * The place to show for a wish, given the rows there are: the wished year, month and day where
 * they hold rows, else the newest that does, so a search or a deletion never leaves the
 * participant on an empty day. Undefined when there are no rows at all.
 */
export function settle (wish: TimelineWish, index: TimelineIndex): TimelinePlace | undefined {
  const { monthKeys, dayKeys } = index
  if (dayKeys.length === 0) return index.undated > 0 ? { undated: true } : undefined
  if (wish.undated === true && index.undated > 0) return { undated: true }

  const newestYear = monthOfKey(monthKeys[monthKeys.length - 1]).year
  const year = wish.year !== undefined && index.years.has(wish.year) ? wish.year : newestYear
  const month = wish.month !== undefined && index.months.has(wish.month) && monthOfKey(wish.month).year === year
    ? wish.month
    : newestIn(monthKeys, monthKey(year, 0), monthKey(year + 1, 0))
  if (wish.day === null) return { undated: false, year, month, day: null }
  const { year: y, month: m } = monthOfKey(month)
  const first = dayKeyOf(Date.UTC(y, m, 1))
  const next = dayKeyOf(Date.UTC(y, m + 1, 1))
  const day = wish.day !== undefined && wish.day >= first && wish.day < next && index.days.has(wish.day)
    ? wish.day
    : newestIn(dayKeys, first, next)
  return { undated: false, year, month, day }
}

/** The largest key in [from, to) of an ascending list; the list must hold one. */
function newestIn (keys: number[], from: number, to: number): number {
  for (let i = keys.length - 1; i >= 0; i--) {
    if (keys[i] < to && keys[i] >= from) return keys[i]
  }
  throw new Error('timeline: no key in range')
}

/** The day or month with rows before (-1) or after (+1) this one, or undefined at an end. */
export function step (keys: number[], current: number, direction: -1 | 1): number | undefined {
  const at = keys.indexOf(current)
  return at < 0 ? undefined : keys[at + direction]
}

/** Whether a row's moment belongs to a place. The bounds are worked out once, so the test per
 *  row is two comparisons (ADR-0035). */
export function inPlace (place: TimelinePlace): (ms: number | undefined) => boolean {
  if (place.undated) return (ms) => ms === undefined
  const { year, month } = monthOfKey(place.month)
  const [from, to] = place.day !== null
    ? [place.day * DAY_MS, (place.day + 1) * DAY_MS]
    : [Date.UTC(year, month, 1), Date.UTC(year, month + 1, 1)]
  return (ms) => ms !== undefined && ms >= from && ms < to
}
