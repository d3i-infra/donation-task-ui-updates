import { decodeHtmlEntities, extractUrlDomain, getTableColumn, tokenize } from './util'
import { TextVisualizationData, TextVisualization, ScoredTerm, Table } from '../types'

interface VocabularyStats {
  value: number
  docFreq: number
}

export async function prepareTextData (table: Table, visualization: TextVisualization): Promise<TextVisualizationData> {
  const visualizationData: TextVisualizationData = {
    type: visualization.type,
    topTerms: []
  }

  if (table.body.rows.length === 0) return visualizationData

  const texts = getTableColumn(table, visualization.textColumn)
  const values = visualization.valueColumn != null ? getTableColumn(table, visualization.valueColumn) : null

  const vocabulary = getVocabulary(texts, values, visualization)
  visualizationData.topTerms = getTopTerms(vocabulary, texts.length, 200)

  return visualizationData
}

/**
 * The terms over every row, each also carrying `selectedValue`: its value over the rows
 * `selected` marks only (display: "highlight", ADR-0048). The terms themselves stay those of
 * the whole table, so the cloud keeps its layout while the participant filters.
 */
export async function prepareHighlightedTextData (
  table: Table,
  visualization: TextVisualization,
  selected: Uint8Array
): Promise<TextVisualizationData> {
  const visualizationData = await prepareTextData(table, visualization)
  if (visualizationData.topTerms.length === 0) return visualizationData

  const texts = getTableColumn(table, visualization.textColumn)
  const values = visualization.valueColumn != null ? getTableColumn(table, visualization.valueColumn) : null
  const vocabulary = getVocabulary(texts, values, visualization, selected)
  for (const term of visualizationData.topTerms) term.selectedValue = vocabulary[term.text]?.value ?? 0
  visualizationData.highlighted = true
  return visualizationData
}

/** The terms a cell counts towards, as the word cloud reads it: HTML entities decoded, then
 *  split into words and emoji when `tokenize` is set. A `url_domain` cloud splits on whitespace
 *  only, since its tokens are URLs. */
export function cellTerms (text: string, visualization: TextVisualization): string[] {
  if (visualization.extract === 'url_domain') {
    const urls = visualization.tokenize === true ? decodeHtmlEntities(text).split(/\s+/).filter((t) => t !== '') : [decodeHtmlEntities(text)]
    return urls.map(extractUrlDomain)
  }
  return visualization.tokenize === true ? tokenize(text) : [decodeHtmlEntities(text)]
}

function getVocabulary (
  texts: string[],
  values: string[] | null,
  visualization: TextVisualization,
  selected?: Uint8Array
): Record<string, VocabularyStats> {
  const vocabulary: Record<string, VocabularyStats> = {}

  for (let i = 0; i < texts.length; i++) {
    if (texts?.[i] == null) continue
    if (selected !== undefined && selected[i] !== 1) continue
    const tokens = cellTerms(texts[i], visualization)

    const seen = new Set<string>()
    for (const token of tokens) {
      if (vocabulary[token] === undefined) vocabulary[token] = { value: 0, docFreq: 0 }
      if (!seen.has(token)) {
        vocabulary[token].docFreq += 1
        seen.add(token)
      }

      // Number() never returns null/undefined (only NaN for unparsable input), so
      // `Number(values[i]) ?? 1` never actually falls back to the intended weight of
      // 1 -- combined with the isNaN guard below, a non-numeric cell silently
      // contributed 0 instead. Guard against NaN explicitly instead.
      let v = 1
      if (values != null) {
        const numericValue = Number(values[i])
        v = Number.isNaN(numericValue) ? 1 : numericValue
      }
      vocabulary[token].value += v
    }
  }
  return vocabulary
}

function getTopTerms (vocabulary: Record<string, VocabularyStats>, nDocs: number, topTerms: number): ScoredTerm[] {
  return Object.entries(vocabulary)
    .map(([text, stats]) => {
      const tf = stats.value
      const idf = Math.log(nDocs / stats.docFreq)
      return { text, value: stats.value, importance: tf * idf }
    })
    .sort((a, b) => b.importance - a.importance)
    .slice(0, topTerms)
}
