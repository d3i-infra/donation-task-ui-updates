import { TileColor } from '../types'

// The tiles' colours: a pale background, and an accent for the icon and the open explanation's
// border. Every accent has at least 4.5:1 against white (the icon's circle); the tile's text
// (#333 and grey1) at least 10:1 on every background.
export const PALETTE: Record<TileColor, { background: string, accent: string }> = {
  blue: { background: '#E3EAFD', accent: '#3561D6' },
  orange: { background: '#FFEFDC', accent: '#A65A00' },
  green: { background: '#E6F7DA', accent: '#3A7D1E' },
  purple: { background: '#EEE7FB', accent: '#7046C2' },
  teal: { background: '#DCF3F1', accent: '#0E7A72' },
  pink: { background: '#FCE6EF', accent: '#BE3471' },
  yellow: { background: '#FFF4CC', accent: '#8A6800' },
  coral: { background: '#FFE7E1', accent: '#C2412A' },
  slate: { background: '#E7ECF2', accent: '#4B5D74' },
}

// The accents in order, for a figure that colours its items one after another, such as the word
// cloud. Yellow is left out: it marks search matches and picks.
export const ACCENTS: readonly string[] = (Object.keys(PALETTE) as TileColor[])
  .filter((color) => color !== 'yellow')
  .map((color) => PALETTE[color].accent)
