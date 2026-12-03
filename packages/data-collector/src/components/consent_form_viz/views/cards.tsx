import { ReactElement } from 'react'
import { Table, Props } from './table'
import { PHONE_QUERY, useMediaQuery } from '../use_media_query'

/**
 * The cards view (ADR-0050, ADR-0052): the table's rows as the phone's accordion of cards at
 * every width, for a table with many columns, where a table squeezes them or scrolls sideways.
 * A folded card shows one column and its date; opening it shows every other field. Wider than a
 * phone, a card is one line with the date in a column on the right (table_cards.tsx `wide`), ten
 * to a page. Search, deletion, Undo and paging are the table's.
 */
export function Cards (props: Props): ReactElement {
  const phone = useMediaQuery(PHONE_QUERY)
  return <Table {...props} cards pageSize={props.pageSize ?? (phone ? 7 : 10)} />
}
