import { ReactElement, useMemo } from 'react'
import TextBundle from '@eyra/feldspar'
import { resolveAll } from '../../../locale/text'
import { TableWithContext } from '../types'
import { formatCount, layoutTexts, titleWithRows } from './shared_texts'

interface Props {
  /** The tables in the order the menu lists them. */
  tables: TableWithContext[]
  selectedId: string
  onSelect: (tableId: string) => void
  locale: string
}

/**
 * Menu for paging through the tables one at a time (compact layout). Only the
 * selected table is on screen, so this bar is the one place that says how much
 * data there is: the count is in the heading, in each option and in the
 * position, which is announced when the table changes.
 */
export const TableSelector = ({ tables, selectedId, onSelect, locale }: Props): ReactElement => {
  const texts = useMemo(
    () => ({ ...layoutTexts(locale), ...(resolveAll(ownTexts, locale) as Record<keyof typeof ownTexts, string>) }),
    [locale]
  )

  const index = Math.max(0, tables.findIndex((table) => table.id === selectedId))
  const count = formatCount(tables.length, locale)

  function step (direction: number): void {
    const next = tables[index + direction]
    if (next !== undefined) onSelect(next.id)
  }

  return (
    <div className='flex flex-col gap-4 p-3 md:p-4 lg:p-6 bg-grey6 border-[0.2rem] border-grey4 rounded-lg'>
      <div className='flex gap-3'>
        <div className='text-primary shrink-0'>{stackIcon}</div>
        <div className='flex flex-col gap-1'>
          <div className='text-title6 font-label'>{texts.tablesHeading.replace('{n}', count)}</div>
          <p className='text-base md:text-lg font-body max-w-2xl'>{texts.explanation}</p>
        </div>
      </div>

      <div className='flex flex-wrap items-center gap-3'>
        <label className='flex flex-col gap-1 grow max-w-xl'>
          <span className='text-title7 font-label'>{texts.label}</span>
          <div className='relative'>
            <select
              className={`w-full appearance-none cursor-pointer text-grey1 font-body bg-white
              pl-3 pr-10 h-44px border-2 border-solid border-grey3 rounded-lg focus:border-primary`}
              value={tables[index]?.id}
              onChange={(e) => onSelect(e.target.value)}
            >
              {tables.map((table) => (
                <option key={table.id} value={table.id}>
                  {titleWithRows(table.title, table.body.rows.length, texts, locale)}
                </option>
              ))}
            </select>
            <div className='absolute right-3 top-0 h-full flex items-center pointer-events-none text-primary'>
              {chevronDownIcon}
            </div>
          </div>
        </label>

        <div className='flex items-center gap-2 self-end h-44px'>
          <StepButton icon={chevronLeftIcon} label={texts.previousTable} disabled={index === 0} onClick={() => step(-1)} />
          {/* Announced when the table changes, also when it changes from the step buttons. */}
          <div className='whitespace-nowrap text-title7 font-label px-1' aria-live='polite'>
            <span className='sr-only'>{tables[index]?.title}, </span>
            {texts.position.replace('{i}', formatCount(index + 1, locale)).replace('{n}', count)}
          </div>
          <StepButton icon={chevronRightIcon} label={texts.nextTable} disabled={index === tables.length - 1} onClick={() => step(1)} />
        </div>
      </div>
    </div>
  )
}

function StepButton ({ icon, label, disabled, onClick }: {
  icon: ReactElement
  label: string
  disabled: boolean
  onClick: () => void
}): ReactElement {
  return (
    <button
      type='button'
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex items-center justify-center w-10 h-10 rounded-lg border-2 border-solid border-grey3 text-primary
      ${disabled ? 'opacity-40 cursor-default' : 'cursor-pointer hover:border-primary'}`}
    >
      {icon}
    </button>
  )
}

const stackIcon = (
  <svg className='h-8 w-8' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden='true'>
    <path strokeLinecap='round' strokeLinejoin='round' d='M12 3 3 7.5l9 4.5 9-4.5L12 3Z' />
    <path strokeLinecap='round' strokeLinejoin='round' d='m3 12 9 4.5 9-4.5' />
    <path strokeLinecap='round' strokeLinejoin='round' d='m3 16.5 9 4.5 9-4.5' />
  </svg>
)

const chevronDownIcon = (
  <svg className='h-5 w-5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden='true'>
    <path strokeLinecap='round' strokeLinejoin='round' d='m6 9 6 6 6-6' />
  </svg>
)

const chevronLeftIcon = (
  <svg className='h-5 w-5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden='true'>
    <path strokeLinecap='round' strokeLinejoin='round' d='m15 6-6 6 6 6' />
  </svg>
)

const chevronRightIcon = (
  <svg className='h-5 w-5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden='true'>
    <path strokeLinecap='round' strokeLinejoin='round' d='m9 6 6 6-6 6' />
  </svg>
)

// de/it/es are provisional machine translations, like the rest of those locales.
const ownTexts = {
  explanation: new TextBundle()
    .add('en', 'Only one table is shown at a time. Use the menu below to explore the other tables. We recommend viewing all tables before deciding which data you want to share.')
    .add('nl', 'Er wordt steeds één tabel getoond. Gebruik het menu hieronder om de andere tabellen te bekijken. Bekijk alle tabellen goed voordat u beslist welke gegevens u wilt delen.')
    .add('de', 'Es wird jeweils nur eine Tabelle angezeigt. Verwenden Sie das Menü unten, um die anderen Tabellen anzusehen. Wir empfehlen Ihnen, alle Tabellen anzusehen, bevor Sie entscheiden, welche Daten Sie teilen möchten.')
    .add('it', 'Viene mostrata una sola tabella alla volta. Usi il menu qui sotto per esplorare le altre tabelle. Le consigliamo di guardare tutte le tabelle prima di decidere quali dati condividere.')
    .add('es', 'Solo se muestra una tabla a la vez. Use el menú de abajo para explorar las otras tablas. Le recomendamos ver todas las tablas antes de decidir qué datos desea compartir.'),
  label: new TextBundle()
    .add('en', 'Select a table')
    .add('nl', 'Kies een tabel')
    .add('de', 'Tabelle auswählen')
    .add('it', 'Selezioni una tabella')
    .add('es', 'Seleccione una tabla')
}
