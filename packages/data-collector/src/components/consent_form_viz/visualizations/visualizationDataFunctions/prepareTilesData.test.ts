import { prepareTilesData } from './prepareTilesData'
import { formatTileValue } from './util'
import { Table, TILE_STATISTICS, TilesVisualization, TileStatistic, TileValue, zTileStatistic, zTilesVisualization } from '../types'

// 2026-06-17 (a Wednesday) 21:30 UTC, and an hour, a day and a month later.
const T = 1781731800
const HOUR = 3600
const DAY = 24 * HOUR

const HEAD = ['conversation', 'role', 'message', 'time', 'hidden', 'sources', 'tokens']
const ROWS: string[][] = [
  ['A', 'user', 'A sourdough Recipe please', String(T), 'False', '[]', '10'],
  ['A', 'assistant', 'Here is a recipe', String(T + 60), 'False', '[{"url":"x"}]', '20'],
  ['A', 'user', 'Another recipe?', String(T + HOUR), 'True', '', ''],
  ['B', 'user', 'Rye flour', String(T + DAY), 'False', '[]', '5'],
  ['B', 'assistant', 'Use rye', String(T + DAY + 60), 'False', '[]', 'n/a'],
  ['C', 'user', 'The recipe for bread', String(T + 30 * DAY), 'False', '[]', '7'],
]

const table: Table = {
  id: 't',
  head: { cells: HEAD },
  body: { rows: ROWS.map((cells, i) => ({ id: String(i), cells })) },
  dateColumns: { time: { encoding: ['epoch-seconds'] } },
  displayTimezone: 'UTC',
}

function values (stats: Record<string, TileStatistic>, where?: TilesVisualization['tiles'][number]['where']): Record<string, TileValue> {
  const visualization: TilesVisualization = { type: 'tiles', title: { en: 'At a glance' }, tiles: [{ title: { en: 'Tile' }, stats, where }] }
  return prepareTilesData(table, visualization).tiles[0]
}

const shown = (v: TileValue): string => formatTileValue(v, 'en')

describe('prepareTilesData', () => {
  it('counts rows and distinct values, within the tile\'s where', () => {
    const v = values({ n: { statistic: 'rows' }, c: { statistic: 'distinct', column: 'conversation' } }, { column: 'role', is: 'user' })
    expect(v.n).toEqual({ kind: 'number', value: 4 })
    expect(v.c).toEqual({ kind: 'number', value: 3 })
  })

  it('summarises rows per value', () => {
    const v = values({
      median: { statistic: 'per_value', column: 'conversation', measure: 'median' },
      max: { statistic: 'per_value', column: 'conversation', measure: 'max' },
      mean: { statistic: 'per_value', column: 'conversation', measure: 'mean' },
    })
    expect(v.median).toEqual({ kind: 'number', value: 2 })
    expect(v.max).toEqual({ kind: 'number', value: 3 })
    expect(shown(v.mean)).toBe('2')
  })

  it('finds the most common value, its count and share', () => {
    const v = values({
      value: { statistic: 'most_common', column: 'role' },
      count: { statistic: 'most_common', column: 'role', output: 'count' },
      share: { statistic: 'most_common', column: 'role', output: 'share' },
    })
    expect(v.value).toEqual({ kind: 'text', value: 'user' })
    expect(v.count).toEqual({ kind: 'number', value: 4 })
    expect(shown(v.share)).toBe('67%')
  })

  it('groups a date for its most common hour or weekday, in the display zone', () => {
    const v = values({
      hour: { statistic: 'most_common', column: 'time', dateFormat: 'hour_cycle' },
      share: { statistic: 'most_common', column: 'time', dateFormat: 'hour_cycle', output: 'share' },
      weekday: { statistic: 'most_common', column: 'time', dateFormat: 'weekday_cycle' },
    }, { column: 'role', is: 'user' })
    expect(shown(v.hour)).toBe('21:00–22:00')
    expect(shown(v.share)).toBe('75%')
    expect(shown(v.weekday)).toBe('Wednesday')
  })

  it('takes the shares of a value, of true and of non-empty lists', () => {
    const v = values({
      user: { statistic: 'share', column: 'role', is: ['user'] },
      hidden: { statistic: 'share_true', column: 'hidden' },
      sources: { statistic: 'share_nonempty', column: 'sources' },
    })
    expect(shown(v.user)).toBe('67%')
    expect(shown(v.hidden)).toBe('17%')
    expect(shown(v.sources)).toBe('17%')
  })

  it('gives the earliest and latest date at its unit', () => {
    const v = values({
      first: { statistic: 'earliest', column: 'time', dateFormat: 'month' },
      last: { statistic: 'latest', column: 'time' },
    })
    expect(shown(v.first)).toBe('Jun 2026')
    expect(shown(v.last)).toBe('Jul 17, 2026')
  })

  it('finds the word most rows hold, in lower case and without stopwords', () => {
    const v = values({
      word: { statistic: 'top_word', column: 'message' },
      rows: { statistic: 'top_word', column: 'message', output: 'count' },
    }, { column: 'role', is: 'user' })
    expect(v.word).toEqual({ kind: 'text', value: 'recipe' })
    expect(v.rows).toEqual({ kind: 'number', value: 3 })
  })

  it('sums and summarises a number column, skipping what is not a number', () => {
    const v = values({
      sum: { statistic: 'number', column: 'tokens', measure: 'sum' },
      median: { statistic: 'number', column: 'tokens', measure: 'median' },
    })
    expect(v.sum).toEqual({ kind: 'number', value: 42 })
    expect(v.median).toEqual({ kind: 'number', value: 8.5 })
  })

  it('gives no value over no rows, or for a column the table lacks', () => {
    const none = values({ n: { statistic: 'rows' }, c: { statistic: 'distinct', column: 'conversation' } }, { column: 'role', is: 'system' })
    expect(none.n).toEqual({ kind: 'number', value: 0 })
    expect(none.c).toEqual({ kind: 'none' })
    expect(shown(none.c)).toBe('–')
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {})
    expect(values({ x: { statistic: 'distinct', column: 'nope' } }).x).toEqual({ kind: 'none' })
    spy.mockRestore()
  })
})

describe('the tile schema', () => {
  it('lists every statistic it accepts in TILE_STATISTICS', () => {
    const names = zTileStatistic.options.map((option) => option.shape.statistic.value)
    expect(names).toEqual([...TILE_STATISTICS])
  })

  it('rejects a tile without statistics or with a slot name that is not a word', () => {
    const tile = { title: { en: 'T' } }
    expect(zTilesVisualization.safeParse({ type: 'tiles', title: { en: 'R' }, tiles: [{ ...tile, stats: {} }] }).success).toBe(false)
    expect(zTilesVisualization.safeParse({ type: 'tiles', title: { en: 'R' }, tiles: [{ ...tile, stats: { 'a b': { statistic: 'rows' } } }] }).success).toBe(false)
    expect(zTilesVisualization.safeParse({ type: 'tiles', title: { en: 'R' }, tiles: [{ ...tile, stats: { n: { statistic: 'rows' } } }] }).success).toBe(true)
  })
})
