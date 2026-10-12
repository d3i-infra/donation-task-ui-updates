import { pickLayoutName } from './layout_names'

describe('pickLayoutName', () => {
  it('uses single_page when nothing is configured', () => {
    expect(pickLayoutName(undefined, false)).toBe('single_page')
    expect(pickLayoutName(undefined, true)).toBe('single_page')
  })

  it('uses the default layout on every screen when no small-screen layout is set', () => {
    expect(pickLayoutName({ default: 'compact' }, false)).toBe('compact')
    expect(pickLayoutName({ default: 'compact' }, true)).toBe('compact')
  })

  it('uses the small-screen layout only on a small screen', () => {
    const config = { default: 'single_page', smallScreen: 'compact' }
    expect(pickLayoutName(config, false)).toBe('single_page')
    expect(pickLayoutName(config, true)).toBe('compact')
  })

  it('falls back to single_page for an unknown name instead of failing', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
    expect(pickLayoutName({ default: 'carousel' }, false)).toBe('single_page')
    expect(errorSpy).toHaveBeenCalledTimes(1)
    errorSpy.mockRestore()
  })
})
