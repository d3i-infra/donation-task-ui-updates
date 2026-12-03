// Shades of the app's primary blue by how many rows a cell holds, lightest first, with the
// text colour each needs. Picked cells are yellow (tertiary) and cells outside the selection
// grey, like the words of a word cloud. The timeline view (views/timeline_nav.tsx) has paler
// shades of its own and shares `shadeIndex`.
export const SHADES: Array<[string, string]> = [
  ['bg-[#E3EAFD]', 'text-grey1'],
  ['bg-[#B3C6F8]', 'text-grey1'],
  ['bg-[#4272EF]', 'text-white'],
  ['bg-[#1E3FCC]', 'text-white']
]

/** Which of the four shades `n` rows get where the most is `max`: at least the lightest for one. */
export function shadeIndex (n: number, max: number): number {
  return Math.max(1, Math.ceil((n / Math.max(1, max)) * SHADES.length)) - 1
}
