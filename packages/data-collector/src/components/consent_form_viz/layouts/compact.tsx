import { ReactElement, useMemo, useState } from 'react'
import { BodyLarge } from '@eyra/feldspar'
import { TableContainer } from '../table_container'
import { ConsentLayoutProps } from './types'
import { SinglePageLayout } from './single_page'
import { TableSelector } from './table_selector'
import { formatCount, layoutTexts } from './shared_texts'

/**
 * One table at a time, picked from a menu sorted alphabetically so a specific
 * table is easy to find. Sorting is display-only: the donation keeps config
 * order (ADR-0031). A single table needs no menu, so it shows as single_page.
 */
export const CompactLayout = (props: ConsentLayoutProps): ReactElement => {
  const { tables, updateTable, locale, donateButtons } = props
  const [selectedId, setSelectedId] = useState<string>('')
  const texts = useMemo(() => layoutTexts(locale), [locale])

  const sortedTables = useMemo(
    () => [...tables].sort((a, b) => a.title.localeCompare(b.title, locale)),
    [tables, locale]
  )
  // Falls back to the first table while nothing is picked, or when the
  // picked table is gone.
  const selected = sortedTables.find((table) => table.id === selectedId) ?? sortedTables[0]

  if (sortedTables.length <= 1) return <SinglePageLayout {...props} />

  return (
    <div className='flex flex-col gap-16 w-full'>
      <div className='grid gap-4 max-w-full'>
        <TableSelector tables={sortedTables} selectedId={selected.id} onSelect={setSelectedId} locale={locale} />
        {/* Keyed on the table, so switching unmounts the previous table and its
            figures instead of keeping every table's figures alive. */}
        <TableContainer key={selected.id} id={selected.id} table={selected} updateTable={updateTable} locale={locale} />
      </div>
      <BodyLarge margin='' text={texts.shareAll.replace('{n}', formatCount(sortedTables.length, locale))} />
      {donateButtons}
    </div>
  )
}
