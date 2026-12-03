import { interpretTimestamp, wallClockInZone, isEmptyCell, Interpretation } from './interpretTimestamp'
import { resolveDisplayTimezone } from './util'
import { Table } from '../types'

/**
 * Every value of a date column as wall-clock milliseconds in the display zone (ADR-0043): an
 * instant through `wallClockInZone`, a `local` as its own wall clock, and null for any other
 * status. `unplotted` counts the non-empty values that could not be read. Charts and the
 * calendar both read dates through this one function, so they cannot disagree.
 *
 * A column with no declared spec is never guessed at: every non-empty value is unplotted,
 * handled explicitly here (empty cells still report `empty`, via the same check
 * interpretTimestamp itself uses) rather than by fabricating a `{ encoding: [] }` sentinel spec
 * the schema forbids (ts-idiom-merged T49).
 */
export function wallClockColumn (table: Pick<Table, 'dateColumns' | 'displayTimezone' | 'dateLocale'>, raw: string[], column: string): { wall: Array<number | null>, unplotted: number } {
  const spec = table.dateColumns?.[column]
  const zone = resolveDisplayTimezone(table.displayTimezone)
  const ctx = { locale: table.dateLocale }
  const wall: Array<number | null> = new Array(raw.length)
  let unplotted = 0
  for (let i = 0; i < raw.length; i++) {
    const r: Interpretation = spec !== undefined
      ? interpretTimestamp(raw[i], spec, ctx)
      : (isEmptyCell(raw[i]) ? { status: 'empty' } : { status: 'unsupported' })
    if (r.status === 'instant') {
      wall[i] = wallClockInZone(r.epochMs, zone)
    } else if (r.status === 'local') {
      wall[i] = r.wallClockMs
    } else {
      wall[i] = null
      if (r.status !== 'empty') unplotted++
    }
  }
  return { wall, unplotted }
}
