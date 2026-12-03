import { ReactElement, useId, useMemo, useState } from 'react'
import Highlighter from 'react-highlight-words'
import TextBundle from '@eyra/feldspar'
import { resolveAll } from '../../../locale/text'
import { PropsUITableRow } from '../types'
import DeleteSvg from '../assets/images/delete.svg'
import { Table, Props } from './table'
import { getTranslations as tableTexts } from './table_texts'
import { TableCards } from './table_cards'
import { TableItems } from './table_items'
import { Pagination } from './pagination'
import { TimelineNav } from './timeline_nav'
import { summaryColumns } from './card_summary'
import {
  buildTimeline, DAY_MS, dayKeyOf, inPlace, monthKey, monthOfKey, rowMoments, settle, step,
  timelineDateColumn, TimelineWish
} from './timeline_index'
import { buildCellDisplay } from '../cell_display'
import { searchTerms } from '../search_rows'
import { OVERLAY_CONTENT, OVERLAY_STACK, useOverlayPanel } from '../overlay_panel'
import { PHONE_QUERY, useMediaQuery } from '../use_media_query'
import {
  calendarKey, calendarLabel, calendarMs, calendarParts, clockLabel, resolveDisplayTimezone
} from '../visualizations/visualizationDataFunctions/util'

/**
 * The timeline view (ADR-0050, ADR-0051): a table's rows by the date in its first declared date
 * column. A year, a month and a day of that month are picked from three blocks (timeline_nav.tsx);
 * the rows of the picked day, or of the whole month (the picked day clicked again), are listed under them newest first as the
 * phone's cards, a page at a time. Rows without a readable date are under "No date", so every
 * row stays reachable. A table without a declared date column falls back to the table.
 */
export function Timeline (props: Props): ReactElement {
  const column = timelineDateColumn(props.table.head.cells, props.table.dateColumns)
  if (column < 0) {
    console.error(`consent_form_viz: table "${props.table.id}" asks for the timeline but declares no date column, using the table`)
    return <Table {...props} />
  }
  return <TimelineView {...props} column={column} />
}

function TimelineView ({
  table, fullTable, locale, search, filterActive = search !== '', unfilteredRows, handleDelete, handleUndo,
  pageSize = 8, column
}: Props & { column: number }): ReactElement {
  const phone = useMediaQuery(PHONE_QUERY)
  const text = useMemo(() => ({ ...tableTexts(locale), ...resolveAll(translations, locale) }), [locale])
  const overlay = useOverlayPanel({ locale, align: 'opener' })
  const searchWords = useMemo(() => searchTerms(search), [search])
  const groupId = useId()

  const zone = resolveDisplayTimezone(table.displayTimezone)
  const cellDisplay = useMemo(
    () => buildCellDisplay({ head: table.head, dateColumns: table.dateColumns, dateLocale: table.dateLocale }, zone, locale),
    [table.head, table.dateColumns, table.dateLocale, zone, locale]
  )
  const headerNames = useMemo(() => table.head.cells.map((name) => table.headers?.[name] ?? name), [table.head.cells, table.headers])
  // A card's title: the table's own title column, never the date, which is the time before it.
  const titleColumn = useMemo(() => {
    const [first, second] = summaryColumns(table.head.cells, table.summaryColumns, table.dateColumns)
    return first !== column ? first : (second ?? first)
  }, [table.head.cells, table.summaryColumns, table.dateColumns, column])

  // Every row's date, read once (ADR-0035); the rows after deletions and after the filters are
  // counted from it.
  const { head, dateColumns, displayTimezone, dateLocale } = table
  const originalRows = table.originalBody.rows
  const moments = useMemo(
    () => rowMoments({ head, dateColumns, displayTimezone, dateLocale }, originalRows, column),
    [originalRows, head, dateColumns, displayTimezone, dateLocale, column]
  )
  const all = useMemo(() => buildTimeline(fullTable.body.rows, moments), [fullTable.body.rows, moments])
  const shown = useMemo(() => buildTimeline(table.body.rows, moments), [table.body.rows, moments])

  const [wish, setWish] = useState<TimelineWish>({})
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState<string | null>(null)
  const place = settle(wish, shown)

  // The rows of the picked day or month, newest first; the rows without a date in their order.
  let rows: PropsUITableRow[] = []
  if (place !== undefined) {
    const keep = inPlace(place)
    rows = table.body.rows.filter((row) => keep(moments.get(row)))
    if (!place.undated) rows.sort((a, b) => (moments.get(b) ?? 0) - (moments.get(a) ?? 0))
  }

  const nPages = Math.max(1, Math.ceil(rows.length / pageSize))
  const current = Math.min(page, nPages - 1)
  const slice = rows.slice(current * pageSize, current * pageSize + pageSize)

  function go (next: TimelineWish): void {
    setWish(next)
    setPage(0)
    setOpen(null)
  }
  const wholeMonth = place !== undefined && !place.undated && place.day === null
  const rowsLabel = (n: number): string => (n === 1 ? text.oneRow : text.rows_n.replace('{n}', n.toLocaleString(locale)))

  function stepBy (direction: -1 | 1): void {
    if (place === undefined || place.undated) return
    if (place.day !== null) {
      const day = step(shown.dayKeys, place.day, direction)
      if (day === undefined) return
      go(dayWish(day))
    } else {
      const month = step(shown.monthKeys, place.month, direction)
      if (month !== undefined) go({ year: monthOfKey(month).year, month, day: null })
    }
  }

  // Under the rows: "4 rows for this day out of 11 in total", the total after deletions.
  function partLabel (): string | undefined {
    if (place === undefined) return undefined
    const scope = place.undated ? text.forUndated : place.day === null ? text.forMonth : text.forDay
    return text.partOfTotal
      .replace('{rows}', rowsLabel(rows.length))
      .replace('{scope}', scope)
      .replace('{total}', fullTable.body.rows.length.toLocaleString(locale))
  }

  const collapsed = unfilteredRows === 0 && fullTable.deletedRowCount === 0
  if (collapsed) return <></>

  const cards = (cardRows: PropsUITableRow[]): ReactElement => (
    <TableCards
      rows={cardRows}
      headerNames={headerNames}
      cellDisplay={cellDisplay}
      summary={[titleColumn]}
      search={search}
      deleteOption={table.deleteOption}
      onDelete={(rowId) => handleDelete?.([rowId])}
      onShowFullValue={(opener, j, value) => overlay.show(opener, {
        title: headerNames[j],
        body: <Highlighter searchWords={searchWords} autoEscape textToHighlight={value} highlightClassName='bg-tertiary rounded-sm' />
      })}
      text={text}
      lead={place !== undefined && !place.undated ? (row) => { const ms = moments.get(row); return ms === undefined ? undefined : clockLabel(ms, locale) } : undefined}
      open={open}
      onOpenChange={setOpen}
    />
  )

  // The rows of a whole month, under a heading per day.
  function list (): ReactElement {
    if (place === undefined || place.undated || place.day !== null) return cards(slice)
    const groups: PropsUITableRow[][] = []
    let last: number | undefined
    for (const row of slice) {
      const day = dayKeyOf(moments.get(row) ?? 0)
      if (day !== last) groups.push([])
      groups[groups.length - 1].push(row)
      last = day
    }
    return (
      <>
        {groups.map((group, g) => {
          const day = dayKeyOf(moments.get(group[0]) ?? 0)
          const id = `${groupId}-${g}`
          return (
            <div key={day} role='group' aria-labelledby={id}>
              <p id={id} className='flex justify-between gap-2 px-3 py-1 bg-grey4 text-label font-label text-grey1'>
                <span>{calendarLabel(calendarKey(day * DAY_MS, 'day'), locale)}</span>
                <span className='font-body'>{rowsLabel(shown.days.get(day) ?? 0)}</span>
              </p>
              {cards(group)}
            </div>
          )
        })}
      </>
    )
  }

  function scopeBar (): ReactElement | null {
    if (place === undefined) return null
    const monthName = place.undated ? '' : calendarLabel(calendarKey(calendarMs(monthOfKey(place.month).year, monthOfKey(place.month).month), 'month'), locale)
    const title = place.undated
      ? text.noDate
      : place.day === null ? monthName : calendarLabel(calendarKey(place.day * DAY_MS, 'day'), locale)
    const keys = place.undated ? [] : place.day !== null ? shown.dayKeys : shown.monthKeys
    const at = place.undated ? -1 : keys.indexOf(place.day ?? place.month)
    const unit = place.undated ? '' : place.day !== null ? 'Day' : 'Month'
    const arrow = (direction: -1 | 1): ReactElement | null => (place.undated
      ? null
      : (
        <button
          type='button'
          aria-label={text[`${direction < 0 ? 'previous' : 'next'}${unit}`]}
          disabled={direction < 0 ? at <= 0 : at >= keys.length - 1}
          onClick={() => stepBy(direction)}
          className='shrink-0 flex items-center justify-center w-9 h-9 rounded text-primary text-2xl leading-none cursor-pointer hover:bg-primarylight disabled:text-grey3 disabled:cursor-default disabled:hover:bg-transparent'
        >
          {direction < 0 ? '‹' : '›'}
        </button>
        ))
    return (
      <div className='flex items-center justify-center gap-2 px-2 py-2 bg-white border-y-[0.2rem] border-grey4'>
        {arrow(-1)}
        <p className={`min-w-0 text-center font-bold text-grey1 leading-tight ${phone ? 'text-lg' : 'text-xl'}`} aria-live='polite'>{title}</p>
        {arrow(1)}
      </div>
    )
  }

  return (
    <div className='text-sm md:text-base'>
      <div className={`${OVERLAY_STACK} my-2 bg-grey6 rounded-md border-grey4 border-[0.2rem] overflow-hidden`}>
        <div className={OVERLAY_CONTENT} inert={overlay.open}>
          {place === undefined
            ? unfilteredRows > 0 && <p className='px-3 py-6 text-grey2'>{text.nothing}</p>
            : (
              <>
                <TimelineNav
                  all={all}
                  shown={shown}
                  place={place}
                  phone={phone}
                  searching={searchWords.length > 0}
                  locale={locale}
                  text={text}
                  rowsLabel={rowsLabel}
                  onYear={(year) => go({ year, day: wholeMonth ? null : undefined })}
                  onUndated={() => go({ undated: true })}
                  onMonth={(month) => go({ year: monthOfKey(month).year, month, day: wholeMonth ? null : undefined })}
                  onDay={(day) => go(place.undated || place.day !== day ? dayWish(day) : { year: place.year, month: place.month, day: null })}
                />
                {scopeBar()}
                <div className='font-table-row'>{list()}</div>
              </>
              )}
          {/* Under the rows: the table's size, undo, deleting what the filters show, and the pages. */}
          <div className='px-3 pb-1 flex flex-wrap items-center justify-between gap-x-4 min-h-[2.5rem]'>
            <div className='flex flex-wrap items-center gap-x-4 gap-y-1 py-2'>
              <TableItems table={fullTable} searchedTable={table} part={partLabel()} handleUndo={() => handleUndo?.()} locale={locale} />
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
            <Pagination page={current} setPage={setPage} nPages={nPages} locale={locale} />
          </div>
        </div>
        {overlay.panel}
      </div>
    </div>
  )
}

/** The wish for one day: its year, month and the day itself. */
function dayWish (day: number): TimelineWish {
  const { year, month } = calendarParts(day * DAY_MS)
  return { year, month: monthKey(year, month), day }
}

// de/it/es are provisional machine translations, like the rest of those locales.
const translations = {
  year: new TextBundle().add('en', 'Year').add('nl', 'Jaar').add('de', 'Jahr').add('it', 'Anno').add('es', 'Año'),
  month: new TextBundle().add('en', 'Month').add('nl', 'Maand').add('de', 'Monat').add('it', 'Mese').add('es', 'Mes'),
  day: new TextBundle().add('en', 'Day').add('nl', 'Dag').add('de', 'Tag').add('it', 'Giorno').add('es', 'Día'),
  noDate: new TextBundle().add('en', 'No date').add('nl', 'Geen datum').add('de', 'Kein Datum').add('it', 'Senza data').add('es', 'Sin fecha'),
  oneRow: new TextBundle().add('en', '1 row').add('nl', '1 rij').add('de', '1 Zeile').add('it', '1 riga').add('es', '1 fila'),
  /** {n}: a number of rows. */
  rows_n: new TextBundle().add('en', '{n} rows').add('nl', '{n} rijen').add('de', '{n} Zeilen').add('it', '{n} righe').add('es', '{n} filas'),
  /** Under the rows. {rows}: "4 rows" or "1 row"; {scope}: forDay, forMonth or forUndated; {total}: the table's rows. */
  partOfTotal: new TextBundle()
    .add('en', '{rows} {scope} out of {total} in total')
    .add('nl', '{rows} {scope} van de {total} in totaal')
    .add('de', '{rows} {scope} von insgesamt {total}')
    .add('it', '{rows} {scope} su {total} in totale')
    .add('es', '{rows} {scope} de {total} en total'),
  forDay: new TextBundle().add('en', 'for this day').add('nl', 'voor deze dag').add('de', 'an diesem Tag').add('it', 'per questo giorno').add('es', 'de este día'),
  forMonth: new TextBundle().add('en', 'for this month').add('nl', 'voor deze maand').add('de', 'in diesem Monat').add('it', 'per questo mese').add('es', 'de este mes'),
  forUndated: new TextBundle().add('en', 'without a date').add('nl', 'zonder datum').add('de', 'ohne Datum').add('it', 'senza data').add('es', 'sin fecha'),
  previousDay: new TextBundle()
    .add('en', 'Previous day with rows')
    .add('nl', 'Vorige dag met rijen')
    .add('de', 'Vorheriger Tag mit Zeilen')
    .add('it', 'Giorno precedente con righe')
    .add('es', 'Día anterior con filas'),
  nextDay: new TextBundle()
    .add('en', 'Next day with rows')
    .add('nl', 'Volgende dag met rijen')
    .add('de', 'Nächster Tag mit Zeilen')
    .add('it', 'Giorno successivo con righe')
    .add('es', 'Día siguiente con filas'),
  previousMonth: new TextBundle()
    .add('en', 'Previous month with rows')
    .add('nl', 'Vorige maand met rijen')
    .add('de', 'Vorheriger Monat mit Zeilen')
    .add('it', 'Mese precedente con righe')
    .add('es', 'Mes anterior con filas'),
  nextMonth: new TextBundle()
    .add('en', 'Next month with rows')
    .add('nl', 'Volgende maand met rijen')
    .add('de', 'Nächster Monat mit Zeilen')
    .add('it', 'Mese successivo con righe')
    .add('es', 'Mes siguiente con filas'),
  nothing: new TextBundle()
    .add('en', 'Nothing matches the search or the filters.')
    .add('nl', 'Niets komt overeen met de zoekopdracht of de filters.')
    .add('de', 'Nichts entspricht der Suche oder den Filtern.')
    .add('it', 'Nulla corrisponde alla ricerca o ai filtri.')
    .add('es', 'Nada coincide con la búsqueda o los filtros.')
}
