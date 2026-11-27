import { summaryColumns } from './card_summary'

const head = ['Title', 'URL', 'Channel', 'Timestamp']
const dates = { Timestamp: { encoding: ['iso-8601'] } }

describe('summaryColumns', () => {
  it('shows the first column and the first date column by default', () => {
    expect(summaryColumns(head, undefined, dates)).toEqual([0, 3])
  })
  it('takes the next column when the table declares no date', () => {
    expect(summaryColumns(head)).toEqual([0, 1])
  })
  it('never makes a date the title when there is another column', () => {
    expect(summaryColumns(['Timestamp', 'Query'], undefined, dates)).toEqual([1, 0])
  })
  it('follows the table config, ignoring unknown columns', () => {
    expect(summaryColumns(head, ['Channel', 'Title'], dates)).toEqual([2, 0])
    expect(summaryColumns(head, ['nope', 'URL'], dates)).toEqual([1])
    expect(summaryColumns(head, ['nope'], dates)).toEqual([0, 3])
  })
  it('handles one column and none', () => {
    expect(summaryColumns(['Only'])).toEqual([0])
    expect(summaryColumns([])).toEqual([])
  })
})
