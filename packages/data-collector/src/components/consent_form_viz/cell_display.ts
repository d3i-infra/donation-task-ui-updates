import { TableWithContext } from './types'
import { decodeHtmlEntities, displayTimestamp } from './visualization_plugin/visualizationDataFunctions/util'
import { interpretTimestamp } from './visualization_plugin/visualizationDataFunctions/interpretTimestamp'

/** Per column, the function that turns a raw cell into its displayed text. A function returns
 *  null when the raw cell is shown as it is. A declared date column shows its timestamp
 *  (ADR-0043); any other column shows its text with HTML entities decoded ("ain&#39;t" reads
 *  "ain't"), since some exports keep them. Both are readings for display and search only: the
 *  donated cell stays the export's own text (ADR-0042). */
export type CellDisplay = Array<((raw: string) => string | null) | undefined>

export function buildCellDisplay (
  table: Pick<TableWithContext, 'head' | 'dateColumns' | 'dateLocale'>,
  zone: string,
  locale: string
): CellDisplay {
  const ctx = { locale: table.dateLocale }
  return table.head.cells.map((column) => {
    const spec = table.dateColumns?.[column]
    if (spec === undefined) return decodedText
    return (raw: string) => displayTimestamp(interpretTimestamp(raw, spec, ctx), zone, locale)
  })
}

/** A cell's text with its HTML entities decoded, or null when it has none to decode. */
function decodedText (raw: string): string | null {
  if (!raw.includes('&')) return null
  const decoded = decodeHtmlEntities(raw)
  return decoded === raw ? null : decoded
}
