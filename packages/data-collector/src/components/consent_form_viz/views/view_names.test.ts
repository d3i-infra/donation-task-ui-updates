import { DEFAULT_TABLE_VIEW, pickTableView } from './view_names'

describe('pickTableView', () => {
  it('uses the table when no view is set', () => {
    expect(pickTableView('t', undefined)).toBe(DEFAULT_TABLE_VIEW)
    expect(pickTableView('t', null)).toBe('table')
  })
  it('falls back to the table for an unknown view, with a logged error', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {})
    expect(pickTableView('t', 'hologram')).toBe('table')
    expect(error).toHaveBeenCalledWith(expect.stringContaining('"hologram"'))
    error.mockRestore()
  })
})
