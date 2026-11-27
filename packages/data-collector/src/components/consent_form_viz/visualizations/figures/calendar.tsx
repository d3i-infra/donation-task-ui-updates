import { Fragment, ReactElement, useMemo } from 'react'
import TextBundle from '@eyra/feldspar'
import { resolveAll } from '../../../../locale/text'
import { CalendarVisualizationData } from '../types'
import {
  CalendarParts, CalendarUnit, calendarKey, calendarLabel, calendarMs, calendarNames, calendarParts, daysInMonth,
  hourLabel, hourRangeLabel
} from '../visualizationDataFunctions/util'

interface Props {
  visualizationData: CalendarVisualizationData
  locale: string
  // The cells picked in this calendar (chips): month, day or hour keys.
  selectedValues?: string[]
  // Set for an interactive calendar: a click on a cell picks it (ADR-0048).
  onPick?: (key: string) => void
  // True while any filter narrows the table.
  filterActive?: boolean
  // The figure's standard height (px): the months view is used only when it fits in it.
  height?: number
}

interface Count {
  n: number
  // Among the filtered rows (display "highlight").
  s: number
}

// Shades of the app's primary blue by how many rows a cell holds, lightest first, with the
// text colour each needs. Picked cells are yellow (tertiary) and cells outside the selection
// grey, like the words of a word cloud.
const SHADES: Array<[string, string]> = [
  ['bg-[#E3EAFD]', 'text-grey1'],
  ['bg-[#B3C6F8]', 'text-grey1'],
  ['bg-[#4272EF]', 'text-white'],
  ['bg-[#1E3FCC]', 'text-white']
]

// The months view: a header row and one row of month cells per year, plus the caption and legend.
const MONTH_ROW_PX = 32
const MONTHS_CHROME_PX = 110

/**
 * Rows per year, month, day or hour of a date column, at the unit that best fits the span of
 * the data it is given (ADR-0048): a row of months per year beyond three months (or the years
 * themselves when those rows would not fit the figure's height), a calendar per month beyond
 * three days, and the hours of each day otherwise. There is no manual switch: in display
 * "filtered" a pick narrows the data, so the calendar zooms in by itself (a year opens as its
 * months, a month as its days, a day as its hours) and zooms back out when the pick is removed.
 * Every cell is a button, so the calendar needs no separate value list.
 */
export default function Calendar ({ visualizationData, locale, selectedValues = [], onPick, filterActive = false, height = 250 }: Props): ReactElement {
  const text = useMemo(() => resolveAll(translations, locale), [locale])
  const names = calendarNames(locale)
  const highlighted = filterActive && visualizationData.highlighted === true

  // Totals per month, day and hour key: at most one entry per hour that holds rows.
  const totals = useMemo(() => {
    const year = new Map<string, Count>()
    const month = new Map<string, Count>()
    const day = new Map<string, Count>()
    const hour = new Map<string, Count>()
    const { hours, counts, selected } = visualizationData
    for (let i = 0; i < hours.length; i++) {
      const n = counts[i]
      const s = selected?.[i] ?? 0
      for (const [map, unit] of [[year, 'year'], [month, 'month'], [day, 'day'], [hour, 'hour']] as const) {
        const key = calendarKey(hours[i], unit)
        const c = map.get(key)
        if (c === undefined) map.set(key, { n, s })
        else { c.n += n; c.s += s }
      }
    }
    return { year, month, day, hour }
  }, [visualizationData])

  // The span of the data, first to last hour, decides the unit and which periods are shown.
  const { hours } = visualizationData
  const first = calendarParts(hours[0])
  const last = calendarParts(hours[hours.length - 1])
  const monthSpan = (last.year - first.year) * 12 + (last.month - first.month) + 1
  const daySpan = Math.round((calendarMs(last.year, last.month, last.day) - calendarMs(first.year, first.month, first.day)) / DAY_MS) + 1
  const years: number[] = []
  for (let y = first.year; y <= last.year; y++) years.push(y)
  const monthsFit = years.length * MONTH_ROW_PX + MONTHS_CHROME_PX <= height
  const unit: CalendarUnit = monthSpan > 3 ? (monthsFit ? 'month' : 'year') : daySpan > 3 ? 'day' : 'hour'
  const months: Array<{ year: number, month: number }> = []
  for (let i = 0; i < monthSpan && unit === 'day'; i++) {
    const m = first.month + i
    months.push({ year: first.year + Math.floor(m / 12), month: m % 12 })
  }
  const days: CalendarParts[] = []
  for (let i = 0; i < daySpan && unit === 'hour'; i++) days.push(calendarParts(calendarMs(first.year, first.month, first.day + i)))

  // Keys of the cells in view, to scale the shades to the busiest one.
  const viewKeys: string[] = []
  if (unit === 'year') for (const y of years) viewKeys.push(String(y))
  if (unit === 'month') for (const y of years) for (let m = 0; m < 12; m++) viewKeys.push(calendarKey(calendarMs(y, m), 'month'))
  for (const { year, month } of months) {
    for (let d = 1; d <= daysInMonth(year, month); d++) viewKeys.push(calendarKey(calendarMs(year, month, d), 'day'))
  }
  for (const p of days) for (let h = 0; h < 24; h++) viewKeys.push(calendarKey(calendarMs(p.year, p.month, p.day, h), 'hour'))
  const viewMap = totals[unit]
  const viewMax = Math.max(1, ...viewKeys.map((k) => {
    const c = viewMap.get(k)
    return c === undefined ? 0 : highlighted ? c.s : c.n
  }))

  const picked = new Set(selectedValues)

  // `visible` is the cell's text; an hour number becomes its clock times.
  function cell (key: string, visible: string | number, className: string): ReactElement {
    const c = viewMap.get(key) ?? { n: 0, s: 0 }
    const isPicked = picked.has(key)
    const amount = highlighted ? c.s : c.n
    let colours = 'bg-white text-grey3 border border-grey4'
    if (c.n > 0) {
      if (isPicked) colours = 'bg-tertiary text-grey1 underline'
      else if (highlighted && c.s === 0) colours = 'bg-grey3 text-grey1'
      else {
        const [bg, fg] = SHADES[Math.max(0, Math.ceil((amount / viewMax) * SHADES.length) - 1)]
        colours = `${bg} ${fg}`
      }
    }
    const label = calendarLabel(key, locale)
    const count = highlighted
      ? text.countOf.replace('{s}', c.s.toLocaleString(locale)).replace('{n}', c.n.toLocaleString(locale))
      : text.count.replace('{n}', c.n.toLocaleString(locale))
    const interactive = onPick != null && c.n > 0
    return (
      <button
        key={key}
        type='button'
        disabled={!interactive}
        aria-pressed={onPick != null ? isPicked : undefined}
        aria-label={`${label}: ${count}`}
        title={`${label}: ${count}`}
        onClick={interactive ? () => onPick(key) : undefined}
        className={`flex items-center justify-center whitespace-nowrap rounded text-label font-label ${colours} ${className} ${
          interactive ? 'cursor-pointer hover:ring-2 hover:ring-grey1/40' : 'cursor-default'
        }`}
      >
        {typeof visible === 'number'
          ? (
            <>
              <span className='max-sm:hidden'>{hourRangeLabel(visible, locale)}</span>
              <span className='sm:hidden'>{hourLabel(visible, locale)}</span>
            </>
            )
          : visible}
      </button>
    )
  }

  return (
    // At least the figure's standard height: the view takes the room between caption and
    // legend, and the cells of the year, month and hour views stretch to fill it.
    <div className='flex flex-col gap-3 w-full h-full px-3 pb-4'>
      {/* Says which unit the cells are, since it follows the data. */}
      <p className='text-label text-grey1'>{text[unit]}</p>

      {unit === 'year' && (
        // One cell per year, as many to a row as fit, spread over the width (auto-fit: no empty
        // columns reserved at the end).
        <div className='flex-1 grid gap-1 auto-rows-fr grid-cols-[repeat(auto-fit,minmax(3.5rem,1fr))]'>
          {years.map((y) => cell(String(y), String(y), 'min-h-9'))}
        </div>
      )}

      {unit === 'month' && (
        // A row of twelve months per year; on a phone the year sits above its row and the months
        // are headed by their initial. (The two header spans carry no other display class:
        // feldspar's styles.css loads after ours and its plain utilities would win over a
        // responsive hidden.)
        <div className='flex-1 flex flex-col gap-1'>
          <div className='flex items-end gap-2' aria-hidden='true'>
            <span className='w-12 shrink-0 max-sm:hidden' />
            <div className='grid grid-cols-12 gap-[2px] flex-1'>
              {names.months.map((m) => (
                <span key={m} className='text-center text-label text-grey2'>
                  <span className='max-sm:hidden'>{m}</span>
                  <span className='sm:hidden'>{m.charAt(0).toUpperCase()}</span>
                </span>
              ))}
            </div>
          </div>
          {years.map((y) => (
            <div key={y} className='flex-1 flex items-stretch gap-2 max-sm:flex-col max-sm:gap-0'>
              <span className='w-12 shrink-0 max-sm:w-auto self-center max-sm:self-start text-label font-label text-grey1'>{y}</span>
              <div className='grid grid-cols-12 gap-[2px] flex-1'>
                {Array.from({ length: 12 }, (_, m) => cell(calendarKey(calendarMs(y, m), 'month'), '', 'min-h-7 min-w-[22px]'))}
              </div>
            </div>
          ))}
        </div>
      )}

      {unit === 'day' && (
        // A calendar per month, side by side where they fit, sharing the figure's width.
        <div className='flex flex-wrap gap-6'>
          {months.map(({ year, month }) => {
            const lead = calendarParts(calendarMs(year, month, 1)).weekday
            return (
              <div key={`${year}-${month}`} className='flex-1 min-w-[16rem]'>
                <p className='mb-1 text-center text-label font-label text-grey1'>{calendarLabel(calendarKey(calendarMs(year, month), 'month'), locale)}</p>
                <div className='grid grid-cols-7 gap-1 mb-1' aria-hidden='true'>
                  {names.weekdays.map((d) => <span key={d} className='text-center text-label text-grey2 truncate'>{d}</span>)}
                </div>
                <div className='grid grid-cols-7 gap-1'>
                  {Array.from({ length: lead }, (_, i) => <span key={`blank ${i}`} />)}
                  {Array.from({ length: daysInMonth(year, month) }, (_, i) =>
                    cell(calendarKey(calendarMs(year, month, i + 1), 'day'), String(i + 1), 'h-8'))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {unit === 'hour' && (
        // The 24 hours of each day as four rows of six, one per part of the day (night, morning,
        // afternoon, evening), labelled where there is room. A cell reads as the clock times it
        // covers ("14:00–15:00"); on a phone, where that does not fit, its start ("14:00"). (The
        // two spans carry no other display class: feldspar's styles.css loads after ours and its
        // plain utilities would win over a responsive hidden.)
        <div className='flex-1 flex flex-col gap-3'>
          {days.map((p) => (
            <div key={`${p.year}-${p.month}-${p.day}`} className='flex-1 flex flex-col'>
              <p className='mb-1 text-label font-label text-grey1'>{calendarLabel(calendarKey(calendarMs(p.year, p.month, p.day), 'day'), locale)}</p>
              <div className='flex-1 grid grid-cols-[auto_repeat(6,1fr)] auto-rows-fr gap-1 max-sm:grid-cols-6'>
                {[text.night, text.morning, text.afternoon, text.evening].map((part, row) => (
                  <Fragment key={part}>
                    <span className='self-center pr-2 text-label text-grey2 max-sm:hidden'>{part}</span>
                    {Array.from({ length: 6 }, (_, i) => {
                      const h = row * 6 + i
                      return cell(calendarKey(calendarMs(p.year, p.month, p.day, h), 'hour'), h, 'min-h-9')
                    })}
                  </Fragment>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Legend: the shades, and while a filter is active the picked and outside colours. */}
      <div className='flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-grey1' aria-hidden='true'>
        <span className='flex items-center gap-1'>
          {text.fewer}
          {SHADES.map(([bg]) => <span key={bg} className={`inline-block w-4 h-4 rounded-sm ${bg}`} />)}
          {text.more}
        </span>
        {filterActive && (
          <>
            {selectedValues.some((v) => viewMap.has(v)) && <span className='flex items-center gap-1'><span className='inline-block w-4 h-4 rounded-sm bg-tertiary' />{text.picked}</span>}
            {highlighted && <span className='flex items-center gap-1'><span className='inline-block w-4 h-4 rounded-sm bg-grey3' />{text.outside}</span>}
          </>
        )}
      </div>
    </div>
  )
}

const DAY_MS = 24 * 60 * 60 * 1000

const translations = {
  year: new TextBundle().add('en', 'Rows per year').add('nl', 'Rijen per jaar').add('de', 'Zeilen pro Jahr').add('it', 'Righe per anno').add('es', 'Filas por año'),
  month: new TextBundle().add('en', 'Rows per month').add('nl', 'Rijen per maand').add('de', 'Zeilen pro Monat').add('it', 'Righe per mese').add('es', 'Filas por mes'),
  day: new TextBundle().add('en', 'Rows per day').add('nl', 'Rijen per dag').add('de', 'Zeilen pro Tag').add('it', 'Righe per giorno').add('es', 'Filas por día'),
  hour: new TextBundle().add('en', 'Rows per hour').add('nl', 'Rijen per uur').add('de', 'Zeilen pro Stunde').add('it', 'Righe per ora').add('es', 'Filas por hora'),
  night: new TextBundle().add('en', 'Night').add('nl', 'Nacht').add('de', 'Nacht').add('it', 'Notte').add('es', 'Madrugada'),
  morning: new TextBundle().add('en', 'Morning').add('nl', 'Ochtend').add('de', 'Vormittag').add('it', 'Mattina').add('es', 'Mañana'),
  afternoon: new TextBundle().add('en', 'Afternoon').add('nl', 'Middag').add('de', 'Nachmittag').add('it', 'Pomeriggio').add('es', 'Tarde'),
  evening: new TextBundle().add('en', 'Evening').add('nl', 'Avond').add('de', 'Abend').add('it', 'Sera').add('es', 'Noche'),
  count: new TextBundle().add('en', '{n} rows').add('nl', '{n} rijen').add('de', '{n} Zeilen').add('it', '{n} righe').add('es', '{n} filas'),
  countOf: new TextBundle().add('en', '{s} of {n} rows in the selection').add('nl', '{s} van {n} rijen in de selectie').add('de', '{s} von {n} Zeilen in der Auswahl').add('it', '{s} di {n} righe nella selezione').add('es', '{s} de {n} filas en la selección'),
  fewer: new TextBundle().add('en', 'Fewer').add('nl', 'Minder').add('de', 'Weniger').add('it', 'Meno').add('es', 'Menos'),
  more: new TextBundle().add('en', 'More').add('nl', 'Meer').add('de', 'Mehr').add('it', 'Più').add('es', 'Más'),
  picked: new TextBundle().add('en', 'Picked').add('nl', 'Gekozen').add('de', 'Ausgewählt').add('it', 'Scelto').add('es', 'Elegido'),
  outside: new TextBundle().add('en', 'Not in the selection').add('nl', 'Niet in de selectie').add('de', 'Nicht in der Auswahl').add('it', 'Non nella selezione').add('es', 'Fuera de la selección')
}
