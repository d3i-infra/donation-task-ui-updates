import { ComponentType } from 'react'
import { TableViewName } from './view_names'
import { Table, Props as TableViewProps } from './table'
import { Timeline } from './timeline'
import { Cards } from './cards'

export type { TableViewProps }

// The views a table's donated rows can be presented in (ADR-0050). Every view gets the same
// props from the table container: the rows after the filters, the whole table for its counts,
// the search, deletion and undo; it presents them, it never owns them. To add one: a component
// taking TableViewProps, its name in TABLE_VIEW_NAMES (view_names.ts) and in TABLE_VIEWS
// (packages/python/port/api/d3i_props.py), and an entry here; the Record type makes a missing
// entry a compile error.
export const tableViews: Record<TableViewName, ComponentType<TableViewProps>> = {
  table: Table,
  timeline: Timeline,
  cards: Cards
}
