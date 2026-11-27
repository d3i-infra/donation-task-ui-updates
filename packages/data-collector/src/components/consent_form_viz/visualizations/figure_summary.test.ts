import { figureSummary } from './figure_summary'
import { ChartVisualizationData, TextVisualizationData, CalendarVisualizationData } from './types'
import { calendarMs } from './visualizationDataFunctions/util'

const bars: ChartVisualizationData = {
  type: 'bar',
  xKey: 'year',
  xLabel: 'Year',
  yKeys: { files: { id: 'files', label: 'Files', tickerFormat: 'default' } },
  data: [{ year: '2023', files: 3 }, { year: '2024', files: 6 }, { year: '2025', files: 2 }],
  unplotted: 0
}

describe('figureSummary', () => {
  it('gives a chart its kind, title, range and highest and lowest value', () => {
    expect(figureSummary(bars, 'Files per year', 'en'))
      .toBe('Bar chart, Files per year. 3 values, from 2023 to 2025. Highest 2024 (6), lowest 2025 (2).')
  })

  it('names each series when there are several, and keeps a percentage a percentage', () => {
    const two: ChartVisualizationData = {
      ...bars,
      type: 'line',
      yKeys: {
        a: { id: 'a', label: 'Watched', tickerFormat: 'percent' },
        b: { id: 'b', label: 'Searched', tickerFormat: 'default' }
      },
      data: [{ year: '2023', a: 10, b: 1 }, { year: '2024', a: 90, b: 5 }]
    }
    expect(figureSummary(two, 'Activity', 'en')).toContain('Watched: Highest 2024 (90%), lowest 2023 (10%).')
    expect(figureSummary(two, 'Activity', 'en')).toContain('Searched: Highest 2024 (5), lowest 2023 (1).')
  })

  it('lists the five top words of a word cloud', () => {
    const cloud: TextVisualizationData = {
      type: 'wordcloud',
      topTerms: ['music', 'news', 'cats', 'cooking', 'travel', 'games'].map((text, i) => ({ text, value: 10 - i, importance: 10 - i }))
    }
    expect(figureSummary(cloud, 'Words', 'en')).toBe('Word cloud, Words. The most used words: music, news, cats, cooking, travel.')
  })

  it('gives a calendar its span and busiest month', () => {
    const calendar: CalendarVisualizationData = {
      type: 'calendar',
      hours: Float64Array.from([calendarMs(2024, 2, 12, 9), calendarMs(2024, 2, 12, 14), calendarMs(2025, 0, 3, 9)]),
      counts: Uint32Array.from([1, 3, 1]),
      unplotted: 0
    }
    expect(figureSummary(calendar, 'When', 'en'))
      .toBe('Calendar, When. 5 rows from March 12, 2024 to January 3, 2025. Busiest month March 2024 (4).')
  })

  it('adds how many rows match while a filter is active, in the UI locale', () => {
    expect(figureSummary(bars, 'Bestanden', 'nl', { shown: 6, total: 11 }))
      .toBe('Staafdiagram, Bestanden. 3 waarden, van 2023 tot 2025. Hoogste 2024 (6), laagste 2025 (2). 6 van 11 rijen voldoen aan de filters.')
  })
})
