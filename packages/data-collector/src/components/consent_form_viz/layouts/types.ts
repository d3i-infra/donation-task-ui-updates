import { ReactElement } from 'react'
import { TableWithContext } from '../types'

/**
 * What every consent-page layout receives (ADR-0047). A layout only decides
 * what to show and in which order; the tables, deletions and the donation stay
 * in ConsentFormViz, so every layout donates exactly the same data.
 */
export interface ConsentLayoutProps {
  /** All tables, in config order. A layout may reorder them for display only. */
  tables: TableWithContext[]
  updateTable: (tableId: string, table: TableWithContext) => void
  locale: string
  /** The donate question and buttons; place them once. */
  donateButtons: ReactElement
}
