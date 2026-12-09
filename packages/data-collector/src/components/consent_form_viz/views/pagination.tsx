import { ReactElement, useMemo } from 'react'
import TextBundle from '@eyra/feldspar'
import { resolveAll } from '../../../locale/text'

export interface Props {
  page: number
  setPage: (page: number) => void
  nPages: number
  locale: string
}

export const Pagination = ({ page, setPage, nPages, locale }: Props): ReactElement => {
  const text = useMemo(() => resolveAll(translations, locale), [locale])

  // Each button is at least 24 by 24 px (WCAG 2.5.8), the icon centred in it.
  function activeButton (active: boolean): string {
    const box = 'min-w-6 min-h-6 flex items-center justify-center'
    if (active) return `${box} text-primary cursor-pointer`
    return `${box} text-grey3 hover:cursor-default`
  }

  const count = (n: number): string => n.toLocaleString(locale, { useGrouping: true })

  return (
    <div className={`flex items-center gap-1 lg:gap-3 p-3 ${nPages <= 1 ? 'invisible' : ''}`}>
      <button
        type='button'
        aria-label={text.back10}
        disabled={page === 0}
        className={activeButton(page > 0)}
        onClick={() => setPage(Math.max(page - 10, 0))}
      >
        {doubleBackward}
      </button>
      <button
        type='button'
        aria-label={text.previous}
        disabled={page === 0}
        className={activeButton(page > 0)}
        onClick={() => setPage(Math.max(page - 1, 0))}
      >
        {backward}
      </button>
      {/* The current page out of how many, e.g. "1 / 13". */}
      <div className='text-center min-w-[3.5rem] font-title7 text-title7 whitespace-nowrap' aria-live='polite'>
        <span className='sr-only'>{text.page} </span>
        {count(page + 1)} / {count(nPages)}
      </div>
      <button
        type='button'
        aria-label={text.next}
        disabled={page >= nPages - 1}
        className={activeButton(page < nPages - 1)}
        onClick={() => setPage(Math.min(page + 1, nPages - 1))}
      >
        {forward}
      </button>
      <button
        type='button'
        aria-label={text.forward10}
        disabled={page >= nPages - 1}
        className={activeButton(page < nPages - 1)}
        onClick={() => setPage(Math.min(page + 10, nPages - 1))}
      >
        {doubleForward}
      </button>
    </div>
  )
}

const backward = (
  <svg
    className=' h-4'
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    fill='none'
    viewBox='0 0 6 10'
  >
    <path
      stroke='currentColor'
      strokeLinecap='round'
      strokeLinejoin='round'
      strokeWidth='2'
      d='M5 1 1 5l4 4'
    />
  </svg>
)
const doubleBackward = (
  <svg
    className='h-4'
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    fill='none'
    viewBox='0 0 12 10'
  >
    <path
      stroke='currentColor'
      strokeLinecap='round'
      strokeLinejoin='round'
      strokeWidth='2'
      d='M5 1 1 5l4 4m6-8L7 5l4 4'
    />
  </svg>
)
const forward = (
  <svg
    className='h-4 '
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    fill='none'
    viewBox='0 0 6 10'
  >
    <path
      stroke='currentColor'
      strokeLinecap='round'
      strokeLinejoin='round'
      strokeWidth='2'
      d='m1 9 4-4-4-4'
    />
  </svg>
)
const doubleForward = (
  <svg
    className='h-4 '
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    fill='none'
    viewBox='0 0 12 10'
  >
    <path
      stroke='currentColor'
      strokeLinecap='round'
      strokeLinejoin='round'
      strokeWidth='2'
      d='m7 9 4-4-4-4M1 9l4-4-4-4'
    />
  </svg>
)

// de/it/es are provisional machine translations, like the rest of those locales.
const translations = {
  page: new TextBundle().add('en', 'Page').add('nl', 'Pagina').add('de', 'Seite').add('it', 'Pagina').add('es', 'Página'),
  previous: new TextBundle()
    .add('en', 'Previous page')
    .add('nl', 'Vorige pagina')
    .add('de', 'Vorherige Seite')
    .add('it', 'Pagina precedente')
    .add('es', 'Página anterior'),
  next: new TextBundle()
    .add('en', 'Next page')
    .add('nl', 'Volgende pagina')
    .add('de', 'Nächste Seite')
    .add('it', 'Pagina successiva')
    .add('es', 'Página siguiente'),
  back10: new TextBundle()
    .add('en', '10 pages back')
    .add('nl', '10 pagina\'s terug')
    .add('de', '10 Seiten zurück')
    .add('it', '10 pagine indietro')
    .add('es', '10 páginas atrás'),
  forward10: new TextBundle()
    .add('en', '10 pages forward')
    .add('nl', '10 pagina\'s verder')
    .add('de', '10 Seiten vor')
    .add('it', '10 pagine avanti')
    .add('es', '10 páginas adelante')
}
