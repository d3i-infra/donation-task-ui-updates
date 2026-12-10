import { chartValueFormatter, chartXLabeler } from './util'
import { ChartVisualizationData, DateFormat } from '../types'

// A chart's points as the worker makes them: the x value is the key, __sortBy the bucket's time.
function chart (dateFormat: DateFormat | undefined, points: Array<[string, number]>): ChartVisualizationData {
  return {
    type: 'bar',
    xKey: 'date',
    xLabel: 'Date',
    yKeys: {},
    unplotted: 0,
    dateFormat,
    data: points.map(([x, ms]) => ({ date: x, __sortBy: ms }))
  }
}

describe('chartXLabeler', () => {
  it('shows a month in the participant language, whatever the key', () => {
    const data = chart('month', [['2024-Mar', Date.UTC(2024, 2, 9)]])
    expect(chartXLabeler(data, 'nl')('2024-Mar')).toBe('mrt 2024')
    expect(chartXLabeler(data, 'en')('2024-Mar')).toBe('Mar 2024')
  })

  it('shows a day as a medium date', () => {
    const data = chart('day', [['2024-Mar-12', Date.UTC(2024, 2, 12, 5)]])
    expect(chartXLabeler(data, 'nl')('2024-Mar-12')).toBe('12 mrt 2024')
    expect(chartXLabeler(data, 'en')('2024-Mar-12')).toBe('Mar 12, 2024')
  })

  it('shows a quarter in the language own abbreviation', () => {
    const data = chart('quarter', [['2024-Q2', Date.UTC(2024, 4, 1)]])
    expect(chartXLabeler(data, 'nl')('2024-Q2')).toBe('K2 2024')
    expect(chartXLabeler(data, 'en')('2024-Q2')).toBe('Q2 2024')
  })

  it('shows weekdays, months and hours of a cycle', () => {
    expect(chartXLabeler(chart('weekday_cycle', [['Monday', Date.UTC(2023, 10, 6)]]), 'nl')('Monday')).toBe('maandag')
    expect(chartXLabeler(chart('month_cycle', [['January', Date.UTC(2000, 0, 1)]]), 'de')('January')).toBe('Januar')
    expect(chartXLabeler(chart('hour_cycle', [['9', Date.UTC(2000, 0, 1, 9)]]), 'en')('9')).toBe('09:00')
  })

  it('leaves values that are not dates, and unknown values, as they are', () => {
    expect(chartXLabeler(chart(undefined, [['red', 0]]), 'nl')('red')).toBe('red')
    expect(chartXLabeler(chart('month', [['2024-Mar', Date.UTC(2024, 2, 9)]]), 'nl')('other')).toBe('other')
  })
})

describe('chartValueFormatter', () => {
  it('groups thousands and uses the decimal comma of the language', () => {
    expect(chartValueFormatter('default', 'nl')(12000)).toBe('12.000')
    expect(chartValueFormatter('default', 'nl')(1234.567)).toBe('1.234,57')
    expect(chartValueFormatter('default', 'en')(1234.5)).toBe('1,234.5')
  })

  it('shows a share as the language writes a percentage', () => {
    expect(chartValueFormatter('percent', 'en')(45)).toBe('45%')
    expect(chartValueFormatter('percent', 'de')(45)).toBe('45 %')
  })
})
