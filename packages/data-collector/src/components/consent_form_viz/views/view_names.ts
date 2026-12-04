// Names of the views a table can be presented in (ADR-0050). Kept free of component imports
// so it can be unit-tested and read by the Python test that pins it to TABLE_VIEWS in
// packages/python/port/api/d3i_props.py.

export const TABLE_VIEW_NAMES = ['table', 'timeline', 'cards', 'chatgpt_explorer'] as const
export type TableViewName = typeof TABLE_VIEW_NAMES[number]

export const DEFAULT_TABLE_VIEW: TableViewName = 'table'

export function isTableViewName (name: unknown): name is TableViewName {
  return (TABLE_VIEW_NAMES as readonly unknown[]).includes(name)
}

/**
 * The view a table asked for (its config's `view`), or the table for none. An unknown name falls
 * back to the table with a logged error, so a bad config never blocks a participant.
 */
export function pickTableView (tableId: string, name: unknown): TableViewName {
  if (name == null) return DEFAULT_TABLE_VIEW
  if (isTableViewName(name)) return name
  console.error(`consent_form_viz: table "${tableId}" has an unknown view ${JSON.stringify(name)}, using ${DEFAULT_TABLE_VIEW}`)
  return DEFAULT_TABLE_VIEW
}
