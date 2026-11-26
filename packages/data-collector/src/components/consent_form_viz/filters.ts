// Filtering a consent-page table through its figures (ADR-0048). Rows are named by their
// position in the table's `originalBody.rows`: stable for the life of the page (a deletion only
// leaves rows out of `body`), and four bytes each instead of a copied row or id string.

/** One pick in a figure, shown as a removable chip under the search bar. */
export interface FilterChip {
  // The figure's index in the table's visualizations.
  figure: number
  figureTitle: string
  // The picked value, as the figure names it: an x value, a word, a calendar key ("2021-03").
  value: string
  // The value as the chip shows it ("March 2021" for that calendar key).
  label: string
  // Positions in originalBody.rows of the rows behind the value.
  positions: Uint32Array
  // How this figure's chips combine: OR for a figure that shows all data (each pick widens the
  // selection), AND for one that shows only the filtered rows (each pick narrows what it shows).
  narrows: boolean
}

/**
 * The position in `original` of every row of `subset`. `subset` must be `original` with rows
 * left out and the rest in order, holding the same row objects, as deletions and filters
 * produce it; one walk over both arrays, no lookup table.
 */
export function rowPositions<T> (original: readonly T[], subset: readonly T[]): Uint32Array {
  const positions = new Uint32Array(subset.length)
  let p = 0
  for (let i = 0; i < subset.length; i++) {
    while (p < original.length && original[p] !== subset[i]) p++
    if (p === original.length) throw new Error('rowPositions: subset is not an ordered subset of original')
    positions[i] = p++
  }
  return positions
}

/**
 * One byte per row of originalBody, 1 for a row that passes every filter: the typed search
 * (a mask over originalBody, or undefined) AND, per figure, its chips: any of them for a
 * figure whose chips widen, all of them for one whose chips narrow. Undefined when no filter
 * is active.
 */
export function filterMask (nRows: number, search: Uint8Array | undefined, chips: readonly FilterChip[]): Uint8Array | undefined {
  if (search === undefined && chips.length === 0) return undefined

  const mask = search !== undefined ? search.slice() : new Uint8Array(nRows).fill(1)
  const figures = new Map<number, FilterChip[]>()
  for (const chip of chips) figures.set(chip.figure, [...(figures.get(chip.figure) ?? []), chip])

  const hit = new Uint8Array(nRows)
  for (const figureChips of figures.values()) {
    if (figureChips[0].narrows) {
      // AND: each chip on its own narrows the mask.
      for (const chip of figureChips) {
        hit.fill(0)
        for (const position of chip.positions) hit[position] = 1
        for (let i = 0; i < nRows; i++) mask[i] &= hit[i]
      }
    } else {
      // OR: the union of the figure's chips narrows the mask once.
      hit.fill(0)
      for (const chip of figureChips) {
        for (const position of chip.positions) hit[position] = 1
      }
      for (let i = 0; i < nRows; i++) mask[i] &= hit[i]
    }
  }
  return mask
}

/** The rows of `rows` (at `positions` in originalBody) that `mask` keeps. */
export function keepRows<T> (rows: readonly T[], positions: Uint32Array, mask: Uint8Array): T[] {
  return rows.filter((_, i) => mask[positions[i]] === 1)
}

/** `mask` read at `positions`: one byte per row of the table those positions describe. */
export function maskAt (mask: Uint8Array, positions: Uint32Array): Uint8Array {
  const out = new Uint8Array(positions.length)
  for (let i = 0; i < positions.length; i++) out[i] = mask[positions[i]]
  return out
}

/**
 * The chips with `chip` added, or removed when that figure already had that value.
 *
 * In a figure whose picks narrow (display "filtered"), a pick that refines an earlier one of
 * that figure replaces it, in its place: picking June 2020 after 2020, or the 22nd after June,
 * leaves one chip, not a chain. "Refines" means every row of the new pick is a row of the
 * earlier one, so the rows shown are the same as with both chips. A pick that does not refine
 * (a second word in a word cloud) is added and narrows as before.
 */
export function toggleChip (chips: readonly FilterChip[], chip: FilterChip): FilterChip[] {
  const exists = chips.some((c) => c.figure === chip.figure && c.value === chip.value)
  if (exists) return chips.filter((c) => !(c.figure === chip.figure && c.value === chip.value))
  if (!chip.narrows) return [...chips, chip]

  const refined = (c: FilterChip): boolean => c.figure === chip.figure && isSubset(chip.positions, c.positions)
  const at = chips.findIndex(refined)
  if (at < 0) return [...chips, chip]
  const kept = chips.filter((c) => !refined(c))
  // In the place of the first chip it replaces; the chips before it stay before it.
  const before = chips.slice(0, at).filter((c) => !refined(c)).length
  return [...kept.slice(0, before), chip, ...kept.slice(before)]
}

/** Whether every position in `inner` is also in `outer`; both ascending, as chips hold them. */
function isSubset (inner: Uint32Array, outer: Uint32Array): boolean {
  if (inner.length > outer.length) return false
  let j = 0
  for (let i = 0; i < inner.length; i++) {
    while (j < outer.length && outer[j] < inner[i]) j++
    if (j === outer.length || outer[j] !== inner[i]) return false
    j++
  }
  return true
}
