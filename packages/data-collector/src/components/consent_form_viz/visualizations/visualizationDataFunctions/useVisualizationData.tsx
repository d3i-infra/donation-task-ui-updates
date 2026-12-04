import { VisualizationType, VisualizationData, Table, TilesVisualization, TilesVisualizationData } from '../types'
import { useEffect, useState } from 'react'
import { selectVisualizationColumns } from './selectVisualizationColumns'
import type { Selection } from './selectionRows'
import type { WorkerInput } from './visualizationDataWorker'

type Status = 'loading' | 'success' | 'error'

/** `selected` (display: "highlight", ADR-0048): one byte per row of `table`, 1 for a row that
 *  passes the filters; the data then also carries the highlighted part. */
export default function useVisualizationData (
  table: Table,
  visualization: VisualizationType,
  selected?: Uint8Array
): [VisualizationData | undefined, Status] {
  const [visualizationData, setVisualizationData] = useState<VisualizationData>()
  const [status, setStatus] = useState<Status>('loading')

  useEffect(() => {
    if (window.Worker === undefined) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- PENDING_ISSUES "lint hygiene" entry 2026-08-26: useVisualizationData status resets are tied to the ephemeral-worker spawn/terminate sequence this effect owns (ADR-0032); splitting the status resets out into a render-phase pattern risks a redesign of the worker lifecycle in the exact file the ADR-0032 checks scrutinize (selectVisualizationColumns-before-postMessage, worker.terminate() on every path).
      setStatus('error')
      return
    }
    setStatus('loading')
    // Keep the previous result visible while this computation runs (stale-while-revalidate):
    // react.dev, "Synchronizing with Effects" > "Fetching data" documents exactly this shape —
    // an `ignore` flag set in the cleanup and checked before committing a result — for a race
    // between an old and a new async computation. `table`/`visualization` can change on every
    // debounced search or delete/undo (table_container.tsx), so a slower stale computation must
    // never overwrite a newer one; without the flag, `worker.terminate()` alone would have to be
    // trusted to always beat an already-queued `onmessage`, which is a timing assumption, not a
    // guarantee. (ts-fix2-review check 5 — the earlier "clear on new computation" version of
    // this effect traded stale-while-revalidate for a blank-and-reflow on every keystroke/delete,
    // which react.dev's own "Showing stale content while fresh content is loading" guidance
    // argues against; reverted.)
    let ignore = false
    // Spawn a worker per computation and terminate it as soon as it answers,
    // instead of keeping a persistent worker holding a clone of the table
    // alive for the lifetime of the figure (issue #122).
    const worker = new Worker(
      new URL('./visualizationDataWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<{ status: Status, visualizationData: VisualizationData }>) => {
      if (ignore) return
      setVisualizationData(e.data.visualizationData)
      setStatus(e.data.status)
      worker.terminate()
    }
    worker.onerror = () => {
      if (ignore) return
      setStatus('error')
      worker.terminate()
    }
    const input: WorkerInput = { kind: 'data', table: selectVisualizationColumns(table, visualization), visualization, selected }
    worker.postMessage(input)
    return () => {
      ignore = true
      worker.terminate()
    }
  }, [table, visualization, selected])

  return [visualizationData, status]
}

/**
 * The positions, within `table.body.rows`, of the rows behind one value of a figure (ADR-0048).
 * Computed on click in its own ephemeral worker over the projected columns (ADR-0032), so a
 * figure keeps no row lists between clicks.
 */
export async function computeSelectionRows (table: Table, visualization: VisualizationType, selection: Selection): Promise<Uint32Array> {
  return await new Promise((resolve, reject) => {
    if (window.Worker === undefined) {
      reject(new Error('Web Workers are not available'))
      return
    }
    const worker = new Worker(
      new URL('./visualizationDataWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<{ status: Status, positions?: Uint32Array }>) => {
      worker.terminate()
      if (e.data.status === 'success' && e.data.positions !== undefined) resolve(e.data.positions)
      else reject(new Error('Could not compute the rows of this selection'))
    }
    worker.onerror = () => {
      worker.terminate()
      reject(new Error('Could not compute the rows of this selection'))
    }
    const input: WorkerInput = { kind: 'selection', table: selectVisualizationColumns(table, visualization), visualization, selection }
    worker.postMessage(input)
  })
}

/**
 * A row of tiles' statistics (ADR-0058), over every row of `table` (the rows left after
 * deletions; the search and the chips do not reach tiles). Computed again after a deletion or
 * undo, in its own ephemeral worker over the projected columns, like a figure's data (ADR-0032).
 */
export function useTilesData (table: Table, visualization: TilesVisualization): [TilesVisualizationData | undefined, Status] {
  const [data, setData] = useState<TilesVisualizationData>()
  const [status, setStatus] = useState<Status>('loading')

  useEffect(() => {
    if (window.Worker === undefined) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- as in useVisualizationData: the status follows the worker this effect spawns and terminates (ADR-0032).
      setStatus('error')
      return
    }
    // The previous values stay shown until the new ones arrive (see useVisualizationData).
    let ignore = false
    const worker = new Worker(
      new URL('./visualizationDataWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<{ status: Status, visualizationData: TilesVisualizationData }>) => {
      if (ignore) return
      setData(e.data.visualizationData)
      setStatus(e.data.status)
      worker.terminate()
    }
    worker.onerror = () => {
      if (ignore) return
      setStatus('error')
      worker.terminate()
    }
    const input: WorkerInput = { kind: 'tiles', table: selectVisualizationColumns(table, visualization), visualization }
    worker.postMessage(input)
    return () => {
      ignore = true
      worker.terminate()
    }
  }, [table, visualization])

  return [data, status]
}
