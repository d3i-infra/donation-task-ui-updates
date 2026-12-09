import { ReactElement, RefObject, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Highlighter from 'react-highlight-words'
import DeleteSvg from '../assets/images/delete.svg'
import { PropsUITableRow } from '../types'
import { CellDisplay } from '../cell_display'
import { searchTerms } from '../search_rows'
import { decodeHtmlEntities } from '../visualizations/visualizationDataFunctions/util'
import { NewTabNote } from '../new_tab_note'

interface Props {
  rows: PropsUITableRow[]
  headerNames: string[]
  cellDisplay: CellDisplay
  // The columns a folded card shows: its title, and a second line (card_summary.ts).
  summary: number[]
  search: string
  deleteOption: boolean
  onDelete: (rowId: string) => void
  // Opens a value in full over the table, level with `opener`.
  onShowFullValue: (opener: HTMLElement, column: number, shown: string) => void
  text: Record<string, string>
  // Text in front of the title, such as the clock time in the timeline (timeline.tsx).
  lead?: (row: PropsUITableRow) => string | undefined
  // The open card, when the parent keeps it (the timeline's day groups share one accordion).
  open?: string | null
  onOpenChange?: (rowId: string | null) => void
  // A wide screen with a date as the second summary column (the cards view, cards.tsx): a
  // folded card is one line, its title cut at the line's end and the date in a column on the
  // right, under a heading row naming the two columns.
  wide?: boolean
  // How many lines an open card's other values show before "Read more": three on a phone, six
  // where there is room, like the table's open row.
  valueLines?: 3 | 6
}

/**
 * The rows of a table as an accordion of cards: on a phone, where a table shows two or three of
 * its columns and cuts off their values, and in the cards view (cards.tsx) for a table with
 * many columns. Folded, a card shows its summary columns (the title, and a date or the next
 * column), so a page of rows stays short. A click unfolds it to every field as label and value,
 * and folds the card open before it, like the table's rows. Long values, the title too, are cut
 * with "Read more", which opens them in full over the table. The bin in the corner removes the
 * row, folded or not.
 */
export function TableCards ({
  rows, headerNames, cellDisplay, summary, search, deleteOption, onDelete, onShowFullValue, text, lead,
  open: openProp, onOpenChange, wide = false, valueLines = 3
}: Props): ReactElement {
  const searchWords = useMemo(() => searchTerms(search), [search])
  const [openState, setOpenState] = useState<string | null>(null)
  const open = openProp !== undefined ? openProp : openState
  const setOpen = onOpenChange ?? setOpenState
  const baseId = useId()
  const [titleColumn, secondColumn] = summary
  const highlight = (shown: string): ReactElement => (
    <Highlighter searchWords={searchWords} autoEscape textToHighlight={shown} highlightClassName='bg-tertiary rounded-sm' />
  )

  return (
    <div className='font-table-row'>
      {wide && (
        // Names the two columns of the folded rows; each date also says its column to a screen reader.
        <div aria-hidden='true' className={`flex gap-3 pl-9 py-1 bg-grey4 border-b-2 border-grey3 text-label font-label text-grey1 ${deleteOption ? 'pr-11' : 'pr-3'}`}>
          <span className='flex-1 min-w-0 truncate'>{headerNames[titleColumn]}</span>
          {secondColumn !== undefined && <span className='shrink-0'>{headerNames[secondColumn]}</span>}
        </div>
      )}
      <ul>
        {rows.map((row, r) => {
          const displays = row.cells.map((cell, j) => cellDisplay[j]?.(cell))
          const shown = (j: number | undefined): string => (j === undefined ? '' : displays[j] ?? row.cells[j] ?? '')
          const isOpen = open === row.id
          const detailsId = `${baseId}-${r}`
          const rest = row.cells.map((_, j) => j).filter((j) => !summary.includes(j))
          const before = lead?.(row)
          return (
            <li key={row.id} className={`relative border-b-2 border-grey4 ${isOpen ? 'bg-[#EEF2FB]' : ''}`}>
              <CardHead
                isOpen={isOpen}
                detailsId={detailsId}
                onToggle={() => setOpen(isOpen ? null : row.id)}
                wide={wide}
                deleteOption={deleteOption}
                before={before}
                title={shown(titleColumn)}
                titleColumn={headerNames[titleColumn]}
                second={secondColumn === undefined ? undefined : { name: headerNames[secondColumn], value: shown(secondColumn) }}
                highlight={highlight}
                onShowFullTitle={(opener) => onShowFullValue(opener, titleColumn, shown(titleColumn))}
                text={text}
              />
              {deleteOption && (
                <button
                  type='button'
                  aria-label={`${text.deleteRow}: ${shown(titleColumn)}`}
                  title={text.deleteRow}
                  data-row-action
                  onClick={() => onDelete(row.id)}
                  className='absolute top-1 right-1 flex items-center justify-center w-9 h-9 rounded cursor-pointer hover:bg-deletelight'
                >
                  <img src={DeleteSvg} className='w-5 h-5' alt='' />
                </button>
              )}
              {/* Unfolded: the other fields as label and value. Labels take the width their words
                  need (at most 40% on a phone, 14rem on a wide screen), so they wrap only at spaces;
                  values get the rest. Each pair lines up on its first line of text: the label is in
                  a smaller font than the value. */}
              <div id={detailsId} hidden={!isOpen}>
                {isOpen && rest.length > 0 && (
                  <dl className={`grid items-baseline gap-y-1 pl-9 pr-3 pb-3 ${wide ? 'grid-cols-[fit-content(14rem)_minmax(0,1fr)] gap-x-4' : 'grid-cols-[fit-content(40%)_minmax(0,1fr)] gap-x-3'}`}>
                    {rest.map((j) => (
                      // One <div> per label-value pair, as a <dl> asks; `contents` keeps the grid.
                      <div key={j} className='contents'>
                        <dt className='text-label text-grey2'>{headerNames[j]}</dt>
                        <dd>
                          <CardValue
                            cell={row.cells[j] ?? ''}
                            shown={shown(j)}
                            column={headerNames[j]}
                            lines={valueLines}
                            searchWords={searchWords}
                            onShowFull={(opener) => onShowFullValue(opener, j, shown(j))}
                            text={text}
                          />
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

const VALUE_CLAMP = { 3: 'line-clamp-3', 6: 'line-clamp-6' } as const

/** The summary is the toggle: the title and the second line (or date column), with a chevron. */
function CardHead ({ isOpen, detailsId, onToggle, wide, deleteOption, before, title, titleColumn, second, highlight, onShowFullTitle, text }: {
  isOpen: boolean
  detailsId: string
  onToggle: () => void
  wide: boolean
  deleteOption: boolean
  before: string | undefined
  title: string
  titleColumn: string
  second: { name: string, value: string } | undefined
  highlight: (shown: string) => ReactElement
  onShowFullTitle: (opener: HTMLElement) => void
  text: Record<string, string>
}): ReactElement {
  const titleRef = useRef<HTMLSpanElement>(null)
  const clamped = useClamped(titleRef, `${title} ${String(isOpen)}`)
  // Folded: one line on a wide screen, else two (line-clamp sets its own display). Open: six
  // lines at most wherever it shows, keeping the value's own line breaks, then "Read more" under
  // the toggle (a button cannot hold another).
  const titleClass = isOpen
    ? 'whitespace-pre-line line-clamp-6'
    : wide ? 'block truncate' : 'line-clamp-2'
  return (
    <>
      <button
        type='button'
        aria-expanded={isOpen}
        aria-controls={detailsId}
        onClick={onToggle}
        className={`flex items-start gap-2 w-full min-h-[44px] py-2 pl-2 text-left cursor-pointer hover:bg-primarylight ${deleteOption ? 'pr-11' : 'pr-3'}`}
      >
        <span className={`mt-[2px] shrink-0 text-primary motion-safe:transition-transform ${isOpen ? 'rotate-90' : ''}`} aria-hidden='true'>
          <svg viewBox='0 0 24 24' className='w-5 h-5' fill='none' stroke='currentColor' strokeWidth='2.5'><path strokeLinecap='round' strokeLinejoin='round' d='M9 6l6 6-6 6' /></svg>
        </span>
        {before !== undefined && <span className='shrink-0 min-w-[3rem] text-grey1 font-bold tabular-nums'>{before}</span>}
        <span className={wide ? 'min-w-0 flex-1 flex items-baseline gap-3' : 'min-w-0 flex-1'}>
          <span ref={titleRef} data-cell-text className={`min-w-0 flex-1 font-bold [overflow-wrap:anywhere] ${titleClass}`}>{highlight(title)}</span>
          {second !== undefined && (
            <span className={wide ? 'shrink-0 text-grey1 tabular-nums whitespace-nowrap' : `text-grey1 break-words ${isOpen ? 'block' : 'line-clamp-1'}`}>
              <span className='sr-only'>{second.name}: </span>
              {highlight(second.value)}
            </span>
          )}
        </span>
      </button>
      {isOpen && clamped && (
        <div className='pl-9 pr-3 -mt-1 pb-2'>
          <ReadMore column={titleColumn} onShowFull={onShowFullTitle} text={text} />
        </div>
      )}
    </>
  )
}

function CardValue ({ cell, shown, column, lines, searchWords, onShowFull, text }: {
  cell: string
  shown: string
  column: string
  lines: 3 | 6
  searchWords: string[]
  onShowFull: (opener: HTMLElement) => void
  text: Record<string, string>
}): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  const clamped = useClamped(ref, shown)
  const highlighted = <Highlighter searchWords={searchWords} autoEscape textToHighlight={shown} highlightClassName='bg-tertiary rounded-sm' />
  return (
    <>
      <div ref={ref} data-cell-text className={`whitespace-pre-line [overflow-wrap:anywhere] ${VALUE_CLAMP[lines]}`}>
        {/^https?:\/\//.test(cell)
          // The link goes where the export meant: "&amp;" in an HTML export's URL is "&".
          ? <a href={decodeHtmlEntities(cell)} className='text-primary break-all' target='_blank' rel='noopener noreferrer'>{highlighted}<NewTabNote /></a>
          : highlighted}
      </div>
      {clamped && <ReadMore column={column} onShowFull={onShowFull} text={text} />}
    </>
  )
}

function ReadMore ({ column, onShowFull, text }: { column: string, onShowFull: (opener: HTMLElement) => void, text: Record<string, string> }): ReactElement {
  return (
    <button
      type='button'
      aria-label={`${text.readMore}: ${column}`}
      title={text.readMoreHint}
      onClick={(event) => onShowFull(event.currentTarget)}
      className='text-label font-label text-primary underline cursor-pointer hover:no-underline'
    >
      {text.readMore}
    </button>
  )
}

/** Whether the element's text is cut by its line clamp, followed as its width changes. */
function useClamped (ref: RefObject<HTMLElement | null>, content: string): boolean {
  const [clamped, setClamped] = useState(false)
  useLayoutEffect(() => {
    const element = ref.current
    if (element == null) return
    function update (): void {
      if (element == null) return
      setClamped(element.scrollHeight > element.clientHeight + 1)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, content])
  return clamped
}
