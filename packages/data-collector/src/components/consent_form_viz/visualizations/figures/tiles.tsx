import { KeyboardEvent, lazy, ReactElement, Suspense, useId, useMemo, useState } from 'react'
import { Table, Tile, TILE_COLORS, TileColor, TileValue, TilesVisualization } from '../types'
import { useTilesData } from '../visualizationDataFunctions/useVisualizationData'
import { formatTileValue } from '../visualizationDataFunctions/util'
import { resolveFlatText } from '../../../../locale/text'

// The whole Lucide set by name, loaded the first time a tile shows an icon.
const LucideByName = lazy(async () => await import('../../icons/lucide_by_name'))

// The tiles' colours: a pale background, and an accent for the icon and the open explanation's
// border. Every accent has at least 4.5:1 against white (the icon's circle), the text on every
// background (grey1) far more.
const PALETTE: Record<TileColor, { background: string, accent: string }> = {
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

interface Props {
  // The table's rows left after deletions: tiles do not follow the search or the chips.
  table: Table
  visualization: TilesVisualization
  locale: string
}

/**
 * A row of tiles (ADR-0058): each one statistic of the whole table in large type, with a title,
 * a line of detail, an icon and an explanation behind its "i". The statistics are text, so the
 * tiles need no separate text alternative. One to three tiles share a line; more wrap into two
 * or three columns. On a phone two share a line, without their icons.
 */
export function TilesFigure ({ table, visualization, locale }: Props): ReactElement {
  const [data, status] = useTilesData(table, visualization)
  const titleId = useId()
  const texts = useMemo(() => prepareTexts(locale), [locale])
  const n = visualization.tiles.length
  // Two to a line from phones up, so six tiles stay short on a phone; three from lg up.
  const columns = n === 1 ? '' : n === 2 || n === 4 ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-3'

  return (
    // On a phone the row runs nearly to the screen edges, like the ChatGPT explorer.
    <section aria-labelledby={titleId} className='max-sm:px-1.5 max-sm:py-3'>
      <h3 id={titleId} className='font-bold mb-2 text-grey1 max-sm:px-1.5'>{resolveFlatText(visualization.title, locale)}</h3>
      <div className={`grid gap-1.5 sm:gap-3 ${columns}`}>
        {visualization.tiles.map((tile, i) => (
          <TileCard
            key={i}
            tile={tile}
            values={status === 'error' ? {} : data?.tiles[i]}
            color={PALETTE[tile.color ?? TILE_COLORS[i % TILE_COLORS.length]]}
            locale={locale}
            texts={texts}
          />
        ))}
      </div>
    </section>
  )
}

function TileCard ({ tile, values, color, locale, texts }: {
  tile: Tile
  // undefined while the statistics are computed.
  values: Record<string, TileValue> | undefined
  color: { background: string, accent: string }
  locale: string
  texts: ReturnType<typeof prepareTexts>
}): ReactElement {
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const helpId = useId()
  const title = resolveFlatText(tile.title, locale)
  const help = tile.help !== undefined ? resolveFlatText(tile.help, locale) : undefined

  const shown = useMemo(() => formatValues(values, locale), [values, locale])
  const fill = (template: string): string => template.replace(/\{(\w+)\}/g, (slot, name: string) => shown[name] ?? (values === undefined ? '…' : slot))
  const value = fill(tile.value !== undefined ? resolveFlatText(tile.value, locale) : `{${Object.keys(tile.stats)[0]}}`)
  const detail = tile.detail !== undefined ? fill(resolveFlatText(tile.detail, locale)) : undefined

  function onKeyDown (event: KeyboardEvent): void {
    if (event.key === 'Escape' && open) setOpen(false)
  }

  return (
    // A tap or click anywhere on a tile with an explanation turns it over, to the explanation and
    // back: it takes the tile's place, anchored to it (ADR-0046), the tile white with a border in
    // its colour. The statistic and the explanation share one grid cell, so the tile keeps its
    // size and grows only when the explanation needs more room. The "i" is the same toggle for
    // the keyboard and screen readers: its click reaches the tile like any other.
    // eslint-disable-next-line jsx-a11y-x/no-noninteractive-element-interactions -- a pointer shortcut for the "i" button, which is the keyboard path
    <section
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      onClick={help !== undefined ? () => setOpen(!open) : undefined}
      className={`relative rounded-2xl border-2 p-3 sm:p-5 grid items-center ${help !== undefined ? 'cursor-pointer' : ''}`}
      style={{ background: open ? 'white' : color.background, borderColor: open ? color.accent : 'transparent' }}
    >
      <div className={`[grid-area:1/1] flex items-center gap-4 ${open ? 'invisible' : ''}`}>
        {/* The icon is left out on a phone (important: feldspar's styles load after ours, see
            table_container.tsx). */}
        {tile.icon !== undefined && (
          <div className='max-sm:hidden! shrink-0 w-14 h-14 rounded-full bg-white flex items-center justify-center'>
            <Suspense fallback={null}>
              <LucideByName name={tile.icon} size={26} className='' style={{ color: color.accent }} />
            </Suspense>
          </div>
        )}
        <div className={`min-w-0 flex flex-col ${help !== undefined ? 'sm:pr-10' : ''}`}>
          <h4 id={titleId} className={`text-[15px] sm:text-[17px] font-bold leading-snug text-grey1 break-words ${help !== undefined ? 'max-sm:pr-6' : ''}`}>{title}</h4>
          <p className='text-2xl sm:text-3xl font-black leading-tight text-grey1 break-words'>{value}</p>
          {detail !== undefined && <p className='text-xs sm:text-sm text-grey1'>{detail}</p>}
        </div>
      </div>
      {help !== undefined && open && (
        <div id={helpId} className='[grid-area:1/1] self-start text-xs sm:text-[13px] leading-relaxed text-grey1 pr-6 sm:pr-10'>
          <p className='font-bold'>{texts.howCounted}</p>
          <p>{help}</p>
        </div>
      )}
      {help !== undefined && (
        <button
          type='button'
          aria-expanded={open}
          aria-controls={open ? helpId : undefined}
          aria-label={open ? texts.close : `${texts.about}: ${title}`}
          // 24 px on a phone, as an override (important: feldspar's styles load after ours).
          className='absolute top-2 right-2 z-10 w-10 h-10 text-lg max-sm:top-1.5! max-sm:right-1.5! max-sm:w-6! max-sm:h-6! max-sm:text-sm! rounded-full bg-white text-grey1 font-extrabold leading-none cursor-pointer'
          style={open ? { boxShadow: `inset 0 0 0 2px ${color.accent}` } : undefined}
        >
          {open ? '×' : 'i'}
        </button>
      )}
    </section>
  )
}

function formatValues (values: Record<string, TileValue> | undefined, locale: string): Record<string, string> {
  const shown: Record<string, string> = {}
  for (const [name, value] of Object.entries(values ?? {})) shown[name] = formatTileValue(value, locale)
  return shown
}

function prepareTexts (locale: string) {
  return {
    about: resolveFlatText({ en: 'About', nl: 'Over', de: 'Über', it: 'Informazioni su', es: 'Acerca de' }, locale),
    close: resolveFlatText({ en: 'Close the explanation', nl: 'Uitleg sluiten', de: 'Erklärung schließen', it: 'Chiudi la spiegazione', es: 'Cerrar la explicación' }, locale),
    howCounted: resolveFlatText({ en: 'How is this counted?', nl: 'Hoe wordt dit geteld?', de: 'Wie wird das gezählt?', it: 'Come viene contato?', es: '¿Cómo se cuenta?' }, locale),
  }
}
