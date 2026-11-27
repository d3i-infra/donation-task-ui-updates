import { selectionRows } from './selectionRows'
import { prepareChartData, prepareHighlightedChartData } from './prepareChartData'
import { prepareHighlightedTextData } from './prepareTextData'
import { ChartVisualization, Table, TextVisualization, zDateColumnSpec } from '../types'

function table (head: string[], rows: string[][], extra: Partial<Table> = {}): Table {
  return { id: 't', head: { cells: head }, body: { rows: rows.map((cells, i) => ({ id: String(i), cells })) }, ...extra }
}

const byGroup: ChartVisualization = { title: {}, type: 'bar', group: { column: 'g' }, values: [{ column: 'v', aggregate: 'sum' }] }
const groups = table(['g', 'v'], [['a', '1'], ['b', '2'], ['a', '3'], ['c', '4']])

const words: TextVisualization = { title: {}, type: 'wordcloud', textColumn: 'text', tokenize: true }
const texts = table(['text'], [['red bike'], ['blue bike'], ['red car'], ['green']])

describe('selectionRows', () => {
  it('finds the rows of a chart bucket', () => {
    expect(Array.from(selectionRows(groups, byGroup, { value: 'a' }))).toEqual([0, 2])
    expect(Array.from(selectionRows(groups, byGroup, { value: 'z' }))).toEqual([])
  })

  it('leaves out rows outside a numeric range', () => {
    const ranged: ChartVisualization = { ...byGroup, group: { column: 'g', range: [1, 2] } }
    const numbers = table(['g', 'v'], [['1', '1'], ['5', '1'], ['1', '1']])
    expect(Array.from(selectionRows(numbers, ranged, { value: '1' }))).toEqual([0, 2])
    expect(Array.from(selectionRows(numbers, ranged, { value: '5' }))).toEqual([])
  })

  it('finds the rows of a word, as the cloud tokenizes them', () => {
    expect(Array.from(selectionRows(texts, words, { value: 'bike' }))).toEqual([0, 1])
    expect(Array.from(selectionRows(texts, words, { value: 'red' }))).toEqual([0, 2])
  })

  it('reads an auto date axis at the granularity the chart shows, not one resolved from the rows', async () => {
    // Two years of data: `auto` resolves to months over the whole table.
    const dates = table(['Date', 'v'], [
      ['2020-01-15T12:00:00Z', '1'],
      ['2020-01-20T12:00:00Z', '1'],
      ['2021-12-15T12:00:00Z', '1']
    ], { dateColumns: { Date: zDateColumnSpec.parse({ encoding: 'iso-8601' }) }, displayTimezone: 'UTC' })
    const auto: ChartVisualization = { title: {}, type: 'bar', group: { column: 'Date', dateFormat: 'auto' }, values: [{ column: 'v' }] }

    const chart = await prepareChartData(dates, auto)
    expect(chart.dateFormat).toBe('month')
    const january = String(chart.data[0].Date)
    expect(Array.from(selectionRows(dates, auto, { value: january, dateFormat: chart.dateFormat }))).toEqual([0, 1])
  })
})

describe('prepareHighlightedChartData', () => {
  it('adds the aggregate over the selected rows to every bucket of the whole table', async () => {
    const selected = Uint8Array.from([1, 0, 0, 1])
    const chart = await prepareHighlightedChartData(groups, byGroup, selected)
    expect(chart.highlighted).toBe(true)
    const byX = Object.fromEntries(chart.data.map((d) => [d.g, [d.v, d.v__selected]]))
    expect(byX).toEqual({ a: [4, 1], b: [2, 0], c: [4, 4] })
  })

  it('gives zero to every bucket when nothing is selected', async () => {
    const chart = await prepareHighlightedChartData(groups, byGroup, new Uint8Array(4))
    expect(chart.data.map((d) => d.v__selected)).toEqual([0, 0, 0])
  })
})

describe('prepareHighlightedTextData', () => {
  it('keeps the words of the whole table and counts each among the selected rows', async () => {
    const data = await prepareHighlightedTextData(texts, words, Uint8Array.from([0, 0, 1, 1]))
    expect(data.highlighted).toBe(true)
    const counts = Object.fromEntries(data.topTerms.map((t) => [t.text, t.selectedValue]))
    expect(counts).toEqual({ red: 1, bike: 0, blue: 0, car: 1, green: 1 })
  })
})
