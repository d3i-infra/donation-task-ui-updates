import { ReactElement, useEffect, useMemo } from 'react'
import TextBundle from '@eyra/feldspar'
import { resolveAll } from '../../../../locale/text'
import { buildCellDisplay } from '../../cell_display'
import { interpretTimestamp } from '../../visualizations/visualizationDataFunctions/interpretTimestamp'
import { resolveDisplayTimezone } from '../../visualizations/visualizationDataFunctions/util'
import { Table, Props } from '../table'
import { TableItems } from '../table_items'
import ChatConversation from './chat_conversation'
import { CHATGPT_COLUMNS, chatgptColumns, conversationData, TimeReading } from './conversation_data'
import { searchTerms } from '../../search_rows'

/**
 * The ChatGPT conversation explorer (ADR-0054): ChatGPT's conversations table as a list of
 * conversations beside the open one's messages, as ChatGPT shows them. It is a view (ADR-0050):
 * it shows every donated row, restructured into conversations, and the table container's search
 * and the figures' chips pick which conversations it lists, each shown whole with its matching
 * messages marked. Deleting a message leaves a placeholder that restores it; deleting a
 * conversation removes its rows, which Undo below brings back. A table without the columns of
 * chatgpt.py's conversations table is shown as the table.
 */
export function ChatgptExplorer (props: Props): ReactElement {
  const columns = useMemo(() => chatgptColumns(props.fullTable.head.cells), [props.fullTable.head.cells])
  useEffect(() => {
    if (columns === undefined) {
      console.error(`consent_form_viz: table "${props.fullTable.id}" lacks the ChatGPT explorer's columns (${Object.values(CHATGPT_COLUMNS).join(', ')}); showing the table`)
    }
  }, [columns, props.fullTable.id])
  if (columns === undefined) return <Table {...props} />
  return <Explorer {...props} timeColumn={columns.time} conversationIdColumn={columns.conversationId} />
}

function Explorer ({
  table, fullTable, locale, search, filterActive = search !== '', handleDelete, handleUndo, handleRestore,
  timeColumn, conversationIdColumn, headingLevel = 3
}: Props & { timeColumn: number, conversationIdColumn: number }): ReactElement {
  const text = useMemo(() => resolveAll(translations, locale), [locale])
  const zone = resolveDisplayTimezone(fullTable.displayTimezone)

  const readTime = useMemo(() => {
    const display = buildCellDisplay({ head: fullTable.head, dateColumns: fullTable.dateColumns, dateLocale: fullTable.dateLocale }, zone, locale)[timeColumn]
    const spec = fullTable.dateColumns?.[fullTable.head.cells[timeColumn]]
    const ctx = { locale: fullTable.dateLocale }
    return (raw: string): TimeReading => ({
      shown: display?.(raw) ?? raw,
      interpretation: spec !== undefined ? interpretTimestamp(raw, spec, ctx) : { status: 'unsupported' },
    })
  }, [fullTable.head, fullTable.dateColumns, fullTable.dateLocale, zone, locale, timeColumn])

  const presentIds = useMemo(() => new Set(fullTable.body.rows.map((row) => row.id)), [fullTable.body.rows])
  const matchedIds = useMemo(
    () => (filterActive ? new Set(table.body.rows.map((row) => row.id)) : undefined),
    [filterActive, table.body.rows]
  )
  const conversations = useMemo(
    () => conversationData({ head: fullTable.head.cells, allRows: fullTable.originalBody.rows, presentIds, matchedIds, searchWords: searchTerms(search), readTime }),
    [fullTable.head.cells, fullTable.originalBody.rows, presentIds, matchedIds, search, readTime]
  )
  // The conversations with a message left, for "n of N conversations".
  const totalConversations = useMemo(
    () => new Set(fullTable.body.rows.map((row) => row.cells[conversationIdColumn])).size,
    [fullTable.body.rows, conversationIdColumn]
  )

  return (
    <div className='flex flex-col gap-1'>
      {/* One scroll container per panel inside a box of fixed height: the page around it may be
          an iframe that its host resizes to fit, so the explorer never sizes by the viewport. On
          a phone it runs to the screen edges, out of the table card's padding, like the figures. */}
      <div className='h-[600px] max-sm:h-[520px] border-2 border-grey4 rounded-lg overflow-hidden bg-grey6 max-sm:-mx-3 max-sm:rounded-none max-sm:border-x-0'>
        <ChatConversation
          conversations={conversations}
          totalConversations={totalConversations}
          filterActive={filterActive}
          locale={locale}
          search={search}
          handleDelete={(rowIds) => handleDelete?.(rowIds)}
          handleRestore={(rowIds) => handleRestore?.(rowIds)}
          headingLevel={headingLevel}
        />
      </div>
      <div className='px-1 flex flex-wrap items-center gap-x-4 gap-y-1 py-1'>
        <TableItems table={fullTable} searchedTable={table} handleUndo={() => handleUndo?.()} locale={locale} />
        {fullTable.deleteOption && filterActive && table.body.rows.length > 0 && (
          <button
            type='button'
            onClick={() => handleDelete?.()}
            className='flex items-center gap-1 text-delete text-label md:text-title7 font-label cursor-pointer hover:underline'
          >
            {text.deleteMatching.replace('{n}', table.body.rows.length.toLocaleString(locale))}
          </button>
        )}
      </div>
    </div>
  )
}

const translations = {
  deleteMatching: new TextBundle()
    .add('en', 'Delete the {n} matching messages')
    .add('nl', 'Verwijder de {n} gevonden berichten')
    .add('de', 'Die {n} gefundenen Nachrichten löschen')
    .add('it', 'Elimina i {n} messaggi trovati')
    .add('es', 'Eliminar los {n} mensajes encontrados'),
}
