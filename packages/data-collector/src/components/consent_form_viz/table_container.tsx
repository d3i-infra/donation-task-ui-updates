import { useCallback, useMemo, useState, useEffect, ReactElement } from "react"
import TextBundle from "@eyra/feldspar"
import { resolveAll } from "../../locale/text"
import { 
    TableWithContext,
} from "./types"
import { Figure } from "./visualization_plugin/figure"
import { Table } from "./table"
import { SearchBar } from "./search_bar"
import { searchRows } from "./search_rows"
import { buildCellDisplay } from "./cell_display"
import { resolveDisplayTimezone } from "./visualization_plugin/visualizationDataFunctions/util"
import { zTable, Table as ValidatedTable } from "./visualization_plugin/types"
import { useHelp } from "./help_overlay"
import { OVERLAY_STACK, OVERLAY_CONTENT } from "./overlay_panel"
import { HelpTitle } from "./help_title"
import { defaultTableHelp } from "./help_texts"

interface TableContainerProps {
  id: string
  table: TableWithContext
  updateTable: (tableId: string, table: TableWithContext) => void
  locale: string
}

export const TableContainer = ({ id, table, updateTable, locale }: TableContainerProps): ReactElement => {
  const tableVisualizations = table.visualizations != null ? table.visualizations : []
  const [searchFilterIds, setSearchFilterIds] = useState<Set<string>>()
  const [search, setSearch] = useState<string>("")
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
      const ids = searchRows(table.originalBody.rows, search, cellDisplay)
      setSearchFilterIds(ids)
    }, 300)
    return () => clearTimeout(timer)
  }, [search, table.originalBody.rows, cellDisplay])

  const searchedTable = useMemo(() => {
    if (searchFilterIds === undefined) return table
    const filteredRows = table.body.rows.filter((row) => searchFilterIds.has(row.id))
    return { ...table, body: { ...table.body, rows: filteredRows } }
  }, [table, searchFilterIds])

  // Validate once per table update and share across figures — previously every
  // Figure deep-cloned the full table via zod (issue #122). Skipped entirely
  // for tables without visualizations.
  const validatedTable: ValidatedTable | null = useMemo(() => {
    if (tableVisualizations.length === 0) return null
    const result = zTable.safeParse(searchedTable)
    if (!result.success) console.error(result.error)
    return result.success ? result.data : null
  }, [searchedTable, tableVisualizations.length])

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
        if (rowIds.length === searchedTable?.body?.rows?.length) {
          setSearch("")
          setSearchFilterIds(undefined)
        }
        const deletedRows = [...table.deletedRows, rowIds]
        const newTable = deleteTableRows(table, deletedRows)
        updateTable(id, newTable)
      }
    },
    [id, table, searchedTable, updateTable]
  )

  const handleUndo = useCallback(() => {
    const deletedRows = table.deletedRows.slice(0, -1)
    const newTable = deleteTableRows(table, deletedRows)
    updateTable(id, newTable)
  }, [id, table, updateTable])

  const unfilteredRows = table.body.rows.length

  const help = useHelp({
    title: table.title,
    text: table.help ?? defaultTableHelp(Boolean(table.deleteOption), locale),
    locale,
  })

  return (
    <div key={table.id} className="w-full overflow-hidden border-[0.2rem] border-grey4 rounded-lg">
      {/* The help covers the table part only (title, search, table); the figures
          below have their own help. */}
      <div className={OVERLAY_STACK}>
        <div className={`${OVERLAY_CONTENT} p-3 md:p-4 lg:p-6`} inert={help.open}>
          <div className="flex flex-wrap ">
            {/* Below sm the search field gets its own full-width line, so a long
                title keeps the room it needs and its help button stays with it.
                Written desktop-first with max-sm: variants: feldspar's styles.css
                loads after ours, so its plain utilities (flex-col, w-full) would
                override an sm: variant of the same property. */}
            <div key="Title" className="flex justify-between items-start gap-4 max-sm:flex-col max-sm:items-stretch max-sm:gap-2 w-full mb-2">
              {/* Title4's classes, rendered here so the help button can sit inline after the last word. */}
              <HelpTitle
                title={table.title}
                button={help.button}
                className="min-w-0 text-title6 font-title6 sm:text-title5 sm:font-title5 lg:text-title4 lg:font-title4 text-grey1"
              />

              {unfilteredRows > 0 ? (
                <div className="w-72 shrink-0 max-sm:w-full">
                  <SearchBar placeholder={text.searchPlaceholder} search={search} onSearch={setSearch} />
                </div>
              ) : null}
            </div>
            <div key="Description" className="flex flex-col w-full mb-2 text-base md:text-lg font-body max-w-2xl">
              <p>{table.description}</p>
            </div>
            <div key="Table" className="w-full">
              <div className="">
                <Table
                  table={searchedTable}
                  fullTable={table}
                  search={search}
                  unfilteredRows={unfilteredRows}
                  handleDelete={handleDelete}
                  handleUndo={handleUndo}
                  locale={locale}
                />
              </div>
            </div>
          </div>
        </div>
        {help.panel}
      </div>
      <div
        key="Visualizations"
        className={`px-3 md:px-4 lg:px-6 pb-3 md:pb-4 lg:pb-6 grid w-full gap-4 transition-all ${
          tableVisualizations.length > 0 && unfilteredRows > 0 && validatedTable != null ? "" : "hidden"
        }`}
      >
        {validatedTable != null &&
          tableVisualizations.map((vs: any, i: number) => {
            return (
              <Figure
                key={table.id + "_" + String(i)}
                tableInput={validatedTable}
                visualizationInput={vs}
                locale={locale}
                handleDelete={handleDelete}
                handleUndo={handleUndo}
              />
            )
          })}
      </div>
    </div>
  )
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
}
