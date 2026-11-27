import { distributeColumnWidths, WidthBounds } from './column_widths'

const bounds: WidthBounds = { min: 30, comfort: 120, max: 480, padding: 24 }
const sum = (widths: number[]): number => widths.reduce((a, b) => a + b, 0)

describe('distributeColumnWidths', () => {
  it('gives every column at least its comfortable width and lets the table scroll when space runs out', () => {
    const widths = distributeColumnWidths([400, 10, 300], 200, bounds)
    expect(widths).toEqual([144, 54, 144])
    expect(sum(widths)).toBeGreaterThan(200)
  })

  it('never squeezes a short column to make room for a long one', () => {
    const widths = distributeColumnWidths([1000, 50], 400, bounds)
    expect(widths[1]).toBe(50 + 24)
  })

  it('moves every column the same fraction towards its desired width when space is limited', () => {
    // minimum: 144 + 144 = 288, desired: 324 + 224 = 548
    const widths = distributeColumnWidths([300, 200], 418, bounds)
    expect(sum(widths)).toBeCloseTo(418)
    expect(widths[0]).toBeCloseTo(144 + 0.5 * 180)
    expect(widths[1]).toBeCloseTo(144 + 0.5 * 80)
  })

  it('gives spare room to the columns that are still cut off', () => {
    // desired: 504 + 74 = 578; spare 422 goes to the 700 px column alone.
    const widths = distributeColumnWidths([700, 50], 1000, bounds)
    expect(widths[1]).toBe(74)
    expect(sum(widths)).toBeCloseTo(1000)
  })

  it('spreads spare room evenly when nothing is cut off', () => {
    const widths = distributeColumnWidths([100, 100], 1000, bounds)
    expect(widths[0]).toBeCloseTo(500)
    expect(widths[1]).toBeCloseTo(500)
  })
})
