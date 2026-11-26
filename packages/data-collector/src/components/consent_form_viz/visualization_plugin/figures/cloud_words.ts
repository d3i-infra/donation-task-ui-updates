import stopwords from "./common_stopwords"
import { TextVisualizationData } from "../types"

/** A word the cloud shows: its weight in the cloud, how often it occurs, and (display:
 *  "highlight") how often among the filtered rows. */
export interface CloudWord {
  text: string
  importance: number
  count: number
  selectedCount?: number
}

/** The words the cloud draws, in order of weight: also what its value list offers (ADR-0048). */
export function cloudWords (visualizationData: TextVisualizationData, nWords: number = 100): CloudWord[] {
  if (!visualizationData?.topTerms?.length) return []
  return visualizationData.topTerms
    .filter(w => !stopwords.includes(w.text.toLowerCase()))
    .slice(0, nWords)
    .map(w => ({ text: w.text, importance: w.importance, count: w.value, selectedCount: w.selectedValue }))
}
