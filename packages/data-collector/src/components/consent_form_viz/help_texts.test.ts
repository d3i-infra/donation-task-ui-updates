import { defaultFigureHelp, defaultTableHelp } from './help_texts'

const LOCALES = ['en', 'nl', 'de', 'it', 'es']
const FIGURE_TYPES = ['line', 'bar', 'area', 'wordcloud'] as const

describe('default help texts', () => {
  it.each(LOCALES)('has table and figure help in %s', (locale) => {
    expect(defaultTableHelp(true, locale)).not.toContain('?text?')
    for (const type of FIGURE_TYPES) {
      expect(defaultFigureHelp(type, locale)).not.toContain('?text?')
    }
  })

  it('explains deleting rows only when the table offers delete', () => {
    expect(defaultTableHelp(true, 'en')).toContain('Delete')
    expect(defaultTableHelp(false, 'en')).not.toContain('Delete')
  })
})
