import { restoreRows } from './deleted_rows'

describe('restoreRows', () => {
  it('takes the rows out of whichever deletion they were in, and drops a deletion left empty', () => {
    expect(restoreRows([['a', 'b'], ['c'], ['d', 'e']], ['b', 'c'])).toEqual([['a'], ['d', 'e']])
  })

  it('leaves the deletions alone for rows that were not deleted', () => {
    const deleted = [['a']]
    expect(restoreRows(deleted, ['x'])).toEqual([['a']])
  })

  it('lets Undo take back the rest of a partly restored deletion', () => {
    const afterRestore = restoreRows([['a'], ['b', 'c']], ['b'])
    expect(afterRestore.slice(0, -1)).toEqual([['a']])
  })
})
