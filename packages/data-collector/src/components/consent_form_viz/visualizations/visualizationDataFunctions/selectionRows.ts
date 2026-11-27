import { CalendarVisualization, ChartVisualization, DateFormat, Table, TextVisualization, VisualizationType } from '../types'
import { chartXValues } from './prepareChartData'
import { cellTerms } from './prepareTextData'
import { calendarRange, getTableColumn } from './util'
import { wallClockColumn } from './wallClockColumn'

/** One value of a figure a participant can pick: an x value of a chart, a word of a cloud. */
export interface Selection {
  value: string
  // The chart's resolved date granularity, so a date bucket means what the figure shows.
  dateFormat?: DateFormat
}

/**
 * The positions, within `table.body.rows`, of the rows behind one value of a figure
 * (ADR-0048). Run it on the whole non-deleted table, not on the figure's filtered input, so a
 * second pick in the same figure adds rows instead of narrowing the first.
 */
export function selectionRows (table: Table, visualization: VisualizationType, selection: Selection): Uint32Array {
  if (['line', 'bar', 'area'].includes(visualization.type)) {
    const { groupBy, placed } = chartXValues(table, visualization as ChartVisualization, selection.dateFormat)
    return positionsWhere(groupBy.length, (i) => placed[i] && groupBy[i] === selection.value)
  }

  if (visualization.type === 'wordcloud') {
    const text = visualization as TextVisualization
    const texts = getTableColumn(table, text.textColumn)
    return positionsWhere(texts.length, (i) => texts[i] != null && cellTerms(texts[i], text).includes(selection.value))
  }

  if (visualization.type === 'calendar') {
    // A month, day or hour: the rows whose date falls in it.
    const calendar = visualization as CalendarVisualization
    const range = calendarRange(selection.value)
    if (range === undefined) return new Uint32Array(0)
    const { wall } = wallClockColumn(table, getTableColumn(table, calendar.dateColumn), calendar.dateColumn)
    return positionsWhere(wall.length, (i) => {
      const ms = wall[i]
      return ms !== null && ms >= range.start && ms < range.end
    })
  }

  throw new Error(`Visualization type ${visualization.type} has no selection`)
}

function positionsWhere (n: number, matches: (i: number) => boolean): Uint32Array {
  // A byte per row, then the result at its final size, instead of a growing number[]; `matches`
  // runs once per row (for a word cloud it tokenizes the cell).
  const hit = new Uint8Array(n)
  let count = 0
  for (let i = 0; i < n; i++) {
    if (matches(i)) {
      hit[i] = 1
      count++
    }
  }
  const positions = new Uint32Array(count)
  let next = 0
  for (let i = 0; i < n; i++) if (hit[i] === 1) positions[next++] = i
  return positions
}
