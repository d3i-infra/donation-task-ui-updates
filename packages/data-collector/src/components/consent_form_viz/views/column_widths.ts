// Column widths for the consent tables: each column gets room for its content,
// measured in the table's own font, instead of every value being cut off at
// one fixed width. Display only: nothing here touches what is donated
// (ADR-0031, ADR-0042).

/** Rows per column that are measured; enough to be representative, cheap on huge tables. */
export const WIDTH_SAMPLE_ROWS = 200

/** Bounds in characters, turned into pixels with the font's average character width. */
const MIN_CHARS = 3 // floor, so a column of one-character values stays clickable
const COMFORT_CHARS = 12 // a column is never squeezed below this; the table scrolls instead
const MAX_CHARS = 48 // past this a column stops asking for more of the spare room

export interface WidthBounds {
  min: number
  comfort: number
  max: number
  /** Horizontal padding of a cell, added to every column. */
  padding: number
}

export function boundsFor (averageCharPx: number, paddingPx: number): WidthBounds {
  return {
    min: MIN_CHARS * averageCharPx,
    comfort: COMFORT_CHARS * averageCharPx,
    max: MAX_CHARS * averageCharPx,
    padding: paddingPx
  }
}

function clamp (value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high)
}

/**
 * Divides `available` pixels over the columns, given the natural (unwrapped)
 * width of the widest sampled value in each. Every column gets its
 * comfortable width before any column gets more, so a wide column never
 * starves a narrow one. The result can add up to more than `available`: the
 * table then scrolls sideways rather than squeezing further.
 */
export function distributeColumnWidths (natural: number[], available: number, bounds: WidthBounds): number[] {
  const width = (px: number, cap: number): number => clamp(px, bounds.min, cap) + bounds.padding
  const minimum = natural.map((px) => width(px, bounds.comfort))
  const desired = natural.map((px) => width(px, bounds.max))
  const total = (widths: number[]): number => widths.reduce((sum, w) => sum + w, 0)

  if (available <= total(minimum)) return minimum

  if (available < total(desired)) {
    // Between the two: move every column the same fraction of the way from its
    // minimum towards its desired width.
    const progress = (available - total(minimum)) / (total(desired) - total(minimum))
    return minimum.map((min, i) => min + progress * (desired[i] - min))
  }

  // Room to spare. Give it to the columns still cut off at their desired
  // width, or spread it evenly when nothing is cut off.
  const unmet = natural.map((px) => Math.max(px - bounds.max, 0))
  const totalUnmet = total(unmet)
  const spare = available - total(desired)
  return desired.map(
    (want, i) => want + spare * (totalUnmet > 0 ? unmet[i] / totalUnmet : 1 / desired.length)
  )
}

let canvas: HTMLCanvasElement | null = null

/**
 * Natural width in pixels of the widest text per column, in `font` (a CSS font
 * shorthand). One canvas context for all measuring (ADR-0035).
 */
export function measureColumns (columns: string[][], font: string): { natural: number[], averageCharPx: number } {
  canvas ??= document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (context == null) return { natural: columns.map(() => 0), averageCharPx: 8 }
  context.font = font
  const natural = columns.map((texts) => {
    let widest = 0
    for (const text of texts) {
      const width = context.measureText(text).width
      if (width > widest) widest = width
    }
    return Math.ceil(widest)
  })
  const sample = 'abcdefghijklmnopqrstuvwxyz0123456789'
  return { natural, averageCharPx: context.measureText(sample).width / sample.length }
}
