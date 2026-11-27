import {
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    ReactElement,
    MouseEvent
} from 'react'
import Highlighter from 'react-highlight-words'
import {
    TableWithContext,
} from './types'
import DeleteSvg from './assets/images/delete.svg'
import { Pagination } from './pagination'
import TextBundle from '@eyra/feldspar'
import { resolveAll } from '../../locale/text'
import { TableItems } from "./table_items"
import { PropsUITableRow } from "./types"
import { resolveDisplayTimezone } from "./visualization_plugin/visualizationDataFunctions/util"
import { buildCellDisplay } from "./cell_display"
import { decodeHtmlEntities } from './visualization_plugin/visualizationDataFunctions/util'
import { boundsFor, distributeColumnWidths, measureColumns, WIDTH_SAMPLE_ROWS } from './column_widths'
import { OVERLAY_CONTENT, OVERLAY_STACK, useOverlayPanel } from './overlay_panel'
import { searchTerms } from './search_rows'
import { TableCards } from './table_cards'
import { summaryColumns } from './card_summary'
import { PHONE_QUERY, useMediaQuery } from './use_media_query'

export interface Props {
  /** The rows to show: the table after the search and the figures' filter chips. */
  table: TableWithContext
  /** The whole table, for its row counts. */
  fullTable: TableWithContext
  locale: string
  search: string
  /** True while the search or a filter chip narrows the rows shown. */
  filterActive?: boolean
  unfilteredRows: number
  /** Deletes these rows, or every row shown (after all filters) when none are given. */
  handleDelete?: (rowIds?: string[]) => void
  handleUndo?: () => void
  pageSize?: number
}

const CELL_PADDING_PX = 24 // px-3 on both sides of a cell
// The icon columns are kept narrow: width goes to the data. Their buttons stay
// at least 24 px, the minimum target size (WCAG 2.5.8).
const DELETE_COLUMN_PX = 32
const EXPAND_COLUMN_PX = 28
const ICON_CELL_CLASS = 'min-h-[2.1rem] md:min-h-[2.5rem] flex items-center justify-center'

export const Table = ({
  table,
  fullTable,
  locale,
  search,
  filterActive = search !== '',
  unfilteredRows,
  handleDelete,
  handleUndo,
  pageSize = 7
}: Props): ReactElement => {
  const [page, setPage] = useState(0)
  const phone = useMediaQuery(PHONE_QUERY)
  const columnNames = table.head.cells
  // The row whose cells wrap onto several lines instead of being cut off; one
  // at a time, so the table does not grow out of view.
  const [expanded, setExpanded] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const tableRef = useRef<HTMLTableElement>(null)
  const [available, setAvailable] = useState({ width: 0, font: '' })
  // Widths are measured in the table's own font, so wait until it has loaded.
  const [fontsReady, setFontsReady] = useState(() => document.fonts == null || document.fonts.status === 'loaded')
  const nPages = Math.ceil(table.body.rows.length / pageSize)
  // No rows left. A table that never had any collapses completely; one whose
  // rows were all deleted keeps its bottom bar, so Undo stays in reach.
  const empty = unfilteredRows === 0
  const collapsed = empty && fullTable.deletedRowCount === 0
  const text = useMemo(() => getTranslations(locale), [locale])
  // Full values open over the table, level with the row they came from; the
  // table grows when a value needs more room.
  const overlay = useOverlayPanel({ locale, align: 'opener' })

  const cellClass = 'min-h-[2.1rem] md:min-h-[2.5rem] px-3 flex items-center font-table-row'

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- PENDING_ISSUES "lint hygiene" entry 2026-08-26: pagination reset on table swap; fix needs ADR-0031-safe redesign
    setPage((page) => Math.max(0, Math.min(page, nPages - 1)))
  }, [table, nPages])

  useEffect(() => {
    if (fontsReady) return
    let cancelled = false
    void document.fonts.ready.then(() => { if (!cancelled) setFontsReady(true) })
    return () => { cancelled = true }
  }, [fontsReady])

  useLayoutEffect(() => {
    // Set the exact height of the grid row, so its height animates, and
    // follow it as rows expand or a full value opens.
    const outer = ref.current
    const inner = innerRef.current
    if (outer == null || inner == null) return
    if (collapsed) {
      outer.style.gridTemplateRows = '0rem'
      return
    }
    function responsiveHeight (): void {
      if (outer == null || inner == null) return
      outer.style.gridTemplateRows = `${inner.scrollHeight}px`
    }
    responsiveHeight()
    const observer = new ResizeObserver(responsiveHeight)
    observer.observe(inner)
    return () => observer.disconnect()
  }, [nPages, collapsed])

  useLayoutEffect(() => {
    // Column widths are in pixels, so they follow the width the table gets and
    // its font size, which changes at the md breakpoint.
    const element = scrollRef.current
    if (element == null) return
    const observer = new ResizeObserver((entries) => {
      const width = entries[entries.length - 1].contentRect.width
      const font = tableRef.current != null ? getComputedStyle(tableRef.current).font : ''
      setAvailable((current) => (current.width === width && current.font === font ? current : { width, font }))
    })
    observer.observe(element)
    return () => observer.disconnect()
    // Again when the table returns after a phone's cards (a phone turned sideways).
  }, [phone])

  const items = useMemo(() => {
    const items: Array<PropsUITableRow | null> = new Array(pageSize).fill(null)
    for (let i = 0; i < pageSize; i++) {
      const index = page * pageSize + i
      if (table.body.rows[index] !== undefined) items[i] = table.body.rows[index]
    }
    return items
  }, [table, page, pageSize])

  // Validated once per declared zone (ADR-0035), not per row: `Intl.DateTimeFormat` throws a
  // RangeError for a `timeZone` the browser's ICU rejects, and that construction otherwise
  // happens lazily inside `displayTimestamp` while rendering a cell.
  const zone = useMemo(() => {
    const resolved = resolveDisplayTimezone(table.displayTimezone)
    if (table.displayTimezone !== undefined && resolved !== table.displayTimezone) {
      console.error(`consent_form_viz: table "${table.id}" has an invalid display_timezone "${table.displayTimezone}", falling back to ${resolved}`)
    }
    return resolved
  }, [table.id, table.displayTimezone])
  const cellDisplay = useMemo(
    () => buildCellDisplay({ head: table.head, dateColumns: table.dateColumns, dateLocale: table.dateLocale }, zone, locale),
    [table.head, table.dateColumns, table.dateLocale, zone, locale]
  )

  const headerNames = useMemo(
    () => columnNames.map((name) => table.headers?.[name] ?? name),
    [columnNames, table.headers]
  )

  // The widest sampled value per column, as displayed. Taken from originalBody
  // so the layout does not jump while the participant searches, deletes rows
  // or pages through the table.
  const measured = useMemo(() => {
    if (available.font === '' || !fontsReady) return null
    const sample = table.originalBody.rows.slice(0, WIDTH_SAMPLE_ROWS)
    const columns = columnNames.map((_, j) => sample.map((row) => {
      const cell = row.cells[j] ?? ''
      return cellDisplay[j]?.(cell) ?? cell
    }))
    const values = measureColumns(columns, available.font)
    // Header labels are bold, which is wider.
    const headers = measureColumns(headerNames.map((name) => [name]), `bold ${available.font}`)
    return {
      natural: values.natural.map((width, j) => Math.max(width, headers.natural[j])),
      averageCharPx: values.averageCharPx
    }
  }, [table.originalBody, columnNames, headerNames, cellDisplay, available.font, fontsReady])

  const fixedColumnsPx = (table.deleteOption ? DELETE_COLUMN_PX : 0) + EXPAND_COLUMN_PX
  const columnWidths = useMemo(() => {
    if (measured == null || available.width === 0) return null
    const bounds = boundsFor(measured.averageCharPx, CELL_PADDING_PX)
    return distributeColumnWidths(measured.natural, available.width - fixedColumnsPx, bounds)
  }, [measured, available.width, fixedColumnsPx])

  // Wider than the box when the columns did not fit: the table then scrolls
  // sideways instead of squeezing the values further.
  const tableWidth = columnWidths == null ? 0 : columnWidths.reduce((sum, width) => sum + width, fixedColumnsPx)
  const scrolls = columnWidths != null && tableWidth > available.width + 1

  function toggleExpanded (id: string): void {
    setExpanded((current) => (current === id ? null : id))
  }

  function showFullValue (opener: HTMLElement, column: number, shown: string): void {
    overlay.show(opener, {
      title: headerNames[column],
      body: <Highlighter searchWords={searchTerms(search)} autoEscape textToHighlight={shown} highlightClassName='bg-tertiary rounded-sm' />
    })
  }

  function renderHeaderCell (displayName: string, i: number): ReactElement {
    return <HeaderCell key={`header ${i}`} name={displayName} cellClass={cellClass} />
  }

  function renderRow (item: PropsUITableRow | null, i: number): ReactElement | null {
    if (item == null && i >= unfilteredRows) return null
    if (item == null) {
      return (
        <tr key={`{empty ${i}`} className='border-b-2 border-grey4'>
          <td>
            <div className={cellClass} />
          </td>
        </tr>
      )
    }
    return (
      <Row
        key={item.id}
        item={item}
        cellDisplay={cellDisplay}
        headerNames={headerNames}
        search={search}
        cellClass={cellClass}
        deleteOption={table.deleteOption}
        onDelete={() => handleDelete?.([item.id])}
        expanded={expanded === item.id}
        onToggle={() => toggleExpanded(item.id)}
        onShowFullValue={showFullValue}
        text={text}
      />
    )
  }

  return (
    <div
      ref={ref}
      className='grid grid-cols-1 transition-[grid,color] duration-500 relative overflow-hidden text-sm md:text-base'
    >
      <div ref={innerRef} className={`h-min ${collapsed ? 'invisible' : ''}`}>
        {/* overflow-hidden: the header band follows the box's rounded corners. */}
        <div className={`${OVERLAY_STACK} my-2 bg-grey6 rounded-md border-grey4 border-[0.2rem] overflow-hidden`}>
          <div className={OVERLAY_CONTENT} inert={overlay.open}>
            {phone
              ? (
                // On a phone the rows are cards: every field readable, nothing to scroll sideways.
                <div className={`pb-2 ${empty ? 'hidden' : ''}`}>
                  <TableCards
                    rows={items.filter((item): item is PropsUITableRow => item != null)}
                    headerNames={headerNames}
                    cellDisplay={cellDisplay}
                    summary={summaryColumns(columnNames, table.summaryColumns, table.dateColumns)}
                    search={search}
                    deleteOption={table.deleteOption}
                    onDelete={(rowId) => handleDelete?.([rowId])}
                    onShowFullValue={showFullValue}
                    text={text}
                  />
                </div>
                )
              : (
                <>
                {/* Focusable only when it scrolls sideways, so keyboard users can scroll it too. */}
                <div
                  ref={scrollRef}
                  // No side or top padding: the header band reaches the edges of the box.
                  className={`pb-2 max-w-full overflow-x-auto ${empty ? 'hidden' : ''}`}
                  tabIndex={scrolls ? 0 : undefined}
                  role={scrolls ? 'region' : undefined}
                  aria-label={scrolls ? table.title : undefined}
                >
                  <table
                    ref={tableRef}
                    className='table-fixed font-table-row'
                    // Widths are only known once the box has been measured; until
                    // then the browser divides the space evenly.
                    style={columnWidths == null ? { width: '100%' } : { width: `${tableWidth}px` }}
                  >
                    {columnWidths != null && (
                      <colgroup>
                        <col style={{ width: `${EXPAND_COLUMN_PX}px` }} />
                        {table.deleteOption && <col style={{ width: `${DELETE_COLUMN_PX}px` }} />}
                        {columnWidths.map((width, i) => (
                          <col key={`col ${i}`} style={{ width: `${width}px` }} />
                        ))}
                      </colgroup>
                    )}
                    <thead>
                      {/* A darker band with bold labels, so the header stands apart from the rows. */}
                      <tr className='bg-grey4 border-b-2 border-grey3 border-solid'>
                        <th scope='col'><span className='sr-only'>{text.expandColumn}</span></th>
                        {table.deleteOption && <th scope='col'><span className='sr-only'>{text.delete}</span></th>}
                        {headerNames.map(renderHeaderCell)}
                      </tr>
                    </thead>
                    <tbody>{items.map(renderRow)}</tbody>
                  </table>
                </div>
                </>
                )}
            {/* Under the table: its size, undo, deleting what the filters show, and the pages. */}
            <div className='px-3 pb-1 flex flex-wrap items-center justify-between gap-x-4 min-h-[2.5rem]'>
              <div className='flex flex-wrap items-center gap-x-4 gap-y-1 py-2'>
                <TableItems table={fullTable} searchedTable={table} handleUndo={() => handleUndo?.()} locale={locale} />
                {table.deleteOption && filterActive && table.body.rows.length > 0 && (
                  <button
                    type='button'
                    onClick={() => handleDelete?.()}
                    className='flex items-center gap-1 text-delete text-label md:text-title7 font-label cursor-pointer hover:underline'
                  >
                    <img src={DeleteSvg} className='w-5 h-5' alt='' />
                    {text.deleteShown.replace('{n}', table.body.rows.length.toLocaleString(locale, { useGrouping: true }))}
                  </button>
                )}
              </div>
              <Pagination page={page} setPage={setPage} nPages={nPages} locale={locale} />
            </div>
          </div>
          {overlay.panel}
        </div>
      </div>
    </div>
  )
}

/**
 * A column header. A label cut off by its column gets a tooltip with the full
 * text; checked again whenever the column is resized.
 */
function HeaderCell ({ name, cellClass }: { name: string, cellClass: string }): ReactElement {
  const textRef = useRef<HTMLDivElement>(null)
  const [cut, setCut] = useState(false)

  useLayoutEffect(() => {
    const element = textRef.current
    if (element == null) return
    function update (): void {
      if (element == null) return
      setCut(element.scrollWidth > element.clientWidth + 1)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [name])

  return (
    <th scope='col' title={cut ? name : undefined}>
      {/* Important: feldspar's styles.css, which loads after ours, gives
          .font-table-row a weight of 400 that would override font-bold. */}
      <div className={`text-left ${cellClass} font-bold!`}>
        <div ref={textRef} className='min-w-0 truncate'>{name}</div>
      </div>
    </th>
  )
}

/**
 * One table row. Cells are cut off on one line; a row with cut-off text can be
 * expanded so its cells wrap. The whole row acts as the button: it turns blue
 * on hover, stays lightly tinted while open, and its tooltip says what a click
 * does. A chevron first in the row marks it as expandable and is the button
 * keyboard and screen-reader users reach. A value still too long in an
 * expanded row gets a button that opens it in full over the table.
 */
function Row ({
  item, cellDisplay, headerNames, search, cellClass, deleteOption, onDelete,
  expanded, onToggle, onShowFullValue, text
}: {
  item: PropsUITableRow
  cellDisplay: Array<((cell: string) => string | null) | undefined>
  headerNames: string[]
  search: string
  cellClass: string
  deleteOption: boolean
  onDelete: () => void
  expanded: boolean
  onToggle: () => void
  onShowFullValue: (opener: HTMLElement, column: number, shown: string) => void
  text: Record<string, string>
}): ReactElement {
  const rowRef = useRef<HTMLTableRowElement>(null)
  const [overflows, setOverflows] = useState(false)
  const displays = item.cells.map((cell, j) => cellDisplay[j]?.(cell))
  const expandable = expanded || overflows

  useLayoutEffect(() => {
    // Whether any value is cut off depends on the column widths, so check
    // again whenever a cell is resized (the row itself may keep its size), and
    // right after the row opens or closes: an open row wraps, so nothing is cut
    // off while it is open, and closing it must bring the toggle back.
    const row = rowRef.current
    if (row == null) return
    const texts = Array.from(row.querySelectorAll<HTMLElement>('[data-cell-text]'))
    function update (): void {
      setOverflows(texts.some((element) => element.scrollWidth > element.clientWidth + 1))
    }
    update()
    const observer = new ResizeObserver(update)
    for (const element of texts) observer.observe(element)
    return () => observer.disconnect()
  }, [item, expanded])

  function onRowClick (event: MouseEvent<HTMLTableRowElement>): void {
    if (!expandable) return
    // Selecting the row, following a link or opening a full value is not a toggle.
    if ((event.target as Element).closest('button, a, [data-row-control]') != null) return
    onToggle()
  }

  // The browser's own tooltip, as on the help button: it waits before showing
  // and is not on the checkbox, which does something else.
  const hint = expandable ? (expanded ? text.collapseHint : text.expandHint) : undefined

  return (
    <tr
      ref={rowRef}
      // --row-bg is also read by a cell's inline "Read more", which covers the
      // end of the text and so needs the row's exact colour: primarylight on
      // hover, and half of it over the table's grey6 while open. Hovering
      // "Read more" highlights only that button, not the row.
      className={`border-b-2 border-grey4 border-solid align-top bg-[var(--row-bg,transparent)] ${
        expanded ? '[--row-bg:#EEF2FB]' : ''
      } ${expandable ? 'cursor-pointer [&:hover:not(:has([data-read-more]:hover))]:[--row-bg:#E3EAFD]' : ''}`}
      onClick={onRowClick}
    >
      <td title={hint}>
        <div className={ICON_CELL_CLASS}>
          {expandable && (
            <button
              type='button'
              aria-expanded={expanded}
              aria-label={expanded ? text.showLess : text.showRow}
              onClick={onToggle}
              className='flex items-center justify-center w-6 h-6 rounded text-primary cursor-pointer'
            >
              <span className={`block motion-safe:transition-transform ${expanded ? 'rotate-90' : ''}`}>{chevronIcon}</span>
            </button>
          )}
        </div>
      </td>
      {deleteOption && (
        <td data-row-control>
          <div className={ICON_CELL_CLASS}>
            {/* Removes the row at once; Undo under the table brings it back. */}
            <button
              type='button'
              aria-label={`${text.deleteRow}: ${displays[0] ?? item.cells[0] ?? ''}`}
              title={text.deleteRow}
              onClick={onDelete}
              className='flex items-center justify-center w-7 h-7 rounded cursor-pointer hover:bg-deletelight'
            >
              <img src={DeleteSvg} className='w-5 h-5' alt='' />
            </button>
          </div>
        </td>
      )}
      {item.cells.map((cell, j) => (
        <td key={j} title={hint}>
          <Cell
            cell={cell}
            display={displays[j]}
            column={headerNames[j]}
            search={search}
            cellClass={cellClass}
            expanded={expanded}
            onShowFull={(opener) => onShowFullValue(opener, j, displays[j] ?? cell)}
            text={text}
          />
        </td>
      ))}
    </tr>
  )
}

function Cell ({
  cell,
  display,
  column,
  search,
  cellClass,
  expanded,
  onShowFull,
  text
}: {
  cell: string
  display?: string | null
  column: string
  search: string
  cellClass: string
  expanded: boolean
  onShowFull: (opener: HTMLElement) => void
  text: Record<string, string>
}): ReactElement {
  const textRef = useRef<HTMLDivElement>(null)
  const [clamped, setClamped] = useState(false)
  const isUrl = /^https?:\/\//.test(cell)
  // display is '' for an empty value and the formatted text otherwise;
  // null/undefined means the raw cell is shown as it is.
  const shown = display ?? cell
  const searchWords = useMemo(() => searchTerms(search), [search])

  useLayoutEffect(() => {
    // An expanded value is capped at a few lines; past that it opens in full.
    const element = textRef.current
    if (element == null || !expanded) {
      setClamped(false)
      return
    }
    function update (): void {
      if (element == null) return
      setClamped(element.scrollHeight > element.clientHeight + 1)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [expanded, shown])

  const highlighted = (
    <Highlighter searchWords={searchWords} autoEscape textToHighlight={shown} highlightClassName='bg-tertiary rounded-sm' />
  )

  return (
    <div className={`${cellClass} ${expanded ? 'flex-col items-start py-2' : ''}`}>
      {/* A container, so "Read more" can follow the column's width (below). */}
      <div className={expanded ? '@container relative min-w-0 w-full' : 'min-w-0 flex-1 flex'}>
        <div
          ref={textRef}
          data-cell-text
          className={expanded
            ? 'whitespace-pre-line [overflow-wrap:anywhere] line-clamp-6'
            : 'min-w-0 flex-1 whitespace-nowrap overflow-hidden text-ellipsis'}
        >
          {isUrl
            // The link goes where the export meant: "&amp;" in an HTML export's URL is "&".
            ? <a href={decodeHtmlEntities(cell)} className='text-primary' target='_blank' rel='noopener noreferrer'>{highlighted}</a>
            : highlighted}
        </div>
        {expanded && clamped && (
          // Inline after the cut-off text: laid over the end of the last line,
          // in the row's colour, with its own ellipsis in front. In a column
          // too narrow for that it goes on its own line under the text.
          // Narrow-first, with arbitrary properties: feldspar's styles.css loads
          // after ours, and its plain .absolute/.hidden would override a
          // variant of the same utility.
          <button
            type='button'
            aria-label={`${text.readMore}: ${column}`}
            // Its own tooltip: the cell's says what a click on the row does.
            title={text.readMoreHint}
            onClick={(event) => onShowFull(event.currentTarget)}
            data-read-more
            className='[margin-top:0.25rem] @min-[12rem]:[position:absolute] @min-[12rem]:[right:0] @min-[12rem]:[bottom:0] @min-[12rem]:[margin-top:0] flex items-center gap-1 px-1 whitespace-nowrap rounded bg-[var(--row-bg,transparent)] text-primary cursor-pointer hover:bg-primarylight'
          >
            <span className='text-grey1 [display:none] @min-[12rem]:[display:inline]' aria-hidden='true'>…</span>
            {magnifierIcon}
            <span className='underline'>{text.readMore}</span>
          </button>
        )}
      </div>
    </div>
  )
}

const chevronIcon = (
  <svg className='h-5 w-5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.5' aria-hidden='true'>
    <path strokeLinecap='round' strokeLinejoin='round' d='m9 6 6 6-6 6' />
  </svg>
)

const magnifierIcon = (
  <svg className='h-4 w-4' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden='true'>
    <path strokeLinecap='round' strokeLinejoin='round' d='m21 21-5.2-5.2M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z' />
  </svg>
)

function getTranslations (locale: string): Record<string, string> {
  return resolveAll(translations, locale)
}

// de/it/es are provisional machine translations, like the rest of those locales.
const translations = {
  delete: new TextBundle()
    .add('en', 'Delete')
    .add('nl', 'Verwijder')
    .add('de', 'Löschen')
    .add('it', 'Elimina')
    .add('es', 'Eliminar'),
  deleteRow: new TextBundle()
    .add('en', 'Delete row')
    .add('nl', 'Rij verwijderen')
    .add('de', 'Zeile löschen')
    .add('it', 'Elimina riga')
    .add('es', 'Eliminar fila'),
  /** {n}: number of rows shown after search. */
  deleteShown: new TextBundle()
    .add('en', 'Delete all {n} shown')
    .add('nl', 'Alle {n} getoonde verwijderen')
    .add('de', 'Alle {n} angezeigten löschen')
    .add('it', 'Elimina tutte le {n} mostrate')
    .add('es', 'Eliminar las {n} mostradas'),
  expandHint: new TextBundle()
    .add('en', 'Click to show the full row')
    .add('nl', 'Klik om de hele rij te tonen')
    .add('de', 'Klicken, um die ganze Zeile anzuzeigen')
    .add('it', 'Clicchi per mostrare l\'intera riga')
    .add('es', 'Haga clic para mostrar la fila completa'),
  collapseHint: new TextBundle()
    .add('en', 'Click to show less')
    .add('nl', 'Klik om minder te tonen')
    .add('de', 'Klicken, um weniger anzuzeigen')
    .add('it', 'Clicchi per mostrare meno')
    .add('es', 'Haga clic para mostrar menos'),
  showRow: new TextBundle()
    .add('en', 'Show full row')
    .add('nl', 'Hele rij tonen')
    .add('de', 'Ganze Zeile anzeigen')
    .add('it', 'Mostra l\'intera riga')
    .add('es', 'Mostrar la fila completa'),
  showLess: new TextBundle()
    .add('en', 'Show less')
    .add('nl', 'Minder tonen')
    .add('de', 'Weniger anzeigen')
    .add('it', 'Mostra meno')
    .add('es', 'Mostrar menos'),
  expandColumn: new TextBundle()
    .add('en', 'Show full row')
    .add('nl', 'Hele rij tonen')
    .add('de', 'Ganze Zeile anzeigen')
    .add('it', 'Mostra l\'intera riga')
    .add('es', 'Mostrar la fila completa'),
  readMore: new TextBundle()
    .add('en', 'Read more')
    .add('nl', 'Lees meer')
    .add('de', 'Weiterlesen')
    .add('it', 'Leggi tutto')
    .add('es', 'Leer más'),
  readMoreHint: new TextBundle()
    .add('en', 'Click to read the full text')
    .add('nl', 'Klik om de volledige tekst te lezen')
    .add('de', 'Klicken, um den ganzen Text zu lesen')
    .add('it', 'Clicchi per leggere il testo completo')
    .add('es', 'Haga clic para leer el texto completo')
}
