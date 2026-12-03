import { ReactElement, ReactNode, useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import {
  shadeIndex
} from '../visualizations/figures/calendar_shades'
import {
  calendarKey, calendarLabel, calendarMs, calendarNames, calendarParts, daysInMonth
} from '../visualizations/visualizationDataFunctions/util'
import { DAY_MS, dayKeyOf, monthKey, monthOfKey, TimelineIndex, TimelinePlace } from './timeline_index'

/** A year, month or day's colours by its number of rows, as it is and picked. */
interface Look { normal: string, pressed: string }

/**
 * Years, months and days are shaded by their number of rows in a narrow range of pale blues (pale
 * yellows while a search is on, the search's colour), with dark text. The picked one keeps its
 * shade, which tells its number of rows, and is drawn a little larger with a ring around it, a white gap and then a thick deep, saturated blue or amber,
 * the one strong colour in the blocks, and the heaviest font where the others are medium weight.
 */
const SHADES: Array<[string, string]> = [
  ['bg-[#EEF2FD]', 'text-[#17308F]'],
  ['bg-[#D9E2FB]', 'text-[#17308F]'],
  ['bg-[#C2D1F8]', 'text-[#17308F]'],
  ['bg-[#A9BEF3]', 'text-[#17308F]']
]
const SEARCH_SHADES: Array<[string, string]> = [
  ['bg-[#FFFAEB]', 'text-[#5C3F00]'],
  ['bg-[#FFF3D1]', 'text-[#5C3F00]'],
  ['bg-[#FFEBB5]', 'text-[#5C3F00]'],
  ['bg-[#FFE29A]', 'text-[#5C3F00]']
]
const PICKED = 'relative z-10 scale-105 font-black shadow-[0_0_0_2px_#fff,0_0_0_5px_#0B33D9]'
const PICKED_SEARCH = 'relative z-10 scale-105 font-black shadow-[0_0_0_2px_#fff,0_0_0_5px_#D17A00]'

/** A year, month or day without rows. */
const EMPTY = 'font-medium border border-grey4 text-grey3 cursor-default'
const HOVER = 'font-medium cursor-pointer hover:shadow-[inset_0_0_0_1px_currentColor]'

interface Props {
  /** The rows left after deletions: which years there are. */
  all: TimelineIndex
  /** The rows the filters leave: what each year, month and day holds. */
  shown: TimelineIndex
  place: TimelinePlace
  phone: boolean
  /** A search is on: the shades are yellow, the search's colour, instead of blue. */
  searching: boolean
  locale: string
  text: Record<string, string>
  rowsLabel: (n: number) => string
  onYear: (year: number) => void
  onUndated: () => void
  onMonth: (month: number) => void
  onDay: (day: number) => void
}

/**
 * The timeline's three blocks: Year, Month and Day (the month as a calendar). On a wider screen
 * Year and Month sit on the left and Day on the right; on a phone they stack, and the years and
 * the months are each one row to swipe sideways. Each holds buttons with the number of rows in
 * brackets, shaded blue by that number like the calendar figure (yellow while a search is on, so
 * the shades show where the matches are); those without rows are greyed out. The picked one is
 * bordered in a deep blue or amber (`PICKED`).
 */
export function TimelineNav ({ all, shown, place, phone, searching, locale, text, rowsLabel, onYear, onUndated, onMonth, onDay }: Props): ReactElement {
  const names = calendarNames(locale)
  const shades = searching ? SEARCH_SHADES : SHADES
  const look = (n: number, max: number): Look => {
    const i = shadeIndex(n, max)
    const normal = `${shades[i][0]} ${shades[i][1]}`
    return { normal, pressed: `${normal} ${searching ? PICKED_SEARCH : PICKED}` }
  }
  const years = [...all.years.keys()].sort((a, b) => a - b)
  const yearMax = Math.max(1, ...shown.years.values())
  const yearButtons = years.map((year) => {
    const n = shown.years.get(year) ?? 0
    return (
      <PickButton
        key={year}
        label={String(year)}
        count={n}
        look={look(n, yearMax)}
        pressed={!place.undated && place.year === year}
        phone={phone}
        locale={locale}
        accessibleName={`${year} (${rowsLabel(n)})`}
        onClick={() => onYear(year)}
      />
    )
  })
  if (all.undated > 0) {
    yearButtons.push(
      <PickButton
        key='undated'
        label={text.noDate}
        count={shown.undated}
        look={look(shown.undated, yearMax)}
        pressed={place.undated}
        phone={phone}
        locale={locale}
        accessibleName={`${text.noDate} (${rowsLabel(shown.undated)})`}
        onClick={onUndated}
      />
    )
  }

  const yearBlock = <Block title={text.year} phone={phone} layout='wrap' picked={place.undated ? 'undated' : place.year}>{yearButtons}</Block>
  if (place.undated) {
    return <div className='px-3 pt-3 pb-1'>{yearBlock}</div>
  }

  let monthMax = 1
  for (let m = 0; m < 12; m++) monthMax = Math.max(monthMax, shown.months.get(monthKey(place.year, m)) ?? 0)
  const monthButtons = names.months.map((name, m) => {
    const key = monthKey(place.year, m)
    const n = shown.months.get(key) ?? 0
    return (
      <PickButton
        key={key}
        label={name}
        count={n}
        look={look(n, monthMax)}
        pressed={place.month === key}
        phone={phone}
        locale={locale}
        accessibleName={`${calendarLabel(calendarKey(calendarMs(place.year, m), 'month'), locale)} (${rowsLabel(n)})`}
        onClick={() => onMonth(key)}
      />
    )
  })

  return (
    <div className={phone ? 'flex flex-col gap-3 px-3 pt-3' : 'grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]'}>
      <div className={phone ? 'contents' : 'flex flex-col gap-4 p-4 border-r-[0.2rem] border-grey4'}>
        {yearBlock}
        <Block title={text.month} phone={phone} layout='months' picked={place.month}>{monthButtons}</Block>
      </div>
      <div className={phone ? 'pb-3' : 'flex flex-col p-4'}>
        <DayGrid place={place} shown={shown} look={look} phone={phone} locale={locale} title={text.day} weekdays={names.weekdays} rowsLabel={rowsLabel} onDay={onDay} />
      </div>
    </div>
  )
}

/** A block's heading and its buttons; on a phone one row that swipes, with a fade at an edge that
 *  has more, and the picked button kept in sight. */
function Block ({ title, phone, layout, picked, children }: {
  title: string
  phone: boolean
  layout: 'wrap' | 'months'
  picked: unknown
  children: ReactNode
}): ReactElement {
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [fade, setFade] = useState({ left: false, right: false })

  const updateFade = useCallback(() => {
    const row = ref.current
    if (row == null) return
    const left = row.scrollLeft > 2
    const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 2
    setFade((current) => (current.left === left && current.right === right ? current : { left, right }))
  }, [])

  useLayoutEffect(() => {
    const row = ref.current
    if (row == null || !phone) return
    const button = row.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (button != null) {
      const r = row.getBoundingClientRect()
      const b = button.getBoundingClientRect()
      if (b.left < r.left || b.right > r.right) row.scrollLeft += b.left - r.left - (r.width - b.width) / 2
    }
    updateFade()
    const observer = new ResizeObserver(updateFade)
    observer.observe(row)
    return () => observer.disconnect()
  }, [phone, picked, updateFade])

  const rowClass = phone
    ? 'flex flex-nowrap gap-2 py-2 -my-2 px-2 -mx-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
    : layout === 'months' ? 'grid grid-cols-4 gap-2' : 'flex flex-wrap gap-2'

  return (
    <div className='min-w-0'>
      <p id={id} className={phone ? 'mb-1 text-label font-label text-grey2 uppercase tracking-wide' : 'mb-2 text-title7 font-title7 text-grey1'}>{title}</p>
      <div className='relative'>
        <div ref={ref} role='group' aria-labelledby={id} className={rowClass} onScroll={phone ? updateFade : undefined}>
          {children}
        </div>
        {phone && (
          <>
            <span aria-hidden='true' className={`pointer-events-none absolute inset-y-0 left-0 w-6 bg-linear-to-r from-grey6 to-transparent ${fade.left ? '' : 'invisible'}`} />
            <span aria-hidden='true' className={`pointer-events-none absolute inset-y-0 right-0 w-6 bg-linear-to-l from-grey6 to-transparent ${fade.right ? '' : 'invisible'}`} />
          </>
        )}
      </div>
    </div>
  )
}

/** A year, a month or "No date", with its number of rows in brackets. */
function PickButton ({ label, count, look, pressed, phone, locale, accessibleName, onClick }: {
  label: string
  count: number
  look: Look
  pressed: boolean
  phone: boolean
  locale: string
  accessibleName: string
  onClick: () => void
}): ReactElement {
  const empty = count === 0
  const colours = pressed ? look.pressed : empty ? EMPTY : `${look.normal} ${HOVER}`
  const size = phone ? 'min-w-[3.6rem] min-h-[44px] px-2 text-base' : 'min-h-[3.2rem] min-w-[4.6rem] px-3 text-lg'
  return (
    <button
      type='button'
      aria-pressed={pressed}
      aria-label={accessibleName}
      disabled={empty && !pressed}
      onClick={onClick}
      className={`shrink-0 flex flex-col items-center justify-center rounded leading-tight ${size} ${colours}`}
    >
      <span>{label}</span>
      <span className='text-label font-body'>{empty ? '–' : `(${count.toLocaleString(locale)})`}</span>
    </button>
  )
}

/** The picked month as a calendar, Monday first, each day shaded by its number of rows. */
function DayGrid ({ place, shown, look, phone, locale, title, weekdays, rowsLabel, onDay }: {
  place: Extract<TimelinePlace, { undated: false }>
  shown: TimelineIndex
  look: (n: number, max: number) => Look
  phone: boolean
  locale: string
  title: string
  weekdays: string[]
  rowsLabel: (n: number) => string
  onDay: (day: number) => void
}): ReactElement {
  const id = useId()
  const { year, month } = monthOfKey(place.month)
  const first = dayKeyOf(calendarMs(year, month, 1))
  const count = daysInMonth(year, month)
  const lead = calendarParts(first * DAY_MS).weekday
  let max = 1
  for (let d = 0; d < count; d++) max = Math.max(max, shown.days.get(first + d) ?? 0)

  const cells: ReactElement[] = []
  for (let i = 0; i < lead; i++) cells.push(<span key={`lead ${i}`} />)
  for (let d = 0; d < count; d++) {
    const day = first + d
    const n = shown.days.get(day) ?? 0
    const pressed = place.day === day
    const colours = pressed ? look(n, max).pressed : n === 0 ? EMPTY : `${look(n, max).normal} ${HOVER}`
    cells.push(
      <button
        key={day}
        type='button'
        aria-pressed={pressed}
        aria-label={`${calendarLabel(calendarKey(day * DAY_MS, 'day'), locale)} (${rowsLabel(n)})`}
        disabled={n === 0}
        onClick={() => onDay(day)}
        className={`flex flex-col items-center justify-center rounded leading-tight min-h-[2.4rem] ${colours}`}
      >
        <span>{d + 1}</span>
        {!phone && n > 0 && <span className='text-label font-body'>({n.toLocaleString(locale)})</span>}
      </button>
    )
  }

  return (
    <div className='flex flex-col h-full min-w-0'>
      <p id={id} className={phone ? 'mb-1 text-label font-label text-grey2 uppercase tracking-wide' : 'mb-2 text-title7 font-title7 text-grey1'}>{title}</p>
      <span id={`${id}-month`} className='sr-only'>{calendarLabel(calendarKey(first * DAY_MS, 'month'), locale)}</span>
      <div className='grid grid-cols-7 gap-2 mb-1' aria-hidden='true'>
        {weekdays.map((name) => <span key={name} className='text-center text-label text-grey2 truncate'>{name}</span>)}
      </div>
      <div role='group' aria-labelledby={`${id} ${id}-month`} className={`grid grid-cols-7 gap-2 ${phone ? '' : 'flex-1 auto-rows-fr'}`}>
        {cells}
      </div>
    </div>
  )
}
