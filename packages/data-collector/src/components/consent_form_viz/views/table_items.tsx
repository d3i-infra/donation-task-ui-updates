import { useMemo, ReactElement } from 'react'
import TextBundle from '@eyra/feldspar'
import { resolveAll } from '../../../locale/text'
import { TableWithContext } from '../types'
import UndoSvg from '../assets/images/undo.svg'

interface Props {
  table: TableWithContext
  searchedTable: TableWithContext
  /** In place of the row count, the count of the part shown, such as the timeline's day or month
   *  ("4 rows for this day out of 11 in total"). */
  part?: string
  handleUndo: () => void
  locale: string
}

export const TableItems = ({ table, searchedTable, part, handleUndo, locale }: Props): ReactElement => {
  const text = useMemo(() => getTranslations(locale), [locale])

  const deleted = table.deletedRowCount
  const n = table.body.rows.length
  const searched = searchedTable.body.rows.length
  const total = table.originalBody.rows.length - table.deletedRowCount

  const nLabel = n.toLocaleString(locale, { useGrouping: true })
  const totalLabel = total.toLocaleString(locale, { useGrouping: true })
  const searchLabel = searched.toLocaleString(locale, { useGrouping: true })
  const deletedLabel = deleted.toLocaleString(locale, { useGrouping: true }) + ' ' + text.deleted

  function rowsLabel (): string {
    if (n === 0) return text.noData
    if (part !== undefined) return part
    if (searched < n) return searchLabel + ' / ' + nLabel + ' ' + text.rows
    return nLabel + ' ' + text.rows
  }

  // The table's size, shown under it next to the page controls.
  return (
    <div
      key={`${totalLabel}_${deleted}`}
      className='flex flex-wrap items-center gap-x-2 animate-fadeIn text-label md:text-title7 font-label text-grey1'
    >
      <div className={n > 0 ? '' : 'hidden'}>
        {table.head.cells.length.toLocaleString(locale)} {text.columns},
      </div>
      <div key={totalLabel} className='animate-fadeIn'>
        {rowsLabel()}
        {deleted > 0 ? ',' : ''}
      </div>
      {deleted > 0 && (
        <div className='flex items-center gap-2'>
          {deletedLabel}
          <button type='button' data-undo onClick={handleUndo} className='flex items-center gap-1 text-primary cursor-pointer hover:underline'>
            <img src={UndoSvg} className='w-5 h-5' alt='' />
            {text.undo}
          </button>
        </div>
      )}
    </div>
  )
}

function getTranslations (locale: string): Record<string, string> {
  return resolveAll(translations, locale)
}

const translations = {
  columns: new TextBundle()
    .add('en', 'columns')
    .add('nl', 'kolommen')
    .add('de', 'Spalten')
    .add('it', 'colonne')
    .add('es', 'columnas'),
  rows: new TextBundle()
    .add('en', 'rows')
    .add('nl', 'rijen')
    .add('de', 'Zeilen')
    .add('it', 'righe')
    .add('es', 'filas'),
  noData: new TextBundle()
    .add('en', 'no data')
    .add('nl', 'geen data')
    .add('de', 'keine Daten')
    .add('it', 'nessun dato')
    .add('es', 'sin datos'),
  deleted: new TextBundle()
    .add('en', 'deleted')
    .add('nl', 'verwijderd')
    .add('de', 'gelöscht')
    .add('it', 'eliminate')
    .add('es', 'eliminadas'),
  undo: new TextBundle()
    .add('en', 'Undo')
    .add('nl', 'Herstel')
    .add('de', 'Rückgängig')
    .add('it', 'Annulla')
    .add('es', 'Deshacer')
}
