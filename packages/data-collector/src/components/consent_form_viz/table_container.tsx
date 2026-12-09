import { useCallback, useId, useMemo, useRef, useState, useEffect, ReactElement } from "react"
import { restoreRows } from "./deleted_rows"
import TextBundle from "@eyra/feldspar"
import { resolveAll } from "../../locale/text"
import { 
    TableWithContext,
} from "./types"
import { Figure } from "./visualizations/figure"
import { tableViews } from "./views"
import { PHONE_QUERY, useMediaQuery } from "./use_media_query"
import { SearchBar } from "./search_bar"
import { searchRows } from "./search_rows"
import { FilterChip, filterMask, keepRows, maskAt, rowPositions, toggleChip } from "./filters"
import { FilterChips } from "./filter_chips"
import { buildCellDisplay } from "./cell_display"
import { resolveDisplayTimezone } from "./visualizations/visualizationDataFunctions/util"
import { zTable, Table as ValidatedTable } from "./visualizations/types"
import { useHelp } from "./help_overlay"
import { OVERLAY_STACK, OVERLAY_CONTENT } from "./overlay_panel"
import { HeadingLevel, HelpTitle } from "./help_title"
import { defaultTableHelp } from "./help_texts"

interface TableContainerProps {
  id: string
  table: TableWithContext
  updateTable: (tableId: string, table: TableWithContext) => void
  locale: string
  // The level of the data's title: 2 under the page title; 3 in the paged layout, under its
  // step heading. Its figures' titles are one level lower.
  headingLevel?: HeadingLevel
}

export const TableContainer = ({ id, table, updateTable, locale, headingLevel = 2 }: TableContainerProps): ReactElement => {
  const tableVisualizations = table.visualizations != null ? table.visualizations : []
  // The typed search (ADR-0048): the text as typed, and its debounced match over originalBody.
  const [search, setSearch] = useState<string>("")
  const [searchMask, setSearchMask] = useState<Uint8Array>()
  // The picks made in this table's figures.
  const [chips, setChips] = useState<FilterChip[]>([])
  const searchInputId = useId()
  const titleId = useId()
  const text = useMemo(() => getTranslations(locale), [locale])

  // Search sees a date cell as the participant does, so it builds the same display as the table.
  const cellDisplay = useMemo(
    () => buildCellDisplay(
      { head: table.head, dateColumns: table.dateColumns, dateLocale: table.dateLocale },
      resolveDisplayTimezone(table.displayTimezone),
      locale
    ),
    [table.head, table.dateColumns, table.dateLocale, table.displayTimezone, locale]
  )

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchMask(searchRows(table.originalBody.rows, search, cellDisplay))
    }, 300)
    return () => clearTimeout(timer)
  }, [search, table.originalBody.rows, cellDisplay])

  // Where each row left after deletions sits in originalBody: what a filter mask is read at.
  const bodyPositions = useMemo(
    () => rowPositions(table.originalBody.rows, table.body.rows),
    [table.originalBody.rows, table.body.rows]
  )
  const mask = useMemo(
    () => filterMask(table.originalBody.rows.length, searchMask, chips),
    [table.originalBody.rows.length, searchMask, chips]
  )
  const filterActive = mask !== undefined

  // The rows that pass every filter: what the table shows, always (ADR-0048).
  const filteredRows = useMemo(
    () => (mask === undefined ? table.body.rows : keepRows(table.body.rows, bodyPositions, mask)),
    [table.body.rows, bodyPositions, mask]
  )
  const searchedTable = useMemo(
    () => (mask === undefined ? table : { ...table, body: { ...table.body, rows: filteredRows } }),
    [table, mask, filteredRows]
  )

  // Validate once per table update (a deletion or undo, not a filter change) and share across
  // figures — previously every Figure deep-cloned the full table via zod (issue #122). Rows
  // pass through by reference, so the filtered view below is the same rows. Skipped entirely
  // for tables without visualizations.
  const validatedTable: ValidatedTable | null = useMemo(() => {
    if (tableVisualizations.length === 0) return null
    const result = zTable.safeParse(table)
    if (!result.success) console.error(result.error)
    return result.success ? result.data : null
  }, [table, tableVisualizations.length])
  const validatedFilteredTable: ValidatedTable | null = useMemo(() => {
    if (validatedTable == null || mask === undefined) return validatedTable
    return { ...validatedTable, body: { rows: filteredRows } }
  }, [validatedTable, mask, filteredRows])
  // display: "highlight" — one byte per row of validatedTable, 1 for a row that passes.
  const selected = useMemo(
    () => (mask === undefined ? undefined : maskAt(mask, bodyPositions)),
    [mask, bodyPositions]
  )

  // A figure reports the rows behind a pick as positions in validatedTable's rows, which are
  // table.body's; `bodyPositions` turns them into positions in originalBody. The figure keeps
  // the callback of the render it computed from, so the two always describe the same rows.
  const addChip = useCallback(
    (figure: number, figureTitle: string, value: string, label: string, rowsInBody: Uint32Array, narrows: boolean) => {
      const positions = new Uint32Array(rowsInBody.length)
      for (let i = 0; i < rowsInBody.length; i++) positions[i] = bodyPositions[rowsInBody[i]]
      setChips((current) => toggleChip(current, { figure, figureTitle, value, label, positions, narrows }))
    },
    [bodyPositions]
  )
  const removeChip = useCallback((figure: number, value: string) => {
    setChips((current) => current.filter((c) => !(c.figure === figure && c.value === value)))
  }, [])

  // Keyboard focus after a deletion, a restore or an undo (WCAG 2.4.3): the button that was
  // used may be gone with its row. Every view marks its per-row delete and restore buttons with
  // data-row-action and its Undo with data-undo. Focus goes to the row action now at the same
  // place (the next row's bin, or a restored message's bin), else to Undo; after an undo it stays
  // on Undo, else goes to the first row action. A status line says what happened.
  const viewRef = useRef<HTMLDivElement>(null)
  const pendingFocus = useRef<{ index?: number } | null>(null)
  const [announcement, setAnnouncement] = useState({ text: "", count: 0 })
  const announce = useCallback((message: string) => {
    // The count makes a repeated message differ, so it is read out again.
    setAnnouncement((current) => ({ text: message, count: current.count + 1 }))
  }, [])
  useEffect(() => {
    const pending = pendingFocus.current
    if (pending === null) return
    pendingFocus.current = null
    const actions = rowActions(viewRef.current)
    const undo = viewRef.current?.querySelector<HTMLElement>("[data-undo]") ?? undefined
    const target = pending.index !== undefined
      ? actions[Math.min(pending.index, actions.length - 1)] ?? undo
      : undo ?? actions[0]
    target?.focus()
  }, [table])

  const handleDelete = useCallback(
    (rowIds?: string[]) => {
      if (rowIds == null) {
        if (searchedTable !== null) {
          // if no rowIds specified, delete all rows that meet search condition
          rowIds = searchedTable.body.rows.map((row) => row.id)
        } else {
          return
        }
      }
      if (rowIds.length > 0) {
        // Deleting every row shown (after all filters) also clears the filters, which
        // would otherwise show an empty table.
        if (rowIds.length === searchedTable?.body?.rows?.length) {
          setSearch("")
          setSearchMask(undefined)
          setChips([])
        }
        const deletedRows = [...table.deletedRows, rowIds]
        const newTable = deleteTableRows(table, deletedRows)
        pendingFocus.current = focusedRowAction(viewRef.current)
        announce(rowIds.length === 1 ? text.rowDeleted : text.rowsDeleted.replace("{n}", rowIds.length.toLocaleString(locale)))
        updateTable(id, newTable)
      }
    },
    [id, table, searchedTable, updateTable, announce, text, locale]
  )

  const handleUndo = useCallback(() => {
    const deletedRows = table.deletedRows.slice(0, -1)
    const newTable = deleteTableRows(table, deletedRows)
    pendingFocus.current = {}
    announce(text.restored)
    updateTable(id, newTable)
  }, [id, table, updateTable, announce, text])

  // Brings back single rows from any deletion, not only the last (deleted_rows.ts).
  const handleRestore = useCallback((rowIds: string[]) => {
    const newTable = deleteTableRows(table, restoreRows(table.deletedRows, rowIds))
    pendingFocus.current = focusedRowAction(viewRef.current)
    announce(text.restored)
    updateTable(id, newTable)
  }, [id, table, updateTable, announce, text])

  // The table's view: how its donated rows are presented (ADR-0050), on a phone its own when
  // the config gives one.
  const phone = useMediaQuery(PHONE_QUERY)
  const View = tableViews[phone && table.phoneView !== undefined ? table.phoneView : table.view]

  const unfilteredRows = table.body.rows.length

  const help = useHelp({
    title: table.title,
    text: table.help ?? defaultTableHelp(Boolean(table.deleteOption), locale),
    locale,
  })

  return (
    // On a phone the table's card runs to the screen edges (out of the page's 12px gutter,
    // index.css), without side borders or rounding, so the table and figures get the width.
    // Marked important from when feldspar's styles.css loaded after ours; it now loads first
    // (ADR-0059), so the marks are no longer needed.
    // A region named after the data's title, so screen-reader users can jump to it.
    <section key={table.id} aria-labelledby={titleId} className="w-full overflow-hidden border-[0.2rem] border-grey4 rounded-lg max-sm:-mx-3 max-sm:w-[calc(100%+1.5rem)]! max-sm:rounded-none! max-sm:border-x-0!">
      {/* The help covers the table part only (title, search, table); the figures
          below have their own help. */}
      <div className={OVERLAY_STACK}>
        <div className={`${OVERLAY_CONTENT} p-3 md:p-4 lg:p-6`} inert={help.open}>
          <div className="flex flex-wrap ">
            {/* Title4's classes, rendered here so the help button can sit inline after the last word. */}
            <div key="Title" className="w-full mb-2">
              <HelpTitle
                title={table.title}
                level={headingLevel}
                id={titleId}
                button={help.button}
                className="min-w-0 text-title6 font-title6 sm:text-title5 sm:font-title5 lg:text-title4 lg:font-title4 text-grey1"
              />
            </div>
            <div key="Description" className="flex flex-col w-full mb-3 text-base md:text-lg font-body max-w-2xl">
              <p>{table.description}</p>
            </div>
            {/* What could not be read and is left out of this table (ADR-0053), before review. */}
            {table.notice !== "" && (
              <div key="Notice" role="note" className="w-full max-w-2xl mb-3 p-3 md:p-4 border-l-4 border-warning bg-warninglight text-bodymedium font-body text-grey1">
                {table.notice.split("\n").map((line, index) => (
                  <p key={"notice" + String(index)}>{line}</p>
                ))}
              </div>
            )}
            {/* The filter bar, right above the table it filters: the search across the table's
                width, with the figures' filter pills under it. */}
            {unfilteredRows > 0 ? (
              <div key="Filters" className="flex flex-col items-stretch gap-2 w-full mb-3">
                <div className="w-full">
                  <SearchBar placeholder={text.searchPlaceholder} search={search} onSearch={setSearch} inputId={searchInputId} />
                </div>
                <div className="min-w-0">
                  <FilterChips
                    chips={chips}
                    onRemove={(chip) => removeChip(chip.figure, chip.value)}
                    onRemoveFigure={(figure) => setChips((current) => current.filter((c) => c.figure !== figure))}
                    onClear={() => setChips([])}
                    shownRows={filteredRows.length}
                    totalRows={unfilteredRows}
                    filterActive={filterActive}
                    searchInputId={searchInputId}
                    locale={locale}
                  />
                </div>
              </div>
            ) : null}
            <div key="Table" className="w-full">
              <p className="sr-only" role="status" aria-live="polite">
                {announcement.text}{announcement.count % 2 === 1 ? "\u00A0" : ""}
              </p>
              <div ref={viewRef}>
                <View
                  table={searchedTable}
                  fullTable={table}
                  search={search}
                  filterActive={filterActive}
                  unfilteredRows={unfilteredRows}
                  handleDelete={handleDelete}
                  handleUndo={handleUndo}
                  handleRestore={handleRestore}
                  locale={locale}
                  headingLevel={(headingLevel + 1) as HeadingLevel}
                />
              </div>
            </div>
          </div>
        </div>
        {help.panel}
      </div>
      <div
        key="Visualizations"
        // On a phone the figures sit flat in the table's card, at its full width.
        className={`px-3 md:px-4 lg:px-6 pb-3 md:pb-4 lg:pb-6 grid w-full gap-4 transition-all max-sm:px-0! max-sm:gap-0! ${
          tableVisualizations.length > 0 && unfilteredRows > 0 && validatedTable != null ? "" : "hidden"
        }`}
      >
        {validatedTable != null && validatedFilteredTable != null &&
          tableVisualizations.map((vs: any, i: number) => {
            return (
              <Figure
                key={table.id + "_" + String(i)}
                tableInput={validatedTable}
                filteredTable={validatedFilteredTable}
                selected={selected}
                visualizationInput={vs}
                locale={locale}
                selectedValues={chipValues(chips, i)}
                onAdd={(title, value, label, rowsInBody, narrows) => addChip(i, title, value, label, rowsInBody, narrows)}
                onRemove={(value) => removeChip(i, value)}
                headingLevel={(headingLevel + 1) as HeadingLevel}
              />
            )
          })}
      </div>
    </section>
  )
}

// The per-row delete and restore buttons a view marks with data-row-action, in page order.
function rowActions(root: HTMLElement | null): HTMLElement[] {
  return Array.from(root?.querySelectorAll<HTMLElement>("[data-row-action]") ?? [])
}

// Where the focused row action sits among them, to put focus back there after the update; {}
// when focus is elsewhere (as on "Delete all shown"), which sends it to Undo.
function focusedRowAction(root: HTMLElement | null): { index?: number } {
  const index = rowActions(root).findIndex((el) => el.contains(document.activeElement))
  return index >= 0 ? { index } : {}
}

// The values picked in one figure, in the order picked.
function chipValues(chips: readonly FilterChip[], figure: number): string[] {
  return chips.filter((chip) => chip.figure === figure).map((chip) => chip.value)
}

function deleteTableRows(table: TableWithContext, deletedRows: string[][]): TableWithContext {
  const deleteIds = new Set<string>()
  for (const deletedSet of deletedRows) {
    for (const id of deletedSet) {
      deleteIds.add(id)
    }
  }

  const rows = table.originalBody.rows.filter((row) => !deleteIds.has(row.id))
  const deletedRowCount = table.originalBody.rows.length - rows.length
  return {
    ...table,
    body: { ...table.body, rows },
    deletedRowCount,
    deletedRows,
  }
}

function getTranslations(locale: string): Record<string, string> {
  return resolveAll(translations, locale)
}

const translations = {
  searchPlaceholder: new TextBundle()
    .add("en", "Search")
    .add("nl", "Zoeken")
    .add("de", "Suchen")
    .add("it", "Cerca")
    .add("es", "Buscar"),
  rowDeleted: new TextBundle()
    .add("en", "Row deleted.")
    .add("nl", "Rij verwijderd.")
    .add("de", "Zeile gelöscht.")
    .add("it", "Riga eliminata.")
    .add("es", "Fila eliminada."),
  rowsDeleted: new TextBundle()
    .add("en", "{n} rows deleted.")
    .add("nl", "{n} rijen verwijderd.")
    .add("de", "{n} Zeilen gelöscht.")
    .add("it", "{n} righe eliminate.")
    .add("es", "{n} filas eliminadas."),
  restored: new TextBundle()
    .add("en", "Restored.")
    .add("nl", "Hersteld.")
    .add("de", "Wiederhergestellt.")
    .add("it", "Ripristinato.")
    .add("es", "Restaurado."),
}
