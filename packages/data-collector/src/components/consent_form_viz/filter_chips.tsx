import { ReactElement, useMemo, useRef } from 'react'
import TextBundle from '@eyra/feldspar'
import { resolveAll } from '../../locale/text'
import { FilterChip } from './filters'

interface FilterChipsProps {
  chips: readonly FilterChip[]
  onRemove: (chip: FilterChip) => void
  // Removes every pick of one figure.
  onRemoveFigure: (figure: number) => void
  onClear: () => void
  // Rows shown after every filter, and in the table; announced to screen readers.
  shownRows: number
  totalRows: number
  filterActive: boolean
  // Where focus goes once the last pick is removed.
  searchInputId: string
  locale: string
}

interface FigurePicks {
  figure: number
  figureTitle: string
  chips: FilterChip[]
}

/**
 * The picks made in a table's figures (ADR-0048): one pill per figure, holding that figure's
 * picks, each removable on its own. One pill per figure instead of per pick keeps the row short
 * on a phone, and shows which picks belong together.
 */
export const FilterChips = ({
  chips, onRemove, onRemoveFigure, onClear, shownRows, totalRows, filterActive, searchInputId, locale
}: FilterChipsProps): ReactElement => {
  const text = useMemo(() => resolveAll(translations, locale), [locale])
  // The remove buttons of the picks, in reading order, for moving focus after a removal.
  const buttons = useRef(new Map<string, HTMLButtonElement>())

  // Pills in the order their figure was first picked; picks in the order made.
  const figures = useMemo(() => {
    const byFigure = new Map<number, FigurePicks>()
    for (const chip of chips) {
      const group = byFigure.get(chip.figure) ?? { figure: chip.figure, figureTitle: chip.figureTitle, chips: [] }
      group.chips.push(chip)
      byFigure.set(chip.figure, group)
    }
    return Array.from(byFigure.values())
  }, [chips])
  const order = figures.flatMap((group) => group.chips)

  // Keep keyboard focus among the picks: on the one now at the removed one's place in reading
  // order, or the last, or the search field when none is left.
  function focusAfter (index: number, removed: number): void {
    const remaining = order.length - removed
    const next = remaining > 0 ? Math.min(index, remaining - 1) : -1
    const left = order.filter((_, i) => i < index || i >= index + removed)
    requestAnimationFrame(() => {
      const target = next >= 0 ? buttons.current.get(chipKey(left[next])) : undefined
      if (target != null) target.focus()
      else document.getElementById(searchInputId)?.focus()
    })
  }

  function remove (chip: FilterChip): void {
    focusAfter(order.indexOf(chip), 1)
    onRemove(chip)
  }

  function removeFigure (group: FigurePicks): void {
    focusAfter(order.indexOf(group.chips[0]), group.chips.length)
    onRemoveFigure(group.figure)
  }

  function clear (): void {
    onClear()
    requestAnimationFrame(() => document.getElementById(searchInputId)?.focus())
  }

  const status = filterActive
    ? text.shown.replace('{n}', shownRows.toLocaleString(locale)).replace('{total}', totalRows.toLocaleString(locale))
    : ''

  return (
    <div className='w-full'>
      {/* Announced after every change of a filter, typed or picked. */}
      <p className='sr-only' role='status' aria-live='polite'>{status}</p>
      {figures.length > 0 && (
        // Written desktop-first with max-md: variants: feldspar's styles.css loads after ours,
        // so its plain utilities would override an md: variant of the same property.
        <div className='flex items-start gap-2 max-md:flex-col'>
          {/* From tablet width up the pills share one line, each sized to its content; when the
              line is full they shrink in proportion (a long pill most), their content wrapping
              inside. On a phone whole pills wrap instead. */}
          <ul className='flex flex-nowrap gap-2 flex-1 min-w-0 max-md:flex-wrap max-md:self-stretch' aria-label={text.filters}>
            {figures.map((group) => (
              // Yellow (tertiary), like the picked words in a word cloud.
              // Laid out as running text, not as flex items: a long figure name wraps word by
              // word and the first pick follows its last word, instead of the name taking a
              // line of its own.
              <li
                key={group.figure}
                // Shaped like the search field above (rounded-lg, its 44px height for one line),
                // so the two read as one filter bar.
                // pr-10 keeps the picks clear of the close button in the top-right corner.
                className='relative flex-initial min-w-0 max-w-full min-h-[44px] py-2 pl-3 pr-10 rounded-lg bg-tertiary text-grey1 text-label font-label leading-7'
              >
                <span className='font-normal mr-1'>{text.from.replace('{figure}', group.figureTitle)}</span>
                {group.chips.map((chip) => (
                  <button
                    key={chipKey(chip)}
                    type='button'
                    ref={(el) => {
                      if (el != null) buttons.current.set(chipKey(chip), el)
                      else buttons.current.delete(chipKey(chip))
                    }}
                    onClick={() => remove(chip)}
                    aria-label={text.remove.replace('{filter}', `${chip.figureTitle}: ${chip.label}`)}
                    className='inline-flex items-center gap-1 align-middle min-h-[24px] max-w-full mr-1 pl-2 pr-1 rounded bg-white/60 cursor-pointer hover:bg-white'
                  >
                    <span className='truncate max-w-[12rem]'>{chip.label}</span>
                    <svg viewBox='0 0 24 24' className='w-4 h-4 shrink-0' fill='none' stroke='currentColor' strokeWidth='2.5' aria-hidden='true'>
                      <path strokeLinecap='round' d='M6 6l12 12M18 6L6 18' />
                    </svg>
                  </button>
                ))}
                {/* Closes the whole pill, however many picks it holds: a plain X in dark yellow
                    in the pill's top-right corner, unlike the picks' own grey X. #8A6418 has
                    3.7:1 contrast on the tertiary yellow (WCAG 1.4.11 asks 3:1). */}
                <button
                  type='button'
                  onClick={() => removeFigure(group)}
                  aria-label={text.removeFigure.replace('{figure}', group.figureTitle)}
                  title={text.removeFigure.replace('{figure}', group.figureTitle)}
                  className='absolute top-1.5 right-1.5 flex items-center justify-center w-8 h-8 rounded text-[#8A6418] cursor-pointer hover:bg-white/60'
                >
                  <svg viewBox='0 0 24 24' className='w-5 h-5' fill='none' stroke='currentColor' strokeWidth='2.5' aria-hidden='true'>
                    <path strokeLinecap='round' d='M6 6l12 12M18 6L6 18' />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
          {figures.length > 1 && (
            <button
              type='button'
              onClick={clear}
              className='shrink-0 whitespace-nowrap min-h-[44px] px-2 text-label font-label text-grey1 underline cursor-pointer hover:no-underline'
            >
              {text.clear}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function chipKey (chip: FilterChip): string {
  return `${chip.figure}\u0000${chip.value}`
}

const translations = {
  filters: new TextBundle()
    .add('en', 'Filters from the figures')
    .add('nl', 'Filters uit de figuren')
    .add('de', 'Filter aus den Abbildungen')
    .add('it', 'Filtri dalle figure')
    .add('es', 'Filtros de las figuras'),
  remove: new TextBundle()
    .add('en', 'Remove filter {filter}')
    .add('nl', 'Filter {filter} verwijderen')
    .add('de', 'Filter {filter} entfernen')
    .add('it', 'Rimuovi il filtro {filter}')
    .add('es', 'Quitar el filtro {filter}'),
  // Labels a pill: the figure its picks were made in.
  from: new TextBundle()
    .add('en', 'Filter from ‘{figure}’:')
    .add('nl', 'Filter uit ‘{figure}’:')
    .add('de', 'Filter aus ‘{figure}’:')
    .add('it', 'Filtro da ‘{figure}’:')
    .add('es', 'Filtro de ‘{figure}’:'),
  removeFigure: new TextBundle()
    .add('en', 'Remove all filters from {figure}')
    .add('nl', 'Alle filters uit {figure} verwijderen')
    .add('de', 'Alle Filter aus {figure} entfernen')
    .add('it', 'Rimuovi tutti i filtri da {figure}')
    .add('es', 'Quitar todos los filtros de {figure}'),
  clear: new TextBundle()
    .add('en', 'Remove all filters')
    .add('nl', 'Alle filters verwijderen')
    .add('de', 'Alle Filter entfernen')
    .add('it', 'Rimuovi tutti i filtri')
    .add('es', 'Quitar todos los filtros'),
  shown: new TextBundle()
    .add('en', '{n} of {total} rows shown')
    .add('nl', '{n} van {total} rijen getoond')
    .add('de', '{n} von {total} Zeilen angezeigt')
    .add('it', '{n} di {total} righe mostrate')
    .add('es', '{n} de {total} filas mostradas')
}
