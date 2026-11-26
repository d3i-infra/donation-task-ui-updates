import { filterMask, FilterChip, keepRows, maskAt, rowPositions, toggleChip } from './filters'

function chip (figure: number, value: string, positions: number[], narrows = false): FilterChip {
  return { figure, figureTitle: `figure ${figure}`, value, label: value, positions: Uint32Array.from(positions), narrows }
}

function kept (mask: Uint8Array | undefined): number[] | undefined {
  return mask === undefined ? undefined : Array.from(mask.keys()).filter((i) => mask[i] === 1)
}

describe('rowPositions', () => {
  const original = [{ n: 0 }, { n: 1 }, { n: 2 }, { n: 3 }]
  it('finds each row of an ordered subset in the original', () => {
    expect(Array.from(rowPositions(original, [original[1], original[3]]))).toEqual([1, 3])
    expect(Array.from(rowPositions(original, original))).toEqual([0, 1, 2, 3])
    expect(Array.from(rowPositions(original, []))).toEqual([])
  })
  it('refuses rows that are not in the original, in order', () => {
    expect(() => rowPositions(original, [original[2], original[1]])).toThrow()
    expect(() => rowPositions(original, [{ n: 1 }])).toThrow()
  })
})

describe('filterMask', () => {
  it('is undefined without any filter', () => {
    expect(filterMask(4, undefined, [])).toBeUndefined()
  })
  it('combines chips of a figure that shows all data with OR', () => {
    expect(kept(filterMask(5, undefined, [chip(0, 'a', [0, 1]), chip(0, 'b', [3])]))).toEqual([0, 1, 3])
  })
  it('combines chips of a figure that shows only filtered rows with AND: a pick within a pick narrows', () => {
    // "2021", then "Mar 2021" inside it.
    const year = chip(0, '2021', [0, 1, 2, 3], true)
    const month = chip(0, 'Mar 2021', [1, 2], true)
    expect(kept(filterMask(5, undefined, [year, month]))).toEqual([1, 2])
    // Next to a widening figure, each keeps its own rule.
    expect(kept(filterMask(5, undefined, [year, month, chip(1, 'x', [2]), chip(1, 'y', [4])]))).toEqual([2])
  })
  it('combines figures and the search with AND', () => {
    const search = Uint8Array.from([1, 1, 0, 1, 1])
    const chips = [chip(0, 'a', [0, 1, 2]), chip(0, 'b', [4]), chip(1, 'x', [1, 2, 4])]
    expect(kept(filterMask(5, search, chips))).toEqual([1, 4])
  })
  it('leaves the search mask itself unchanged', () => {
    const search = Uint8Array.from([1, 1, 1])
    filterMask(3, search, [chip(0, 'a', [0])])
    expect(Array.from(search)).toEqual([1, 1, 1])
  })
})

describe('keepRows and maskAt', () => {
  it('read a mask over originalBody for a table with rows left out', () => {
    const mask = Uint8Array.from([1, 0, 1, 1])
    const positions = Uint32Array.from([0, 1, 3])
    expect(keepRows(['a', 'b', 'd'], positions, mask)).toEqual(['a', 'd'])
    expect(Array.from(maskAt(mask, positions))).toEqual([1, 0, 1])
  })
})

describe('toggleChip in a figure whose picks narrow', () => {
  it('replaces a pick the new one refines, in its place', () => {
    const year = chip(0, '2020', [0, 1, 2, 3, 4], true)
    const june = chip(0, '2020-06', [1, 2, 3], true)
    const day = chip(0, '2020-06-22', [2, 3], true)
    const other = chip(1, 'x', [2])
    let chips = toggleChip([year, other], june)
    expect(chips.map((c) => c.value)).toEqual(['2020-06', 'x'])
    chips = toggleChip(chips, day)
    expect(chips.map((c) => c.value)).toEqual(['2020-06-22', 'x'])
  })
  it('adds a pick that does not refine an earlier one', () => {
    const bike = chip(0, 'bike', [0, 1, 2], true)
    const red = chip(0, 'red', [2, 4], true)
    expect(toggleChip([bike], red).map((c) => c.value)).toEqual(['bike', 'red'])
  })
  it('never replaces in a figure whose picks widen', () => {
    const year = chip(0, '2020', [0, 1, 2])
    const june = chip(0, '2020-06', [1])
    expect(toggleChip([year], june).map((c) => c.value)).toEqual(['2020', '2020-06'])
  })
})

describe('toggleChip', () => {
  it('adds a new value and removes a repeated one', () => {
    const one = toggleChip([], chip(0, 'a', [0]))
    expect(one.map((c) => c.value)).toEqual(['a'])
    const two = toggleChip(one, chip(1, 'a', [1]))
    expect(two).toHaveLength(2)
    expect(toggleChip(two, chip(0, 'a', [0])).map((c) => c.figure)).toEqual([1])
  })
})
