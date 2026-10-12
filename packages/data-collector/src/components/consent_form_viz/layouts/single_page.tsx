import { ReactElement } from 'react'
import { TableContainer } from '../table_container'
import { ConsentLayoutProps } from './types'

/** Every table on one page, in config order, with the donate buttons below. The default layout. */
export const SinglePageLayout = ({ tables, updateTable, locale, donateButtons }: ConsentLayoutProps): ReactElement => {
  return (
    <div className='flex flex-col gap-16 w-full'>
      <div className='grid gap-8 max-w-full'>
        {tables.map((table) => (
          <TableContainer key={table.id} id={table.id} table={table} updateTable={updateTable} locale={locale} />
        ))}
      </div>
      {donateButtons}
    </div>
  )
}
