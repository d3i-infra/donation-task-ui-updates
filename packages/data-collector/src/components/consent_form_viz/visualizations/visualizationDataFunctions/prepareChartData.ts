import { formatDate, getTableColumn, resolveDateFormat } from './util'
import { wallClockColumn } from './wallClockColumn'
import { Table, TickerFormat, ChartVisualizationData, ChartVisualization, AxisSettings, DateFormat, SELECTED_SUFFIX } from '../types'

export async function prepareChartData (
  table: Table,
  visualization: ChartVisualization
): Promise<ChartVisualizationData> {
  if (table.body.rows.length === 0) return { type: visualization.type, xKey: '', xLabel: '', yKeys: {}, data: [], unplotted: 0 }

  const { aggregate, unplotted, dateFormat } = aggregateData(table, visualization)
  const visualizationData = createVisualizationData(table, visualization, aggregate, unplotted)
  if (dateFormat !== undefined) visualizationData.dateFormat = dateFormat
  return visualizationData
}

/**
 * The chart over every row, with each data point also carrying `<yKey>__selected`: the same
 * aggregate over the rows `selected` marks (display: "highlight", ADR-0048). Both use the
 * buckets of the whole table, so a highlighted part always sits on a bar or point shown.
 */
export async function prepareHighlightedChartData (
  table: Table,
  visualization: ChartVisualization,
  selected: Uint8Array
): Promise<ChartVisualizationData> {
  const visualizationData = await prepareChartData(table, visualization)
  if (visualizationData.data.length === 0) return visualizationData

  const part = await prepareChartData(selectRows(table, selected), withDateFormat(visualization, visualizationData.dateFormat))
  const partByX = new Map<string, Record<string, any>>()
  for (const d of part.data) partByX.set(String(d[visualizationData.xKey]), d)

  const yKeys = Object.keys(visualizationData.yKeys)
  for (const d of visualizationData.data) {
    const p = partByX.get(String(d[visualizationData.xKey]))
    for (const key of yKeys) d[key + SELECTED_SUFFIX] = p?.[key] ?? 0
  }
  visualizationData.highlighted = true
  return visualizationData
}

/** The x value of every row, as the chart buckets it; `placed` is false for a row on no bucket
 *  (an empty or unreadable date, or a value outside `group.range`). `dateFormat` fixes the
 *  granularity of a date axis instead of resolving `auto` from these rows. */
export function chartXValues (
  table: Table,
  visualization: ChartVisualization,
  dateFormat?: DateFormat
): { groupBy: string[], placed: boolean[] } {
  const { groupBy, placed } = prepareX(table, withDateFormat(visualization, dateFormat))
  const range = visualization.group.range
  if (range !== undefined) {
    for (let i = 0; i < groupBy.length; i++) {
      const x = Number(groupBy[i])
      if (x < range[0] || x > range[1]) placed[i] = false
    }
  }
  return { groupBy, placed }
}

function withDateFormat (visualization: ChartVisualization, dateFormat: DateFormat | undefined): ChartVisualization {
  if (dateFormat === undefined || visualization.group.dateFormat === undefined) return visualization
  return { ...visualization, group: { ...visualization.group, dateFormat } }
}

function selectRows (table: Table, selected: Uint8Array): Table {
  return { ...table, body: { rows: table.body.rows.filter((_, i) => selected[i] === 1) } }
}

function createVisualizationData (
  table: Table,
  visualization: ChartVisualization,
  aggregate: Record<string, PrepareAggregatedData>,
  unplotted: number
): ChartVisualizationData {
  const visualizationData = initializeVisualizationData(table, visualization)
  visualizationData.unplotted = unplotted

  visualizationData.data = Object.values(aggregate)
    .sort((a: any, b: any) => (a.sortBy < b.sortBy ? -1 : b.sortBy < a.sortBy ? 1 : 0))
    .map((d) => {
      for (const key of Object.keys(d.values)) d.values[key] = Math.round(d.values[key] * 100) / 100

      return {
        ...d.values,
        [d.xKey]: d.xValue,
        __sortBy: d.sortBy
      }
    })

  return visualizationData
}

function initializeVisualizationData (table: Table, visualization: ChartVisualization): ChartVisualizationData {
  const yKeys: Record<string, AxisSettings> = {}
  for (const value of visualization.values) {
    let tickerFormat: TickerFormat = 'default'
    if (value.aggregate === 'pct' || value.aggregate === 'count_pct') tickerFormat = 'percent'

    if (value.group_by === undefined) {
      const label = value.label !== undefined ? value.label : value.column
      yKeys[value.column] = { id: value.column, label, tickerFormat }
    } else {
      const uniqueValues = Array.from(new Set(getTableColumn(table, value.group_by)))
      for (const uniqueValue of uniqueValues) {
        const id = `${value.column}.GROUP_BY.${uniqueValue}`
        yKeys[id] = { id, label: uniqueValue, tickerFormat }
      }
    }
  }

  return {
    type: visualization.type,
    xKey: visualization.group.column,
    xLabel: visualization.group.label,
    yKeys,
    data: [],
    unplotted: 0
  }
}

function aggregateData (
  table: Table,
  visualization: ChartVisualization
): { aggregate: Record<string, PrepareAggregatedData>, unplotted: number, dateFormat?: DateFormat } {
  const aggregate: Record<string, PrepareAggregatedData> = {}

  const { groupBy, xSortable, unplotted, placed, dateFormat } = prepareX(table, visualization)
  const nRows = table.body.rows.length
  const xKey = visualization.group.column

  const anyAddZeroes = visualization.values.some((value) => value.addZeroes === true)
  if (anyAddZeroes && xSortable != null) {
    for (const [uniqueValue, sortby] of Object.entries(xSortable)) {
      aggregate[uniqueValue] = {
        sortBy: sortby,
        xKey,
        xValue: uniqueValue,
        values: {}
      }
    }
  }

  for (const value of visualization.values) {
    // loop over all y values

    const aggFun = value.aggregate !== undefined ? value.aggregate : 'count'

    const yValues = getTableColumn(table, value.column)
    if (yValues.length === 0) throw new Error(`Y column ${table.id}.${value.column} not found`)

    // If group_by column is specified, the columns in the aggregated data will be the unique group_by
    // column values. As suffix we use the value column, separated with .GROUP_BY.. This is used
    // so that we can relate the aggregated data back to the value specification
    let yGroup: null | string[] = null
    if (value.group_by !== undefined) { yGroup = getTableColumn(table, value.group_by).map((v) => `${value.column}.GROUP_BY.${v}`) }

    // if missing values should be treated as zero, we need to add the missing values after knowing all groups
    const addZeroes = value.addZeroes ?? false
    const groupSummary: Record<string, { n: number, sum: number }> = {}

    for (let i = 0; i < nRows; i++) {
      // loop over rows of table
      if (placed[i] === false) continue

      const xValue = groupBy[i]

      if (visualization.group.range !== undefined) {
        if (Number(xValue) < visualization.group.range[0] || Number(xValue) > visualization.group.range[1]) {
          continue
        }
      }

      const yValue = yValues[i]
      // Number() never returns null/undefined (only NaN for unparsable input), so
      // `Number(yValue) ?? 0` never actually falls back -- a non-numeric cell poisons
      // the running sum with NaN. Guard against NaN explicitly instead.
      const numericYValue = Number(yValue)
      const yValueOrZero = Number.isNaN(numericYValue) ? 0 : numericYValue
      const group = yGroup != null ? yGroup[i] : value.column

      const sortBy = xSortable != null ? xSortable[xValue] : groupBy[i]

      // calculate group summary statistics. This is used for the mean, pct and count_pct aggregations
      if (groupSummary[group] === undefined) groupSummary[group] = { n: 0, sum: 0 }
      if (aggFun === 'count_pct' || aggFun === 'mean') groupSummary[group].n += 1
      if (aggFun === 'pct') groupSummary[group].sum += yValueOrZero

      if (aggregate[xValue] === undefined) {
        aggregate[xValue] = {
          sortBy: sortBy,
          xKey,
          xValue: String(xValue),
          values: {}
        }
      }

      if (aggregate[xValue].values[group] === undefined) aggregate[xValue].values[group] = 0
      if (aggFun === 'count' || aggFun === 'count_pct') aggregate[xValue].values[group] += 1
      if (aggFun === 'sum' || aggFun === 'mean' || aggFun === 'pct') {
        aggregate[xValue].values[group] += yValueOrZero
      }
    }

    // use groupSummary to calculate the mean, pct and count_pct aggregations
    Object.keys(groupSummary).forEach((group) => {
      for (const xValue of Object.keys(aggregate)) {
        if (aggregate[xValue].values[group] === undefined) {
          if (addZeroes) aggregate[xValue].values[group] = 0
          else continue
        }
        if (aggFun === 'mean') {
          aggregate[xValue].values[group] = Number(aggregate[xValue].values[group]) / groupSummary[group].n
        }
        if (aggFun === 'count_pct') {
          aggregate[xValue].values[group] = (100 * Number(aggregate[xValue].values[group])) / groupSummary[group].n
        }
        if (aggFun === 'pct') {
          aggregate[xValue].values[group] = (100 * Number(aggregate[xValue].values[group])) / groupSummary[group].sum
        }
      }
    })
  }

  return { aggregate, unplotted, dateFormat }
}

function prepareX (
  table: Table,
  visualization: ChartVisualization
): { groupBy: string[], xSortable: Record<string, string | number> | null, unplotted: number, placed: boolean[], dateFormat?: DateFormat } {
  const column = visualization.group.column
  const raw = getTableColumn(table, column)
  if (raw.length === 0) {
    throw new Error(`X column ${table.id}.${column} not found`)
  }
  let groupBy: string[] = raw
  // let xSortable: Array<string | number> | null = null // separate variable allows using epoch time for sorting dates
  let xSortable: Record<string, string | number> | null = null // map x values to sortable values
  let unplotted = 0
  const placed = new Array<boolean>(raw.length).fill(true)
  let dateFormat: DateFormat | undefined

  // ADD CODE TO TRANSFORM TO DATE, BUT THEN ALSO KEEP AN INDEX BASED ON THE DATE ORDER
  if (visualization.group.dateFormat !== undefined) {
    const read = wallClockColumn(table, raw, column)
    const wall = read.wall
    unplotted = read.unplotted
    for (let i = 0; i < wall.length; i++) if (wall[i] === null) placed[i] = false
    dateFormat = resolveDateFormat(wall, visualization.group.dateFormat)
    ;[groupBy, xSortable] = formatDate(wall, dateFormat)
  }

  if (visualization.group.levels !== undefined) {
    xSortable = {}

    for (let i = 0; i < visualization.group.levels.length; i++) {
      const level = visualization.group.levels[i]
      xSortable[level] = i
    }
  }

  return { groupBy, xSortable, unplotted, placed, dateFormat }
}

export interface PrepareAggregatedData {
  xKey: string
  xValue: string
  values: Record<string, number>
  sortBy: number | string
  tickerFormat?: TickerFormat
}
