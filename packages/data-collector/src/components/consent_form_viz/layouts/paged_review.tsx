import { ReactElement } from 'react'
import { TableWithContext } from '../types'
import { formatCount } from './shared_texts'
import { PagedTexts } from './paged_texts'

interface Props {
  tables: TableWithContext[]
  onGoTo: (index: number) => void
  texts: PagedTexts
  locale: string
}

/**
 * The last step of the page-by-page layout, reached only after every table was
 * viewed: per table what will be shared and what was deleted. Changes happen on
 * the table's own page, so this only links back to it.
 */
export const PagedReview = ({ tables, onGoTo, texts, locale }: Props): ReactElement => {
  return (
    <div className='flex flex-col gap-4'>
      <p className='text-bodymedium font-body max-w-3xl'>{texts.reviewIntro}</p>
      <ul className='grid gap-3'>
        {tables.map((table, index) => {
          return (
            <li
              key={table.id}
              className='flex flex-wrap items-center justify-between gap-3 p-3 md:p-4 border-[0.2rem] border-grey4 rounded-lg'
            >
              <div className='flex flex-col gap-1 min-w-0'>
                {/* A heading under the review step's own, one per table. */}
                <h3 className='text-title7 font-title7 text-grey1'>{table.title}</h3>
                <div className='text-label font-body text-grey1'>
                  {texts.rowsShared}: {formatCount(table.body.rows.length, locale)}
                  {' · '}
                  {texts.rowsDeleted}: {formatCount(table.deletedRowCount, locale)}
                </div>
              </div>
              <button
                type='button'
                onClick={() => onGoTo(index)}
                aria-label={`${texts.goToTable}: ${table.title}`}
                className='shrink-0 px-4 py-2 rounded-lg border-2 border-grey3 text-grey1 font-button text-buttonsmall cursor-pointer hover:border-primary'
              >
                {texts.goToTable}
              </button>
            </li>
          )
        })}
      </ul>
      <p className='text-bodymedium font-body'>{texts.shareReviewed.replace('{n}', formatCount(tables.length, locale))}</p>
    </div>
  )
}
