import { CalendarVisualization, ChartVisualization, TextVisualization, VisualizationType, VisualizationData, Table } from '../types'
import { prepareCalendarData } from './prepareCalendarData'
import { prepareChartData, prepareHighlightedChartData } from './prepareChartData'
import { prepareHighlightedTextData, prepareTextData } from './prepareTextData'
import { Selection, selectionRows } from './selectionRows'

// One job per (ephemeral) worker, ADR-0032: a figure's data, or the rows behind one value of a
// figure (ADR-0048).
export type WorkerInput =
  | {
    kind: 'data'
    table: Table
    visualization: VisualizationType
    // display: "highlight" — one byte per row of `table`, 1 for a row that passes the filters.
    selected?: Uint8Array
  }
  | { kind: 'selection', table: Table, visualization: VisualizationType, selection: Selection }

self.onmessage = (e: MessageEvent<WorkerInput>) => {
  const input = e.data
  if (input.kind === 'selection') {
    try {
      const positions = selectionRows(input.table, input.visualization, input.selection)
      self.postMessage({ status: 'success', positions }, { transfer: [positions.buffer] })
    } catch (error) {
      console.error(error)
      self.postMessage({ status: 'error', positions: undefined })
    }
    return
  }

  createVisualizationData(input.table, input.visualization, input.selected)
    .then((visualizationData) => {
      self.postMessage({ status: 'success', visualizationData })
    })
    .catch((error) => {
      console.error(error)
      self.postMessage({ status: 'error', visualizationData: undefined })
    })
}

async function createVisualizationData (
  table: Table,
  visualization: VisualizationType,
  selected: Uint8Array | undefined
): Promise<VisualizationData> {
  if (table === undefined || visualization === undefined) throw new Error('Table and visualization are required')

  if (['line', 'bar', 'area'].includes(visualization.type)) {
    const chart = visualization as ChartVisualization
    return selected !== undefined ? await prepareHighlightedChartData(table, chart, selected) : await prepareChartData(table, chart)
  }

  if (['wordcloud'].includes(visualization.type)) {
    const text = visualization as TextVisualization
    return selected !== undefined ? await prepareHighlightedTextData(table, text, selected) : await prepareTextData(table, text)
  }

  if (visualization.type === 'calendar') {
    return await prepareCalendarData(table, visualization as CalendarVisualization, selected)
  }

  throw new Error(`Visualization type ${visualization.type} not supported`)
}
