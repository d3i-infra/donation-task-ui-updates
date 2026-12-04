import { Table, Tile, TileStatistic, TileValue, TilesVisualization, TilesVisualizationData } from '../types'
import { getTableColumn, tokenize, wallBucket } from './util'
import { wallClockColumn } from './wallClockColumn'
import stopwords from '../figures/common_stopwords'

/**
 * Every tile's statistics over the table's rows (ADR-0058): the rows left after deletions, never
 * filtered by the search or the chips. Each statistic gives one value; a statistic over no rows,
 * or over no readable values, gives `none`. Runs in the figures' worker over the projected
 * columns (selectVisualizationColumns.ts).
 */
export function prepareTilesData (table: Table, visualization: TilesVisualization): TilesVisualizationData {
  return {
    type: 'tiles',
    tiles: visualization.tiles.map((tile) => tileValues(table, tile))
  }
}

// A column the table lacks (getTableColumn throws) leaves that statistic, or with a `where` the
// whole tile, without a value instead of failing the row; the validator reports it beforehand.
function tileValues (table: Table, tile: Tile): Record<string, TileValue> {
  const values: Record<string, TileValue> = {}
  let rows: number[] | undefined
  try {
    rows = tileRows(table, tile)
  } catch (error) {
    console.error(error)
  }
  for (const [name, statistic] of Object.entries(tile.stats)) {
    try {
      values[name] = rows === undefined ? NONE : statisticValue(table, rows, statistic)
    } catch (error) {
      console.error(error)
      values[name] = NONE
    }
  }
  return values
}

/** The positions of the rows the tile counts: every row, or those its `where` keeps. */
function tileRows (table: Table, tile: Tile): number[] {
  const n = table.body.rows.length
  if (tile.where === undefined) return Array.from({ length: n }, (_, i) => i)
  const cells = getTableColumn(table, tile.where.column)
  const keep = new Set(Array.isArray(tile.where.is) ? tile.where.is : [tile.where.is])
  const rows: number[] = []
  for (let i = 0; i < cells.length; i++) if (keep.has(cells[i])) rows.push(i)
  return rows
}

const NONE: TileValue = { kind: 'none' }

function statisticValue (table: Table, rows: number[], statistic: TileStatistic): TileValue {
  if (statistic.statistic === 'rows') return { kind: 'number', value: rows.length }
  if (rows.length === 0) return NONE
  const cells = getTableColumn(table, statistic.column)
  if (cells.length === 0) return NONE

  switch (statistic.statistic) {
    case 'distinct':
      return { kind: 'number', value: valueCounts(cells, rows).size }

    case 'per_value': {
      const counts = [...valueCounts(cells, rows).values()]
      return counts.length === 0 ? NONE : { kind: 'number', value: summarise(counts, statistic.measure) }
    }

    case 'most_common': {
      const output = statistic.output ?? 'value'
      if (statistic.dateFormat !== undefined) {
        const format = statistic.dateFormat
        const { wall } = wallClockColumn(table, cells, statistic.column)
        const buckets = new Map<number, number>()
        let dated = 0
        for (const i of rows) {
          const ms = wall[i]
          if (ms === null) continue
          const bucket = wallBucket(ms, format)
          buckets.set(bucket, (buckets.get(bucket) ?? 0) + 1)
          dated++
        }
        const top = largest(buckets)
        if (top === undefined) return NONE
        if (output === 'count') return { kind: 'number', value: top[1] }
        if (output === 'share') return { kind: 'percent', value: top[1] / dated }
        return { kind: 'date', value: top[0], format }
      }
      const counts = valueCounts(cells, rows)
      const top = largest(counts)
      if (top === undefined) return NONE
      if (output === 'count') return { kind: 'number', value: top[1] }
      if (output === 'share') return { kind: 'percent', value: top[1] / sum([...counts.values()]) }
      return { kind: 'text', value: top[0] }
    }

    case 'share': {
      const accepted = new Set(Array.isArray(statistic.is) ? statistic.is : [statistic.is])
      return share(rows, (i) => accepted.has(cells[i]))
    }

    case 'share_true':
      return share(rows, (i) => TRUE.has(cells[i].trim()))

    case 'share_nonempty':
      return share(rows, (i) => !EMPTY_LIST.has(cells[i].trim()))

    case 'earliest':
    case 'latest': {
      const { wall } = wallClockColumn(table, cells, statistic.column)
      let found: number | undefined
      for (const i of rows) {
        const ms = wall[i]
        if (ms === null) continue
        if (found === undefined || (statistic.statistic === 'earliest' ? ms < found : ms > found)) found = ms
      }
      const format = statistic.dateFormat ?? 'day'
      return found === undefined ? NONE : { kind: 'date', value: wallBucket(found, format), format }
    }

    case 'top_word': {
      // In how many rows each word occurs, as the word cloud reads words (lower case here, so
      // "Recipe" and "recipe" are one word), without its stopwords.
      const rowsWith = new Map<string, number>()
      const seen = new Set<string>()
      for (const i of rows) {
        seen.clear()
        for (const token of tokenize(cells[i])) {
          const word = token.toLowerCase()
          if (seen.has(word) || STOPWORDS.has(word)) continue
          seen.add(word)
          rowsWith.set(word, (rowsWith.get(word) ?? 0) + 1)
        }
      }
      const top = largest(rowsWith)
      if (top === undefined) return NONE
      return statistic.output === 'count' ? { kind: 'number', value: top[1] } : { kind: 'text', value: top[0] }
    }

    case 'number': {
      const numbers: number[] = []
      for (const i of rows) {
        const cell = cells[i].trim()
        const n = cell === '' ? NaN : Number(cell)
        if (!Number.isNaN(n)) numbers.push(n)
      }
      if (numbers.length === 0) return NONE
      return { kind: 'number', value: statistic.measure === 'sum' ? sum(numbers) : summarise(numbers, statistic.measure) }
    }
  }
}

const STOPWORDS = new Set(stopwords.map((word) => word.toLowerCase()))
// The text forms a true/false column arrives in.
const TRUE = new Set(['true', 'True', 'TRUE', '1'])
// A list cell that holds nothing: empty, or an empty JSON list or object.
const EMPTY_LIST = new Set(['', '[]', '{}', 'null'])

/** How many of `rows` have each non-empty value. */
function valueCounts (cells: string[], rows: number[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const i of rows) {
    const value = cells[i]
    if (value === '') continue
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return counts
}

/** The entry with the largest count; on a tie the smallest key, so the result never depends on
 *  the order of the rows. */
function largest<K extends string | number> (counts: Map<K, number>): [K, number] | undefined {
  let best: [K, number] | undefined
  for (const [key, count] of counts) {
    if (best === undefined || count > best[1] || (count === best[1] && key < best[0])) best = [key, count]
  }
  return best
}

function share (rows: number[], holds: (i: number) => boolean): TileValue {
  let n = 0
  for (const i of rows) if (holds(i)) n++
  return { kind: 'percent', value: n / rows.length }
}

function sum (values: number[]): number {
  let total = 0
  for (const v of values) total += v
  return total
}

function summarise (values: number[], measure: 'median' | 'mean' | 'max' | 'min'): number {
  if (measure === 'mean') return sum(values) / values.length
  // A loop, not Math.max(...values): spreading a large table's values overflows the stack.
  if (measure === 'max') return values.reduce((a, b) => (b > a ? b : a))
  if (measure === 'min') return values.reduce((a, b) => (b < a ? b : a))
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}
