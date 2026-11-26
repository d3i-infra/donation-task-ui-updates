import { CalendarVisualization, CalendarVisualizationData, Table } from '../types'
import { getTableColumn, hourStart } from './util'
import { wallClockColumn } from './wallClockColumn'

/**
 * Rows per hour of the calendar's date column, read through wallClockColumn (ADR-0043). Days,
 * months and years are sums of hours, so the figure can show any of them from this one result.
 * `selected` (display: "highlight"): one byte per row, 1 for a row that passes the filters; each
 * hour then also counts those rows.
 */
export async function prepareCalendarData (
  table: Table,
  visualization: CalendarVisualization,
  selected?: Uint8Array
): Promise<CalendarVisualizationData> {
  const raw = getTableColumn(table, visualization.dateColumn)
  const { wall, unplotted } = wallClockColumn(table, raw, visualization.dateColumn)

  const totals = new Map<number, number>()
  const inSelection = new Map<number, number>()
  for (let i = 0; i < wall.length; i++) {
    const ms = wall[i]
    if (ms === null) continue
    const hour = hourStart(ms)
    totals.set(hour, (totals.get(hour) ?? 0) + 1)
    if (selected !== undefined && selected[i] === 1) inSelection.set(hour, (inSelection.get(hour) ?? 0) + 1)
  }

  const hours = Float64Array.from(totals.keys()).sort()
  const counts = new Uint32Array(hours.length)
  for (let i = 0; i < hours.length; i++) counts[i] = totals.get(hours[i]) ?? 0

  const data: CalendarVisualizationData = { type: 'calendar', hours, counts, unplotted }
  if (selected !== undefined) {
    data.selected = new Uint32Array(hours.length)
    for (let i = 0; i < hours.length; i++) data.selected[i] = inSelection.get(hours[i]) ?? 0
    data.highlighted = true
  }
  return data
}
